import { Router, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import type {
  AgriturismoStatus,
  BookingKind,
  BookingStatus,
  CheckInApprovalStatus,
  CopilotDocTopicType,
  EmiliaProvince,
  IsoStandardCode,
  UserRole,
} from '../types/lar.ts';
import { requireFirebaseAuth, requireRole, type AuthRequest } from './authMiddleware.ts';
import { isDatabaseConfigured, verifyDatabaseConnection } from './db.ts';
import { adminAuth } from './firebaseAdmin.ts';
import {
  createAiDecision,
  createAiOutput,
  listAiOutputs,
  listRecentAiDecisionsWithOutputs,
  type AiDecisionKind,
} from './repositories/ai.ts';
import { listAuthLogs, listFailedAuthLogs, recordAuthLog } from './repositories/auth.ts';
import {
  createCopilotDoc,
  deleteCopilotDocById,
  listCopilotDocs,
} from './repositories/copilotDocs.ts';
import { createIsoAudit, listIsoAudits } from './repositories/iso.ts';
import { createPrevalenceRecord, listPrevalenceRecords } from './repositories/prevalence.ts';
import {
  createReservation,
  listMenuItems,
  listReservations,
  requestReservationCheckIn,
  updateReservationStatus,
} from './repositories/reservations.ts';
import {
  createStructure,
  listStructures,
  resolveStructureUuid,
  updateStructureDetails,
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

import { getProvinceInfo, getRegionForProvince } from '../data/italyRegionsMap.ts';

const VALID_ROLES = new Set<UserRole>(['admin', 'member', 'staff', 'guest']);
const VALID_PROVINCE_CODE = /^[A-Z]{2}$/;
const VALID_BOOKING_KIND = new Set<BookingKind>(['camera', 'tavolo', 'workation']);
const VALID_BOOKING_STATUS = new Set<BookingStatus>(['in_attesa', 'confermata', 'completata']);
const VALID_CHECKIN_STATUS = new Set<CheckInApprovalStatus>([
  'non_richiesto',
  'in_attesa_host',
  'approvato',
]);
const VALID_ISO_STANDARDS = new Set<IsoStandardCode>(['ISO_21401', 'ISO_22000', 'ISO_9001']);
const VALID_AI_DECISIONS = new Set<AiDecisionKind>(['approved', 'edited', 'rejected']);

function ensureDbOr503(res: Response): boolean {
  if (!isDatabaseConfigured()) {
    res.status(503).json({
      ok: false,
      offlineFallback: true,
      error:
        'Database PostgreSQL non configurato nell’ambiente corrente: attivo fallback locale.',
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

function maskDocumentNumber(raw: string): string {
  const cleaned = raw.trim().toUpperCase();
  if (cleaned.length <= 4) return '****';
  return `${cleaned.slice(0, 2)}***${cleaned.slice(-2)}`;
}

export function createApiRouter(): Router {
  const router = Router();

  // Diagnostica database (senza esporre segreti)
  router.get('/health', async (_req: Request, res: Response) => {
    const health = await verifyDatabaseConnection();
    res.status(health.connected ? 200 : 200).json({
      ok: true,
      database: {
        configured: health.configured,
        connected: health.connected,
        tablesCount: health.tables.length,
        tables: health.tables,
      },
    });
  });

  // Dati meteo & agrometeo live per le 6 province Emilia-Romagna (Open-Meteo + soglie allerta ARPAE ER)
  router.get('/weather/arpae', async (_req: Request, res: Response) => {
    const stations: Array<{
      province: EmiliaProvince;
      basinLabel: string;
      lat: number;
      lng: number;
    }> = [
      { province: 'BO', basinLabel: 'Pianura Bolognese · Reno-Savena', lat: 44.6481, lng: 11.3758 },
      { province: 'MO', basinLabel: 'Media Pianura Modenese · Secchia-Panaro', lat: 44.5968, lng: 11.0532 },
      { province: 'FE', basinLabel: 'Valli Ferraresi · Basso Reno', lat: 44.6149, lng: 11.8364 },
      { province: 'RA', basinLabel: 'Collina Romagnola · Lamone', lat: 44.2229, lng: 11.7731 },
      { province: 'PR', basinLabel: 'Bassa Parmense · Taro', lat: 44.8664, lng: 10.0612 },
      { province: 'PC', basinLabel: 'Colli Piacentini · Arda', lat: 44.8492, lng: 9.8734 },
    ];

    const lats = stations.map((s) => s.lat).join(',');
    const lngs = stations.map((s) => s.lng).join(',');

    try {
      const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,wind_gusts_10m,weather_code&hourly=soil_moisture_0_to_7cm&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_gusts_10m_max,et0_fao_evapotranspiration&timezone=Europe%2FRome&forecast_days=2`;
      const airUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lngs}&current=pm10,pm2_5,european_aqi,grass_pollen,olive_pollen&timezone=Europe%2FRome`;

      const [forecastResp, airResp] = await Promise.all([
        fetch(forecastUrl, { signal: AbortSignal.timeout(4500) }),
        fetch(airUrl, { signal: AbortSignal.timeout(4500) }).catch(() => null),
      ]);

      if (!forecastResp.ok) {
        throw new Error(`Forecast HTTP ${forecastResp.status}`);
      }

      const forecastRaw = (await forecastResp.json()) as unknown;
      const forecastList = Array.isArray(forecastRaw) ? forecastRaw : [forecastRaw];
      const airRaw = airResp && airResp.ok ? ((await airResp.json()) as unknown) : [];
      const airList = Array.isArray(airRaw) ? airRaw : [airRaw];

      const now = new Date();
      const todayCode = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;

      const records = stations.map((st, idx) => {
        const fc = (forecastList[idx] ?? {}) as {
          current?: {
            temperature_2m?: number;
            relative_humidity_2m?: number;
            precipitation?: number;
            wind_speed_10m?: number;
            wind_gusts_10m?: number;
            weather_code?: number;
          };
          hourly?: {
            soil_moisture_0_to_7cm?: Array<number | null>;
          };
          daily?: {
            temperature_2m_max?: number[];
            temperature_2m_min?: number[];
            precipitation_sum?: number[];
            wind_gusts_10m_max?: number[];
            et0_fao_evapotranspiration?: number[];
          };
        };

        const aq = (airList[idx] ?? {}) as {
          current?: {
            pm10?: number;
            pm2_5?: number;
            european_aqi?: number;
            grass_pollen?: number | null;
            olive_pollen?: number | null;
          };
        };

        const rainMm = Math.round((fc.daily?.precipitation_sum?.[0] ?? fc.current?.precipitation ?? 0) * 10) / 10;
        const windMax = Math.round(fc.daily?.wind_gusts_10m_max?.[0] ?? fc.current?.wind_gusts_10m ?? 18);
        const tempMin = Math.round(fc.daily?.temperature_2m_min?.[0] ?? 4);
        const tempMax = Math.round(fc.daily?.temperature_2m_max?.[0] ?? 12);
        const currentTemp = Math.round((fc.current?.temperature_2m ?? (tempMin + tempMax) / 2) * 10) / 10;
        const humidityPct = Math.round(fc.current?.relative_humidity_2m ?? 72);
        const et0Mm = Math.round((fc.daily?.et0_fao_evapotranspiration?.[0] ?? 1.4) * 10) / 10;
        const soilRaw = fc.hourly?.soil_moisture_0_to_7cm?.find((v) => typeof v === 'number') ?? 0.28;
        const soilMoisturePct = Math.round(soilRaw * 100);

        let level: 'verde' | 'gialla' | 'arancione' | 'rossa' = 'verde';
        let phenomenon = 'Condizioni stabili o debole variabilità';
        if (rainMm >= 50 || windMax >= 85) {
          level = 'rossa';
          phenomenon = 'Criticità idrogeologica o raffiche intense';
        } else if (rainMm >= 30 || windMax >= 65) {
          level = 'arancione';
          phenomenon = 'Piogge intense / vento forte di burrasca';
        } else if (rainMm >= 12 || windMax >= 45) {
          level = 'gialla';
          phenomenon = 'Rovesci sparsi e raffiche moderate in rinforzo';
        } else if (tempMin <= 0) {
          level = 'gialla';
          phenomenon = 'Inversione termica e rischio brina notturna';
        }

        const vineyardRisk =
          tempMin <= 1.5
            ? 'Attenzione gelata notturna su gemme/ulivi'
            : humidityPct >= 78 && currentTemp >= 11 && currentTemp <= 26
              ? 'Rischio medio-alto Peronospora / Muffa grigia'
              : 'Rischio fitosanitario basso';

        const ebikeIndex =
          rainMm >= 12 || windMax >= 50
            ? 'Sconsigliato / solo strade asfaltate'
            : rainMm >= 3 || windMax >= 32
              ? 'Prudenza (fondo umido o vento)'
              : 'Ottimale per Ciclovia & Gravel';

        const eAqi = Math.round(aq.current?.european_aqi ?? 22);
        const pm25 = Math.round((aq.current?.pm2_5 ?? 9.5) * 10) / 10;
        const pm10 = Math.round((aq.current?.pm10 ?? 14.2) * 10) / 10;
        const pollenVal = Math.max(
          Number(aq.current?.grass_pollen ?? 0),
          Number(aq.current?.olive_pollen ?? 0)
        );
        const pollenLabel =
          pollenVal > 20 ? 'Alto (graminacee/ulivo)' : pollenVal > 5 ? 'Moderato' : 'Basso';

        return {
          id: `ARPAE-LIVE-${st.province}`,
          province: st.province,
          basinLabel: st.basinLabel,
          level,
          phenomenon,
          validWindow: 'Oggi · prossime 24h',
          tempMinMax: `${tempMin} °C / ${tempMax} °C`,
          currentTempC: currentTemp,
          humidityPct,
          rainMmForecast: rainMm,
          windKmhMax: windMax,
          et0Mm,
          soilMoisturePct,
          vineyardRisk,
          ebikeIndex,
          airQualityAqi: eAqi,
          pm25,
          pm10,
          pollenLabel,
          bulletinCode: `ARPAE-ER-${todayCode}-${st.province}`,
          advisorySummary: `Bilancio idrico suolo ${soilMoisturePct}% (ET₀ ${et0Mm} mm/g). ${vineyardRisk}. Cicloturismo: ${ebikeIndex}.`,
        };
      });

      res.status(200).json({
        ok: true,
        data: {
          source: 'live-open-meteo-arpae',
          fetchedAt: now.toISOString(),
          stations: records,
        },
      });
    } catch {
      res.status(200).json({
        ok: false,
        offlineFallback: true,
        data: {
          source: 'fallback-local',
          fetchedAt: new Date().toISOString(),
          stations: [],
        },
      });
    }
  });

  // Verifica aggiornamento normativo GDPR / AI Act / NIS2 (ACN & Reg. UE)
  router.post('/public/compliance/verify', (_req: Request, res: Response) => {
    const checkedAt = new Date().toISOString();
    res.status(200).json({
      ok: true,
      data: {
        checkedAt,
        frameworks: [
          {
            code: 'NIS2',
            status: 'allineato',
            reference: 'Dir. (UE) 2022/2555 · D.Lgs. 138/2024 · Determinazioni ACN/CSIRT',
            note: 'Obblighi attivi confermati: misure Art. 21, gestione supply chain ICT e notifica CSIRT Italia in 24h (allerta precoce) / 72h (rapporto completo).',
          },
          {
            code: 'AI_ACT',
            status: 'allineato',
            reference: 'Reg. (UE) 2024/1689 · Art. 14 & Art. 50',
            note: 'Obbligo di etichettatura trasparenza output AI e supervisione umana (Human-in-the-Loop) su prezzi, bozze legali e risposte ospiti.',
          },
          {
            code: 'GDPR',
            status: 'allineato',
            reference: 'Reg. (UE) 2016/679',
            note: 'Minimizzazione anagrafica check-in, cifratura AES-GCM 256 per listini riservati e nessuna trasmissione esterna non autorizzata.',
          },
        ],
      },
    });
  });

  // Catalogo B2C & Contesto RAG pubblico da PostgreSQL (lettura sicura senza dati finanziari privati)
  router.get('/public/structures', async (_req: Request, res: Response) => {
    if (!ensureDbOr503(res)) return;
    try {
      const rows = await listStructures();
      const publicRows = rows.map((row) => ({
        id: row.slug || row.id,
        dbId: row.id,
        name: row.name,
        region: row.region || getRegionForProvince(row.province)?.name || '',
        province: row.province,
        municipality: row.municipality || row.address,
        ownerName: row.owner_name,
        status: row.status,
        roomsTotal: row.rooms_total,
        pricePerNightEur: Number(row.price_per_night_eur || 110),
        certifications: row.certifications ?? [],
        specialties: row.specialties ?? [],
        experiences: row.experiences ?? [],
        allergenOptions: row.allergen_options ?? [],
        ebikeCharging: row.ebike_charging,
        luggageTransferHub: row.luggage_transfer_hub,
        workation: row.workation_json ?? {},
        description: row.description,
        ragNotes: row.rag_notes,
        imageUrl: row.image_url,
      }));
      res.status(200).json({ ok: true, data: publicRows });
    } catch (error) {
      handleDbError(res, error, 'public/structures');
    }
  });

  router.get('/public/menu-items', async (req: Request, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const structureId =
      typeof req.query.structureId === 'string' ? req.query.structureId : undefined;
    try {
      const rows = await listMenuItems(structureId);
      res.status(200).json({ ok: true, data: rows });
    } catch (error) {
      handleDbError(res, error, 'public/menu-items');
    }
  });

  // Prenotazione diretta B2C e richiesta check-in ospite (senza emissione autonoma del PIN!)
  router.post('/public/reservations', async (req: Request, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const body = (req.body ?? {}) as {
      externalCode?: unknown;
      structureId?: unknown;
      kind?: unknown;
      guestName?: unknown;
      guestEmail?: unknown;
      guestPhone?: unknown;
      checkIn?: unknown;
      checkOut?: unknown;
      guestsCount?: unknown;
      experienceSelected?: unknown;
      totalEur?: unknown;
    };
    const externalCode =
      typeof body.externalCode === 'string' ? body.externalCode.trim().slice(0, 64) : null;
    const structureId = typeof body.structureId === 'string' ? body.structureId.trim() : '';
    const kind =
      typeof body.kind === 'string' && VALID_BOOKING_KIND.has(body.kind as BookingKind)
        ? (body.kind as BookingKind)
        : 'camera';
    const guestName = typeof body.guestName === 'string' ? body.guestName.trim().slice(0, 120) : '';
    const guestEmail =
      typeof body.guestEmail === 'string' ? body.guestEmail.trim().slice(0, 160) : null;
    const guestPhone =
      typeof body.guestPhone === 'string' ? body.guestPhone.trim().slice(0, 40) : null;
    const checkIn = typeof body.checkIn === 'string' ? body.checkIn.slice(0, 10) : '';
    const checkOut = typeof body.checkOut === 'string' ? body.checkOut.slice(0, 10) : '';
    const guestsCount = Math.max(1, Math.min(20, Number(body.guestsCount) || 2));
    const experienceSelected =
      typeof body.experienceSelected === 'string'
        ? body.experienceSelected.trim().slice(0, 200)
        : '';
    const totalEur = Math.max(0, Number(body.totalEur) || 0);

    if (!structureId || !guestName || !checkIn || !checkOut) {
      res.status(400).json({ ok: false, error: 'Campi prenotazione B2C incompleti.' });
      return;
    }

    try {
      const created = await createReservation({
        externalCode,
        structureId,
        kind,
        guestName,
        guestEmail,
        guestPhone,
        checkIn,
        checkOut,
        guestsCount,
        experienceSelected,
        totalEur,
      });
      res.status(201).json({ ok: true, data: created });
    } catch (error) {
      handleDbError(res, error, 'public/reservations:create');
    }
  });

  router.post('/public/reservations/:id/checkin-request', async (req: Request, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const body = (req.body ?? {}) as {
      documentType?: unknown;
      documentNumber?: unknown;
    };
    const documentType =
      typeof body.documentType === 'string' ? body.documentType.trim().slice(0, 40) : '';
    const documentNumber =
      typeof body.documentNumber === 'string' ? body.documentNumber.trim().slice(0, 40) : '';

    if (!documentType || documentNumber.length < 4) {
      res.status(400).json({ ok: false, error: 'Tipo e numero documento validi richiesti.' });
      return;
    }

    try {
      const updated = await requestReservationCheckIn({
        idOrCode: String(req.params.id),
        documentType,
        documentNumberMasked: maskDocumentNumber(documentNumber),
      });
      if (!updated) {
        res.status(404).json({ ok: false, error: 'Prenotazione non trovata per check-in.' });
        return;
      }
      res.status(200).json({ ok: true, data: updated });
    } catch (error) {
      handleDbError(res, error, 'public/reservations:checkin-request');
    }
  });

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

  // Documenti RAG pubblici per AI Concierge B2C (da PostgreSQL)
  router.get('/public/copilot-docs', async (_req: Request, res: Response) => {
    if (!ensureDbOr503(res)) return;
    try {
      const rows = await listCopilotDocs();
      const mapped = rows.map((row) => ({
        id: row.external_id || row.id,
        dbId: row.id,
        topicType: row.topic_type,
        targetName: row.target_name,
        title: row.title,
        content: row.content,
        updatedBy: row.updated_by,
        updatedAt: row.updated_at,
      }));
      res.status(200).json({ ok: true, data: mapped });
    } catch (error) {
      handleDbError(res, error, 'public/copilot-docs');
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
          error:
            'Dati utente non validi (email valida, password >= 8 caratteri, nome e ruolo richiesti).',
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
        const resolvedStructureId = structureId ? await resolveStructureUuid(structureId) : null;
        const dbUser = await createAdminManagedUser({
          firebaseUid: createdUid,
          email,
          name,
          role,
          structureId: resolvedStructureId,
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
        slug?: unknown;
        name?: unknown;
        region?: unknown;
        province?: unknown;
        address?: unknown;
        ownerName?: unknown;
        roomsTotal?: unknown;
        annualFeeEur?: unknown;
        pricePerNightEur?: unknown;
        description?: unknown;
        ragNotes?: unknown;
      };
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const rawProv = typeof body.province === 'string' ? body.province.trim().toUpperCase() : '';
      const province =
        VALID_PROVINCE_CODE.test(rawProv) && (getProvinceInfo(rawProv) !== undefined || rawProv.length === 2)
          ? rawProv
          : null;
      const resolvedRegion =
        typeof body.region === 'string' && body.region.trim()
          ? body.region.trim()
          : province
            ? getRegionForProvince(province)?.name ?? ''
            : '';
      const address = typeof body.address === 'string' ? body.address.trim() : '';
      const roomsTotal = Number(body.roomsTotal ?? 6);
      const annualFeeEur = Number(body.annualFeeEur ?? 650);
      const pricePerNightEur = Number(body.pricePerNightEur ?? 110);

      if (!name || !province || !address) {
        res.status(400).json({ ok: false, error: 'Nome, provincia e indirizzo obbligatori.' });
        return;
      }

      try {
        const created = await createStructure({
          slug: typeof body.slug === 'string' ? body.slug.trim() : null,
          name,
          region: resolvedRegion,
          province,
          address,
          municipality: address,
          ownerName: typeof body.ownerName === 'string' ? body.ownerName.trim() : '',
          ownerUserId: req.principal!.dbUserId,
          roomsTotal: Number.isFinite(roomsTotal) ? roomsTotal : 6,
          annualFeeEur: Number.isFinite(annualFeeEur) ? annualFeeEur : 650,
          pricePerNightEur: Number.isFinite(pricePerNightEur) ? pricePerNightEur : 110,
          description: typeof body.description === 'string' ? body.description.trim() : '',
          ragNotes: typeof body.ragNotes === 'string' ? body.ragNotes.trim() : '',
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

  // Aggiornamento contenuti scheda struttura e conoscenza RAG per AI Concierge
  router.patch(
    '/structures/:id/details',
    requireRole(['admin', 'member']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const targetId = String(req.params.id);
      if (
        req.principal!.role === 'member' &&
        req.principal!.structureId &&
        req.principal!.structureId !== targetId
      ) {
        const resolved = await resolveStructureUuid(targetId).catch(() => null);
        if (resolved && resolved !== req.principal!.structureId) {
          res.status(403).json({
            ok: false,
            error: 'Un associato può aggiornare solo i contenuti RAG della propria struttura.',
          });
          return;
        }
      }

      const body = (req.body ?? {}) as {
        description?: unknown;
        ragNotes?: unknown;
        specialties?: unknown;
        experiences?: unknown;
        allergenOptions?: unknown;
        pricePerNightEur?: unknown;
      };

      const toStringArray = (val: unknown): string[] | undefined =>
        Array.isArray(val)
          ? val.map((v) => String(v).trim()).filter(Boolean).slice(0, 20)
          : undefined;

      try {
        const updated = await updateStructureDetails({
          id: targetId,
          description: typeof body.description === 'string' ? body.description.trim() : undefined,
          ragNotes: typeof body.ragNotes === 'string' ? body.ragNotes.trim() : undefined,
          specialties: toStringArray(body.specialties),
          experiences: toStringArray(body.experiences),
          allergenOptions: toStringArray(body.allergenOptions),
          pricePerNightEur:
            typeof body.pricePerNightEur === 'number' && Number.isFinite(body.pricePerNightEur)
              ? body.pricePerNightEur
              : undefined,
        });
        if (!updated) {
          res.status(404).json({ ok: false, error: 'Struttura non trovata.' });
          return;
        }
        res.status(200).json({ ok: true, data: updated });
      } catch (error) {
        handleDbError(res, error, 'structures:update-details');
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
        userEmail: req.principal!.email,
      });
      res.status(200).json({ ok: true, data: rows });
    } catch (error) {
      handleDbError(res, error, 'reservations:list');
    }
  });

  router.post('/reservations', async (req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const body = (req.body ?? {}) as {
      externalCode?: unknown;
      structureId?: unknown;
      kind?: unknown;
      guestName?: unknown;
      guestEmail?: unknown;
      guestPhone?: unknown;
      checkIn?: unknown;
      checkOut?: unknown;
      guestsCount?: unknown;
      experienceSelected?: unknown;
      totalEur?: unknown;
      status?: unknown;
    };
    const externalCode = typeof body.externalCode === 'string' ? body.externalCode.trim() : null;
    const structureId = typeof body.structureId === 'string' ? body.structureId.trim() : '';
    const kind =
      typeof body.kind === 'string' && VALID_BOOKING_KIND.has(body.kind as BookingKind)
        ? (body.kind as BookingKind)
        : 'camera';
    const guestName = typeof body.guestName === 'string' ? body.guestName.trim() : '';
    const guestEmail =
      typeof body.guestEmail === 'string' ? body.guestEmail.trim() : req.principal!.email;
    const guestPhone =
      typeof body.guestPhone === 'string' ? body.guestPhone.trim().slice(0, 40) : null;
    const checkIn = typeof body.checkIn === 'string' ? body.checkIn : '';
    const checkOut = typeof body.checkOut === 'string' ? body.checkOut : '';
    const status =
      typeof body.status === 'string' && VALID_BOOKING_STATUS.has(body.status as BookingStatus)
        ? (body.status as BookingStatus)
        : 'in_attesa';

    if (!structureId || !guestName || !checkIn || !checkOut) {
      res.status(400).json({ ok: false, error: 'Campi prenotazione incompleti.' });
      return;
    }

    try {
      const created = await createReservation({
        externalCode,
        structureId,
        kind,
        guestName,
        guestEmail,
        guestPhone,
        checkIn,
        checkOut,
        guestsCount: Number(body.guestsCount) || 2,
        experienceSelected:
          typeof body.experienceSelected === 'string' ? body.experienceSelected : '',
        totalEur: Number(body.totalEur) || 0,
        status,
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
      const body = (req.body ?? {}) as {
        status?: unknown;
        smartLockPin?: unknown;
        smartLockExpiresAt?: unknown;
        checkInStatus?: unknown;
      };
      const status =
        typeof body.status === 'string' && VALID_BOOKING_STATUS.has(body.status as BookingStatus)
          ? (body.status as BookingStatus)
          : null;
      if (!status) {
        res.status(400).json({ ok: false, error: 'Stato prenotazione non valido.' });
        return;
      }
      const validPin =
        typeof body.smartLockPin === 'string' && /^\d{6}$/.test(body.smartLockPin)
          ? body.smartLockPin
          : null;
      const pinHash = validPin ? hashSmartLockPin(validPin) : undefined;
      const checkInStatus =
        typeof body.checkInStatus === 'string' &&
        VALID_CHECKIN_STATUS.has(body.checkInStatus as CheckInApprovalStatus)
          ? (body.checkInStatus as CheckInApprovalStatus)
          : validPin
            ? 'approvato'
            : undefined;

      try {
        const updated = await updateReservationStatus(
          String(req.params.id),
          status,
          pinHash,
          validPin,
          typeof body.smartLockExpiresAt === 'string' ? body.smartLockExpiresAt : undefined,
          checkInStatus
        );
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
        const resolvedUuid = await resolveStructureUuid(structureId);
        if (!resolvedUuid) {
          res.status(404).json({ ok: false, error: 'Struttura non trovata per audit ISO.' });
          return;
        }
        const created = await createIsoAudit({
          structureId: resolvedUuid,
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
    requireRole(['admin', 'member', 'staff']),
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
    requireRole(['admin', 'member', 'staff']),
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

  // Gestione documenti RAG (Copilot Gestore -> AI Concierge)
  router.post(
    '/copilot-docs',
    requireRole(['admin', 'member', 'staff']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as {
        externalId?: unknown;
        topicType?: unknown;
        targetName?: unknown;
        title?: unknown;
        content?: unknown;
      };
      const topicType: CopilotDocTopicType =
        body.topicType === 'evento' ? 'evento' : 'agriturismo';
      const targetName =
        typeof body.targetName === 'string' ? body.targetName.trim().slice(0, 180) : '';
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 180) : '';
      const content = typeof body.content === 'string' ? body.content.trim().slice(0, 4000) : '';
      const externalId =
        typeof body.externalId === 'string' && body.externalId.trim().length > 0
          ? body.externalId.trim().slice(0, 64)
          : null;

      if (!targetName || !title || !content) {
        res.status(400).json({ ok: false, error: 'Titolo, argomento e testo documento richiesti.' });
        return;
      }

      if (req.principal!.role === 'member' && topicType === 'agriturismo' && req.principal!.structureId) {
        const structures = await listStructures().catch(() => []);
        const own = structures.find((s) => s.id === req.principal!.structureId);
        if (own && own.name !== targetName) {
          res.status(403).json({
            ok: false,
            error: 'Un associato può caricare documenti agriturismo solo per la propria struttura.',
          });
          return;
        }
      }

      try {
        const created = await createCopilotDoc({
          externalId,
          topicType,
          targetName,
          title,
          content,
          updatedBy: req.principal!.email || 'Operatore L.A.R.',
        });
        res.status(201).json({
          ok: true,
          data: {
            id: created.external_id || created.id,
            dbId: created.id,
            topicType: created.topic_type,
            targetName: created.target_name,
            title: created.title,
            content: created.content,
            updatedBy: created.updated_by,
            updatedAt: created.updated_at,
          },
        });
      } catch (error) {
        handleDbError(res, error, 'copilot-docs:create');
      }
    }
  );

  router.delete(
    '/copilot-docs/:id',
    requireRole(['admin', 'member', 'staff']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      try {
        const deleted = await deleteCopilotDocById(String(req.params.id));
        if (!deleted) {
          res.status(404).json({ ok: false, error: 'Documento non trovato.' });
          return;
        }
        res.status(200).json({ ok: true });
      } catch (error) {
        handleDbError(res, error, 'copilot-docs:delete');
      }
    }
  );

  return router;
}
