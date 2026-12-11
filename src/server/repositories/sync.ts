import { queryDb } from '../db.ts';

export interface DbSyncQueueRow {
  id: string;
  user_id: string;
  action: string;
  payload: Record<string, unknown>;
  created_at: string;
}

export async function listSyncQueueForUser(userId: string): Promise<DbSyncQueueRow[]> {
  const result = await queryDb<DbSyncQueueRow>(
    `SELECT id, user_id, action, payload, created_at
     FROM sync_queue
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 100`,
    [userId]
  );
  return result.rows;
}

export async function enqueueSyncAction(input: {
  userId: string;
  action: string;
  payload: Record<string, unknown>;
}): Promise<DbSyncQueueRow> {
  const result = await queryDb<DbSyncQueueRow>(
    `INSERT INTO sync_queue (user_id, action, payload)
     VALUES ($1, $2, $3::jsonb)
     RETURNING id, user_id, action, payload, created_at`,
    [input.userId, input.action, JSON.stringify(input.payload)]
  );
  return result.rows[0];
}
