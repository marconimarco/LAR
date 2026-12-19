import type { CopilotDocTopicType } from '../../types/lar.ts';
import { queryDb } from '../db.ts';

export interface DbCopilotDocRow {
  id: string;
  external_id: string | null;
  topic_type: CopilotDocTopicType;
  target_name: string;
  title: string;
  content: string;
  updated_by: string;
  updated_at: string;
}

export async function listCopilotDocs(): Promise<DbCopilotDocRow[]> {
  const result = await queryDb<DbCopilotDocRow>(
    `SELECT id, external_id, topic_type, target_name, title, content, updated_by, updated_at::text
     FROM copilot_docs
     ORDER BY updated_at DESC`
  );
  return result.rows;
}

export async function createCopilotDoc(input: {
  externalId?: string | null;
  topicType: CopilotDocTopicType;
  targetName: string;
  title: string;
  content: string;
  updatedBy: string;
}): Promise<DbCopilotDocRow> {
  const result = await queryDb<DbCopilotDocRow>(
    `INSERT INTO copilot_docs (
       external_id, topic_type, target_name, title, content, updated_by, updated_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, NOW())
     ON CONFLICT (external_id) DO UPDATE SET
       topic_type = EXCLUDED.topic_type,
       target_name = EXCLUDED.target_name,
       title = EXCLUDED.title,
       content = EXCLUDED.content,
       updated_by = EXCLUDED.updated_by,
       updated_at = NOW()
     RETURNING id, external_id, topic_type, target_name, title, content, updated_by, updated_at::text`,
    [
      input.externalId ?? null,
      input.topicType,
      input.targetName,
      input.title,
      input.content,
      input.updatedBy,
    ]
  );
  return result.rows[0];
}

export async function findCopilotDocById(
  idOrExternalId: string
): Promise<DbCopilotDocRow | null> {
  const result = await queryDb<DbCopilotDocRow>(
    `SELECT id, external_id, topic_type, target_name, title, content, updated_by, updated_at::text
     FROM copilot_docs
     WHERE id::text = $1 OR external_id = $1
     LIMIT 1`,
    [idOrExternalId]
  );
  return result.rows[0] ?? null;
}

export async function deleteCopilotDocById(idOrExternalId: string): Promise<boolean> {
  const result = await queryDb<{ id: string }>(
    `DELETE FROM copilot_docs
     WHERE id::text = $1 OR external_id = $1
     RETURNING id`,
    [idOrExternalId]
  );
  return result.rows.length > 0;
}
