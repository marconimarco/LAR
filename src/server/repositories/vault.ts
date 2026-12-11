import { queryDb } from '../db.ts';

export interface DbVaultMessageRow {
  id: string;
  sender_id: string;
  encrypted_payload: string;
  iv: string;
  expires_at: string | null;
  created_at: string;
}

export async function listActiveVaultMessages(): Promise<DbVaultMessageRow[]> {
  const result = await queryDb<DbVaultMessageRow>(
    `SELECT id, sender_id, encrypted_payload, iv, expires_at, created_at
     FROM vault_messages
     WHERE expires_at IS NULL OR expires_at > NOW()
     ORDER BY created_at DESC
     LIMIT 100`
  );
  return result.rows;
}

export async function createVaultMessage(input: {
  senderId: string;
  encryptedPayload: string;
  iv: string;
  expiresAt: string | null;
}): Promise<DbVaultMessageRow> {
  const result = await queryDb<DbVaultMessageRow>(
    `INSERT INTO vault_messages (sender_id, encrypted_payload, iv, expires_at)
     VALUES ($1, $2, $3, $4)
     RETURNING id, sender_id, encrypted_payload, iv, expires_at, created_at`,
    [input.senderId, input.encryptedPayload, input.iv, input.expiresAt]
  );
  return result.rows[0];
}

export async function purgeExpiredVaultMessages(): Promise<number> {
  const result = await queryDb(
    `DELETE FROM vault_messages WHERE expires_at IS NOT NULL AND expires_at <= NOW()`
  );
  return result.rowCount ?? 0;
}
