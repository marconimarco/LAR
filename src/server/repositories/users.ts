import type { UserRole } from '../../types/lar.ts';
import { queryDb } from '../db.ts';

export interface DbUserRow {
  id: string;
  firebase_uid: string;
  role: UserRole;
  name: string;
  structure_id: string | null;
  email: string;
  two_factor_enabled: boolean;
  two_factor_required: boolean;
  created_at: string;
}

export async function listUsers(): Promise<DbUserRow[]> {
  const result = await queryDb<DbUserRow>(
    `SELECT id, firebase_uid, role, name, structure_id, email, two_factor_enabled, two_factor_required, created_at
     FROM users
     ORDER BY created_at DESC`
  );
  return result.rows;
}

export async function findUserByFirebaseUid(firebaseUid: string): Promise<DbUserRow | null> {
  const result = await queryDb<DbUserRow>(
    `SELECT id, firebase_uid, role, name, structure_id, email, two_factor_enabled, two_factor_required, created_at
     FROM users
     WHERE firebase_uid = $1
     LIMIT 1`,
    [firebaseUid]
  );
  return result.rows[0] ?? null;
}

export async function upsertUserFromAuth(input: {
  firebaseUid: string;
  email: string;
  name: string;
  role: UserRole;
  twoFactorEnabled: boolean;
}): Promise<DbUserRow> {
  const result = await queryDb<DbUserRow>(
    `INSERT INTO users (firebase_uid, email, name, role, two_factor_enabled)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (firebase_uid)
     DO UPDATE SET
       email = EXCLUDED.email,
       two_factor_enabled = GREATEST(users.two_factor_enabled, EXCLUDED.two_factor_enabled)
     RETURNING id, firebase_uid, role, name, structure_id, email, two_factor_enabled, two_factor_required, created_at`,
    [input.firebaseUid, input.email, input.name, input.role, input.twoFactorEnabled]
  );
  return result.rows[0];
}

export async function createAdminManagedUser(input: {
  firebaseUid: string;
  email: string;
  name: string;
  role: UserRole;
  structureId: string | null;
  twoFactorRequired: boolean;
}): Promise<DbUserRow> {
  const result = await queryDb<DbUserRow>(
    `INSERT INTO users (firebase_uid, email, name, role, structure_id, two_factor_enabled, two_factor_required)
     VALUES ($1, $2, $3, $4, $5, FALSE, $6)
     RETURNING id, firebase_uid, role, name, structure_id, email, two_factor_enabled, two_factor_required, created_at`,
    [
      input.firebaseUid,
      input.email,
      input.name,
      input.role,
      input.structureId,
      input.twoFactorRequired,
    ]
  );
  return result.rows[0];
}

export async function updateUserTwoFactorStatus(
  firebaseUid: string,
  enabled: boolean
): Promise<DbUserRow | null> {
  const result = await queryDb<DbUserRow>(
    `UPDATE users
     SET two_factor_enabled = $2
     WHERE firebase_uid = $1
     RETURNING id, firebase_uid, role, name, structure_id, email, two_factor_enabled, two_factor_required, created_at`,
    [firebaseUid, enabled]
  );
  return result.rows[0] ?? null;
}

export async function enforceTwoFactorPolicyForRoles(
  userId: string,
  required: boolean
): Promise<DbUserRow | null> {
  const result = await queryDb<DbUserRow>(
    `UPDATE users
     SET two_factor_required = $2
     WHERE id = $1
     RETURNING id, firebase_uid, role, name, structure_id, email, two_factor_enabled, two_factor_required, created_at`,
    [userId, required]
  );
  return result.rows[0] ?? null;
}

export async function promoteUserToOwner(input: {
  firebaseUid: string;
  email: string;
  name: string;
  structureId: string | null;
}): Promise<DbUserRow> {
  const result = await queryDb<DbUserRow>(
    `INSERT INTO users (firebase_uid, email, name, role, structure_id)
     VALUES ($1, $2, $3, 'member', $4)
     ON CONFLICT (firebase_uid)
     DO UPDATE SET
       name = COALESCE(NULLIF(EXCLUDED.name, ''), users.name),
       role = CASE WHEN users.role = 'admin' THEN 'admin' ELSE 'member' END,
       structure_id = COALESCE(users.structure_id, EXCLUDED.structure_id)
     RETURNING id, firebase_uid, role, name, structure_id, email, two_factor_enabled, two_factor_required, created_at`,
    [input.firebaseUid, input.email, input.name, input.structureId]
  );
  return result.rows[0];
}

export async function setUserPrimaryStructureIfEmpty(
  userId: string,
  structureId: string
): Promise<void> {
  await queryDb(
    `UPDATE users
     SET structure_id = COALESCE(structure_id, $2)
     WHERE id = $1`,
    [userId, structureId]
  );
}
