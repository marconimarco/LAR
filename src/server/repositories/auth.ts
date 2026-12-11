import { queryDb } from '../db.ts';

export interface DbAuthLogRow {
  id: string;
  user_id: string | null;
  event: string;
  ip: string;
  user_agent: string;
  created_at: string;
}

export async function recordAuthLog(input: {
  userId: string | null;
  event: string;
  ip: string;
  userAgent: string;
}): Promise<DbAuthLogRow> {
  const result = await queryDb<DbAuthLogRow>(
    `INSERT INTO auth_logs (user_id, event, ip, user_agent)
     VALUES ($1, $2, $3, $4)
     RETURNING id, user_id, event, ip, user_agent, created_at`,
    [input.userId, input.event, input.ip, input.userAgent]
  );
  return result.rows[0];
}

export async function listAuthLogs(limitCount = 100): Promise<DbAuthLogRow[]> {
  const result = await queryDb<DbAuthLogRow>(
    `SELECT id, user_id, event, ip, user_agent, created_at
     FROM auth_logs
     ORDER BY created_at DESC
     LIMIT $1`,
    [limitCount]
  );
  return result.rows;
}

export async function listFailedAuthLogs(limitCount = 50): Promise<DbAuthLogRow[]> {
  const result = await queryDb<DbAuthLogRow>(
    `SELECT id, user_id, event, ip, user_agent, created_at
     FROM auth_logs
     WHERE event ILIKE '%fail%' OR event ILIKE '%fallit%' OR event ILIKE '%denied%'
     ORDER BY created_at DESC
     LIMIT $1`,
    [limitCount]
  );
  return result.rows;
}
