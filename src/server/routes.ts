import { Router, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import type {
  AgriturismoStatus,
  BookingStatus,
  EmiliaProvince,
  IsoStandardCode,
  UserRole,
} from '../types/lar.ts';
import { requireFirebaseAuth, requireRole, type AuthRequest } from './authMiddleware.ts';
import { isDatabaseConfigured } from './db.ts';
import { adminAuth } from './firebaseAdmin.ts';
import {
  createAiDecision,
  createAiOutput,
  listAiOutputs,
  listRecentAiDecisionsWithOutputs,
  type AiDecisionKind,
} from './repositories/ai.ts';
import { listAuthLogs, listFailedAuthLogs, recordAuthLog } from './repositories/auth.ts';
import { createIsoAudit, listIsoAudits } from './repositories/iso.ts';
import { createPrevalenceRecord, listPrevalenceRecords } from './repositories/prevalence.ts';
import {
  createReservation,
  listMenuItems,
  listReservations,
  updateReservationStatus,
} from './repositories/reservations.ts';
import {
  createStructure,
  listStructures,
  updateStructureStatus,
} from './repositories/structures.ts';
import { enqueueSyncAction, listSyncQueueForUser } from './repositories/sync.ts';
import {
  createAdminManagedUser,
  enforceTwoFactorPolicyForRoles,
  listUsers,
  updateUserTwoFactorStatus,
} from './repositories/users.ts';
import {
  createVaultMessage,
  listActiveVaultMessages,
  purgeExpiredVaultMessages,
} from './repositories/vault.ts';

const VALID_ROLES = new Set<UserRole>(['admin', 'member', 'staff', 'guest']);
const VALID_PROVINCES = new Set<EmiliaProvince>(['BO', 'MO', 'FE', 'RA', 'PR', 'PC']);
const VALID_BOOKING_STATUS = new Set<BookingStatus>(['in_attesa', 'confermata', 'completata']);
const VALID_ISO_STANDARDS = new Set<IsoStandardCode>(['ISO_21401', 'ISO_22000', 'ISO_9001']);
const VALID_AI_DECISIONS = new Set<AiDecisionKind>(['approved', 'edited', 'rejected']);

function ensureDbOr503(res: Response): boolean {
  if (!isDatabaseConfigured()) {
    res.status(503).json({
      ok: false,
      offlineFallback: true,
      error:
        'Database PostgreSQL Cloud SQL non configurato nell’ambiente corrente: attivo fallback locale.',
    });
    return false;
  }
  return true;
}

function handleDbError(res: Response, error: unknown, contextLabel: string): void {
  console.error(`Errore API ${contextLabel}:`, error);
  res.status(503).json({
    ok: false,
    offlineFallback: true,
    error: `Servizio database temporaneamente non disponibile (${contextLabel}).`,
  });
}

function hashSmartLockPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function createApiRouter(): Router {
  const router = Router();

  // Log pubblico limitato per tentativi di login falliti prima della verifica ID token
  router.post('/auth/failed-attempt', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { email?: unknown; reason?: unknown };
    const email = typeof body.email === 'string' ? body.email.slice(0, 160) : 'sconosciuto';
    const reason = typeof body.reason === 'string' ? body.reason.slice(0, 120) : 'AUTH_FAILED';
    if (!isDatabaseConfigured()) {
      res.status(200).json({ ok: true, persisted: 'local-only' });
      return;
    }
    try {
      const log = await recordAuthLog({
        userId: null,
        event: `LOGIN_FAILED:${reason}:${email}`,
        ip: req.ip || '0.0.0.0',
        userAgent: String(req.headers['user-agent'] ?? '').slice(0, 240),
      });
      res.status(201).json({ ok: true, data: log });
    } catch {
      res.status(200).json({ ok: true, persisted: 'local-only' });
    }
  });

  // Tutte le rotte successive richiedono Firebase Bearer Token valido
  router.use(requireFirebaseAuth);

  // Profilo corrente e stato 2FA
  router.get('/users/me', (req: AuthRequest, res: Response) => {
    res.status(200).json({ ok: true, data: req.principal });
  });

  router.post('/users/me/2fa-status', async (req: AuthRequest, res: Response) => {
    const body = (req.body ?? {}) as { enabled?: unknown };
    const enabled = body.enabled === true;
    if (!ensureDbOr503(res)) return;
    try {
      const updated = await updateUserTwoFactorStatus(req.principal!.firebaseUid, enabled);
      await recordAuthLog({
        userId: req.principal!.dbUserId,
        event: enabled ? 'MFA_TOTP_ENROLLED' : 'MFA_TOTP_DISABLED',
        ip: req.ip || '0.0.0.0',
        userAgent: String(req.headers['user-agent'] ?? '').slice(0, 240),
      });
      res.status(200).json({ ok: true, data: updated });
    } catch (error) {
      handleDbError(res, error, 'users/me/2fa-status');
    }
  });

  // Gestione Utenti & 2FA Admin
  router.get(
    '/admin/users',
    requireRole(['admin']),
    async (_req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      try {
        const users = await listUsers();
        res.status(200).json({ ok: true, data: users });
      } catch (error) {
        handleDbError(res, error, 'admin/users:list');
      }
    }
  );

  router.post(
    '/admin/users',
    requireRole(['admin']),
    async (req: AuthRequest, res: Response) => {
      const body = (req.body ?? {}) as {
        email?: unknown;
        password?: unknown;
        name?: unknown;
        role?: unknown;
        structureId?: unknown;
        twoFactorRequired?: unknown;
      };
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const role =
        typeof body.role === 'string' && VALID_ROLES.has(body.role as UserRole)
          ? (body.role as UserRole)
          : null;
      const structureId =
        typeof body.structureId === 'string' && body.structureId.trim().length > 0
          ? body.structureId.trim()
          : null;
      const twoFactorRequired = body.twoFactorRequired === true;

      if (!email || !email.includes('@') || password.length < 8 || !name || !role) {
        res.status(400).json({
          ok: false,
          error: 'Dati utente non validi (email valida, password >= 8 caratteri, nome e ruolo richiesti).',
        });
        return;
      }

      if (!adminAuth) {
        res.status(503).json({ ok: false, error: 'Firebase Admin SDK non inizializzato.' });
        return;
      }

      let createdUid: string;
      try {
        const fbUser = await adminAuth.createUser({
          email,
          password,
          displayName: name,
          emailVerified: false,
        });
        createdUid = fbUser.uid;
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Errore creazione utente Firebase.';
        res.status(502).json({
          ok: false,
          error: `Creazione utente su Firebase Admin non riuscita (${msg}). Verificare i permessi IAM Firebase Auth Admin o creare l'utente in Firebase Console.`,
        });
        return;
      }

      if (!isDatabaseConfigured()) {
        res.status(201).json({
          ok: true,
          data: {
            firebase_uid: createdUid,
            email,
            name,
            role,
            structure_id: structureId,
            two_factor_enabled: false,
            two_factor_required: twoFactorRequired,
          },
          warning: 'Utente creato su Firebase Auth; PostgreSQL non configurato in locale.',
        });
        return;
      }

      try {
        const dbUser = await createAdminManagedUser({
          firebaseUid: createdUid,
          email,
          name,
          role,
          structureId,
          twoFactorRequired,
        });
        await recordAuthLog({
          userId: req.principal!.dbUserId,
          event: `ADMIN_CREATED_USER:${email}:${role}`,
          ip: req.ip || '0.0.0.0',
          userAgent: String(req.headers['user-agent'] ?? '').slice(0, 240),
        });
        res.status(201).json({ ok: true, data: dbUser });
      } catch (error) {
        handleDbError(res, error, 'admin/users:create');
      }
    }
  );

  router.patch(
    '/admin/users/:id/two-factor',
    requireRole(['admin']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as { required?: unknown };
      const required = body.required === true;
      try {
        const updated = await enforceTwoFactorPolicyForRoles(String(req.params.id), required);
        if (!updated) {
          res.status(404).json({ ok: false, error: 'Utente non trovato.' });
          return;
        }
        res.status(200).json({ ok: true, data: updated });
      } catch (error) {
        handleDbError(res, error, 'admin/users:2fa');
      }
    }
  );

  // Structures
  router.get('/structures', async (_req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    try {
      const rows = await listStructures();
      res.status(200).json({ ok: true, data: rows });
    } catch (error) {
      handleDbError(res, error, 'structures:list');
    }
  });

  router.post(
    '/structures',
    requireRole(['admin']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as {
        name?: unknown;
        province?: unknown;
        address?: unknown;
        roomsTotal?: unknown;
        annualFeeEur?: unknown;
      };
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const province =
        typeof body.province === 'string' && VALID_PROVINCES.has(body.province as EmiliaProvince)
          ? (body.province as EmiliaProvince)
          : null;
      const address = typeof body.address === 'string' ? body.address.trim() : '';
      const roomsTotal = Number(body.roomsTotal ?? 6);
      const annualFeeEur = Number(body.annualFeeEur ?? 650);

      if (!name || !province || !address) {
        res.status(400).json({ ok: false, error: 'Nome, provincia e indirizzo obbligatori.' });
        return;
      }

      try {
        const created = await createStructure({
          name,
          province,
          address,
          ownerUserId: req.principal!.dbUserId,
          roomsTotal: Number.isFinite(roomsTotal) ? roomsTotal : 6,
          annualFeeEur: Number.isFinite(annualFeeEur) ? annualFeeEur : 650,
        });
        res.status(201).json({ ok: true, data: created });
      } catch (error) {
        handleDbError(res, error, 'structures:create');
      }
    }
  );

  router.patch(
    '/structures/:id',
    requireRole(['admin']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as { status?: unknown; feePaid?: unknown };
      const status = body.status as AgriturismoStatus;
      if (status !== 'attivo' && status !== 'revisione' && status !== 'sospeso') {
        res.status(400).json({ ok: false, error: 'Stato struttura non valido.' });
        return;
      }
      try {
        const updated = await updateStructureStatus({
          id: String(req.params.id),
          status,
          feePaid: typeof body.feePaid === 'boolean' ? body.feePaid : undefined,
        });
        res.status(200).json({ ok: true, data: updated });
      } catch (error) {
        handleDbError(res, error, 'structures:update');
      }
    }
  );

  // Reservations & Menu items
  router.get('/reservations', async (req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    try {
      const rows = await listReservations({
        role: req.principal!.role,
        structureId: req.principal!.structureId,
      });
      res.status(200).json({ ok: true, data: rows });
    } catch (error) {
      handleDbError(res, error, 'reservations:list');
    }
  });

  router.post('/reservations', async (req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const body = (req.body ?? {}) as {
      structureId?: unknown;
      guestName?: unknown;
      guestEmail?: unknown;
      checkIn?: unknown;
      checkOut?: unknown;
    };
    const structureId = typeof body.structureId === 'string' ? body.structureId.trim() : '';
    const guestName = typeof body.guestName === 'string' ? body.guestName.trim() : '';
    const guestEmail = typeof body.guestEmail === 'string' ? body.guestEmail.trim() : null;
    const checkIn = typeof body.checkIn === 'string' ? body.checkIn : '';
    const checkOut = typeof body.checkOut === 'string' ? body.checkOut : '';

    if (!structureId || !guestName || !checkIn || !checkOut) {
      res.status(400).json({ ok: false, error: 'Campi prenotazione incompleti.' });
      return;
    }

    try {
      const created = await createReservation({
        structureId,
        guestName,
        guestEmail,
        checkIn,
        checkOut,
      });
      res.status(201).json({ ok: true, data: created });
    } catch (error) {
      handleDbError(res, error, 'reservations:create');
    }
  });

  router.patch(
    '/reservations/:id',
    requireRole(['admin', 'member', 'staff']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as { status?: unknown; smartLockPin?: unknown };
      const status =
        typeof body.status === 'string' && VALID_BOOKING_STATUS.has(body.status as BookingStatus)
          ? (body.status as BookingStatus)
          : null;
      if (!status) {
        res.status(400).json({ ok: false, error: 'Stato prenotazione non valido.' });
        return;
      }
      const pinHash =
        typeof body.smartLockPin === 'string' && /^\d{6}$/.test(body.smartLockPin)
          ? hashSmartLockPin(body.smartLockPin)
          : undefined;
      try {
        const updated = await updateReservationStatus(String(req.params.id), status, pinHash);
        res.status(200).json({ ok: true, data: updated });
      } catch (error) {
        handleDbError(res, error, 'reservations:update');
      }
    }
  );

  router.get('/menu-items', async (req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const structureId =
      typeof req.query.structureId === 'string' ? req.query.structureId : undefined;
    try {
      const rows = await listMenuItems(structureId);
      res.status(200).json({ ok: true, data: rows });
    } catch (error) {
      handleDbError(res, error, 'menu-items:list');
    }
  });

  // ISO Audits
  router.get(
    '/iso',
    requireRole(['admin', 'member', 'staff']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      try {
        const rows = await listIsoAudits({
          role: req.principal!.role,
          structureId: req.principal!.structureId,
        });
        res.status(200).json({ ok: true, data: rows });
      } catch (error) {
        handleDbError(res, error, 'iso:list');
      }
    }
  );

  router.post(
    '/iso',
    requireRole(['admin', 'member', 'staff']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as {
        structureId?: unknown;
        isoStandard?: unknown;
        score?: unknown;
        findings?: unknown;
        draftManual?: unknown;
      };
      const structureId = typeof body.structureId === 'string' ? body.structureId.trim() : '';
      const isoStandard =
        typeof body.isoStandard === 'string' &&
        VALID_ISO_STANDARDS.has(body.isoStandard as IsoStandardCode)
          ? (body.isoStandard as IsoStandardCode)
          : null;
      const score = Number(body.score);
      const findings =
        body.findings && typeof body.findings === 'object'
          ? (body.findings as Record<string, unknown>)
          : {};
      const draftManual = typeof body.draftManual === 'string' ? body.draftManual : '';

      if (!structureId || !isoStandard || !Number.isFinite(score)) {
        res.status(400).json({ ok: false, error: 'Parametri audit ISO non validi.' });
        return;
      }

      try {
        const created = await createIsoAudit({
          structureId,
          isoStandard,
          score: Math.max(0, Math.min(100, Math.round(score))),
          findings,
          draftManual,
          reviewedBy: req.principal!.dbUserId,
        });
        res.status(201).json({ ok: true, data: created });
      } catch (error) {
        handleDbError(res, error, 'iso:create');
      }
    }
  );

  // Prevalence
  router.get(
    '/prevalence',
    requireRole(['admin', 'member']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      try {
        const rows = await listPrevalenceRecords({
          role: req.principal!.role,
          structureId: req.principal!.structureId,
        });
        res.status(200).json({ ok: true, data: rows });
      } catch (error) {
        handleDbError(res, error, 'prevalence:list');
      }
    }
  );

  router.post(
    '/prevalence',
    requireRole(['admin', 'member']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as {
        structureId?: unknown;
        selfProducedPct?: unknown;
        larMembersPct?: unknown;
        thirdPartyPct?: unknown;
        period?: unknown;
      };
      const structureId = typeof body.structureId === 'string' ? body.structureId.trim() : '';
      const selfProducedPct = Number(body.selfProducedPct);
      const larMembersPct = Number(body.larMembersPct);
      const thirdPartyPct = Number(body.thirdPartyPct);
      const period = typeof body.period === 'string' ? body.period : '';

      if (
        !structureId ||
        !period ||
        !Number.isFinite(selfProducedPct) ||
        !Number.isFinite(larMembersPct) ||
        !Number.isFinite(thirdPartyPct)
      ) {
        res.status(400).json({ ok: false, error: 'Dati prevalenza non validi.' });
        return;
      }

      try {
        const created = await createPrevalenceRecord({
          structureId,
          selfProducedPct,
          larMembersPct,
          thirdPartyPct,
          period,
        });
        res.status(201).json({ ok: true, data: created });
      } catch (error) {
        handleDbError(res, error, 'prevalence:create');
      }
    }
  );

  // AI Outputs & AI Decisions (AI Act Art. 14)
  router.get('/ai-outputs', async (_req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    try {
      const rows = await listAiOutputs(50);
      res.status(200).json({ ok: true, data: rows });
    } catch (error) {
      handleDbError(res, error, 'ai-outputs:list');
    }
  });

  router.post('/ai-outputs', async (req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const body = (req.body ?? {}) as {
      module?: unknown;
      prompt?: unknown;
      output?: unknown;
    };
    const moduleName = typeof body.module === 'string' ? body.module.trim() : '';
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const output = typeof body.output === 'string' ? body.output : '';
    if (!moduleName || !prompt || !output) {
      res.status(400).json({ ok: false, error: 'Modulo, prompt e output AI obbligatori.' });
      return;
    }
    try {
      const created = await createAiOutput({
        userId: req.principal!.dbUserId,
        module: moduleName,
        prompt,
        output,
      });
      res.status(201).json({ ok: true, data: created });
    } catch (error) {
      handleDbError(res, error, 'ai-outputs:create');
    }
  });

  router.get(
    '/ai-decisions',
    requireRole(['admin', 'member', 'staff']),
    async (_req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      try {
        const rows = await listRecentAiDecisionsWithOutputs(50);
        res.status(200).json({ ok: true, data: rows });
      } catch (error) {
        handleDbError(res, error, 'ai-decisions:list');
      }
    }
  );

  router.post('/ai-decisions', async (req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const body = (req.body ?? {}) as {
      aiOutputId?: unknown;
      module?: unknown;
      prompt?: unknown;
      originalOutput?: unknown;
      decision?: unknown;
      finalOutput?: unknown;
    };
    const decision =
      typeof body.decision === 'string' && VALID_AI_DECISIONS.has(body.decision as AiDecisionKind)
        ? (body.decision as AiDecisionKind)
        : null;
    if (!decision) {
      res.status(400).json({ ok: false, error: 'Decisione umana non valida.' });
      return;
    }

    try {
      let aiOutputId =
        typeof body.aiOutputId === 'string' && body.aiOutputId.length > 0
          ? body.aiOutputId
          : '';
      if (!aiOutputId) {
        const createdOutput = await createAiOutput({
          userId: req.principal!.dbUserId,
          module: typeof body.module === 'string' ? body.module : 'Generale',
          prompt: typeof body.prompt === 'string' ? body.prompt : 'Prompt utente',
          output: typeof body.originalOutput === 'string' ? body.originalOutput : '',
        });
        aiOutputId = createdOutput.id;
      }

      const finalOutput =
        decision === 'edited' && typeof body.finalOutput === 'string'
          ? body.finalOutput
          : null;

      const createdDecision = await createAiDecision({
        aiOutputId,
        decision,
        reviewerId: req.principal!.dbUserId,
        finalOutput,
      });
      res.status(201).json({ ok: true, data: createdDecision, aiOutputId });
    } catch (error) {
      handleDbError(res, error, 'ai-decisions:create');
    }
  });

  // Secure Vault messages
  router.get(
    '/vault',
    requireRole(['admin', 'member']),
    async (_req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      try {
        await purgeExpiredVaultMessages();
        const rows = await listActiveVaultMessages();
        res.status(200).json({ ok: true, data: rows });
      } catch (error) {
        handleDbError(res, error, 'vault:list');
      }
    }
  );

  router.post(
    '/vault',
    requireRole(['admin', 'member']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as {
        encryptedPayload?: unknown;
        iv?: unknown;
        expiresAt?: unknown;
      };
      const encryptedPayload =
        typeof body.encryptedPayload === 'string' ? body.encryptedPayload : '';
      const iv = typeof body.iv === 'string' ? body.iv : '';
      const expiresAt = typeof body.expiresAt === 'string' ? body.expiresAt : null;

      if (!encryptedPayload || !iv || !req.principal!.dbUserId) {
        res.status(400).json({ ok: false, error: 'Payload cifrato o IV mancanti.' });
        return;
      }

      try {
        const created = await createVaultMessage({
          senderId: req.principal!.dbUserId,
          encryptedPayload,
          iv,
          expiresAt,
        });
        res.status(201).json({ ok: true, data: created });
      } catch (error) {
        handleDbError(res, error, 'vault:create');
      }
    }
  );

  // Auth logs (Admin)
  router.get(
    '/auth/logs',
    requireRole(['admin']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const onlyFailed = req.query.failed === 'true';
      try {
        const rows = onlyFailed ? await listFailedAuthLogs(50) : await listAuthLogs(100);
        res.status(200).json({ ok: true, data: rows });
      } catch (error) {
        handleDbError(res, error, 'auth/logs:list');
      }
    }
  );

  // Sync queue
  router.get('/sync', async (req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    if (!req.principal!.dbUserId) {
      res.status(200).json({ ok: true, data: [] });
      return;
    }
    try {
      const rows = await listSyncQueueForUser(req.principal!.dbUserId);
      res.status(200).json({ ok: true, data: rows });
    } catch (error) {
      handleDbError(res, error, 'sync:list');
    }
  });

  router.post('/sync', async (req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const body = (req.body ?? {}) as { action?: unknown; payload?: unknown };
    const action = typeof body.action === 'string' ? body.action.trim() : '';
    const payload =
      body.payload && typeof body.payload === 'object'
        ? (body.payload as Record<string, unknown>)
        : {};
    if (!action || !req.principal!.dbUserId) {
      res.status(400).json({ ok: false, error: 'Azione di sincronizzazione non valida.' });
      return;
    }
    try {
      const created = await enqueueSyncAction({
        userId: req.principal!.dbUserId,
        action,
        payload,
      });
      res.status(201).json({ ok: true, data: created });
    } catch (error) {
      handleDbError(res, error, 'sync:create');
    }
  });

  return router;
}
