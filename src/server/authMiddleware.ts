import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import type { UserRole } from '../types/lar.ts';
import { isDatabaseConfigured } from './db.ts';
import { adminAuth } from './firebaseAdmin.ts';
import { findUserByFirebaseUid, upsertUserFromAuth } from './repositories/users.ts';

export interface AuthenticatedPrincipal {
  firebaseUid: string;
  dbUserId: string | null;
  email: string;
  role: UserRole;
  structureId: string | null;
  twoFactorEnabled: boolean;
  decodedToken: DecodedIdToken;
}

export interface AuthRequest extends Request {
  principal?: AuthenticatedPrincipal;
}

const VALID_ROLES = new Set<UserRole>(['admin', 'member', 'staff', 'guest']);

function resolveDefaultRoleFromEmail(email: string): UserRole {
  const lower = email.toLowerCase();
  if (lower.includes('admin') || lower.includes('barbieri')) return 'admin';
  if (lower.includes('staff') || lower.includes('ferri')) return 'staff';
  if (lower.includes('member') || lower.includes('bellini') || lower.includes('podere')) {
    return 'member';
  }
  return 'guest';
}

export async function requireFirebaseAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ ok: false, error: 'Autenticazione richiesta (Bearer token mancante).' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ ok: false, error: 'Token di autenticazione vuoto.' });
    return;
  }

  if (!adminAuth) {
    res.status(503).json({
      ok: false,
      error: 'Verifica Firebase Admin non configurata sul server.',
    });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email ?? '';
    const mfaSignInSecondFactor =
      typeof decoded.firebase?.sign_in_second_factor === 'string' &&
      decoded.firebase.sign_in_second_factor.length > 0;

    let dbUserId: string | null = null;
    let role: UserRole = resolveDefaultRoleFromEmail(email);
    let structureId: string | null = null;
    let twoFactorEnabled = mfaSignInSecondFactor;

    if (isDatabaseConfigured()) {
      try {
        const existing = await findUserByFirebaseUid(decoded.uid);
        if (existing) {
          dbUserId = existing.id;
          role = VALID_ROLES.has(existing.role) ? existing.role : role;
          structureId = existing.structure_id;
          twoFactorEnabled = existing.two_factor_enabled || mfaSignInSecondFactor;
        } else {
          const created = await upsertUserFromAuth({
            firebaseUid: decoded.uid,
            email: email || `${decoded.uid}@lar-rete.local`,
            name: decoded.name || email.split('@')[0] || 'Utente L.A.R.',
            role,
            twoFactorEnabled: mfaSignInSecondFactor,
          });
          dbUserId = created.id;
          role = created.role;
          structureId = created.structure_id;
          twoFactorEnabled = created.two_factor_enabled;
        }
      } catch (dbError) {
        console.warn('Sync profilo utente su PostgreSQL non disponibile:', dbError);
      }
    }

    req.principal = {
      firebaseUid: decoded.uid,
      dbUserId,
      email,
      role,
      structureId,
      twoFactorEnabled,
      decodedToken: decoded,
    };
    next();
  } catch (error) {
    console.error('Verifica token Firebase fallita:', error);
    res.status(401).json({ ok: false, error: 'Token Firebase non valido o scaduto.' });
  }
}

export function requireRole(allowedRoles: readonly UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.principal) {
      res.status(401).json({ ok: false, error: 'Principale non autenticato.' });
      return;
    }
    if (!allowedRoles.includes(req.principal.role)) {
      res.status(403).json({
        ok: false,
        error: 'Accesso negato: ruolo insufficiente per questa risorsa.',
      });
      return;
    }
    next();
  };
}
