import { queryDb } from '../db.ts';

export type AiDecisionKind = 'approved' | 'edited' | 'rejected';

export interface DbAiOutputRow {
  id: string;
  user_id: string | null;
  module: string;
  prompt: string;
  output: string;
  created_at: string;
}

export interface DbAiDecisionRow {
  id: string;
  ai_output_id: string;
  decision: AiDecisionKind;
  reviewer_id: string | null;
  final_output: string | null;
  decided_at: string;
}

export interface DbAiDecisionAuditRow extends DbAiDecisionRow {
  module: string;
  prompt: string;
  original_output: string;
  reviewer_name: string | null;
  reviewer_email: string | null;
}

export async function createAiOutput(input: {
  userId: string | null;
  module: string;
  prompt: string;
  output: string;
}): Promise<DbAiOutputRow> {
  const result = await queryDb<DbAiOutputRow>(
    `INSERT INTO ai_outputs (user_id, module, prompt, output)
     VALUES ($1, $2, $3, $4)
     RETURNING id, user_id, module, prompt, output, created_at`,
    [input.userId, input.module, input.prompt, input.output]
  );
  return result.rows[0];
}

export async function listAiOutputs(limitCount = 50): Promise<DbAiOutputRow[]> {
  const result = await queryDb<DbAiOutputRow>(
    `SELECT id, user_id, module, prompt, output, created_at
     FROM ai_outputs
     ORDER BY created_at DESC
     LIMIT $1`,
    [limitCount]
  );
  return result.rows;
}

export async function createAiDecision(input: {
  aiOutputId: string;
  decision: AiDecisionKind;
  reviewerId: string | null;
  finalOutput: string | null;
}): Promise<DbAiDecisionRow> {
  const result = await queryDb<DbAiDecisionRow>(
    `INSERT INTO ai_decisions (ai_output_id, decision, reviewer_id, final_output)
     VALUES ($1, $2, $3, $4)
     RETURNING id, ai_output_id, decision, reviewer_id, final_output, decided_at`,
    [input.aiOutputId, input.decision, input.reviewerId, input.finalOutput]
  );
  return result.rows[0];
}

export async function listRecentAiDecisionsWithOutputs(
  limitCount = 50
): Promise<DbAiDecisionAuditRow[]> {
  const result = await queryDb<DbAiDecisionAuditRow>(
    `SELECT d.id,
            d.ai_output_id,
            d.decision,
            d.reviewer_id,
            d.final_output,
            d.decided_at,
            o.module,
            o.prompt,
            o.output AS original_output,
            u.name AS reviewer_name,
            u.email AS reviewer_email
     FROM ai_decisions d
     INNER JOIN ai_outputs o ON o.id = d.ai_output_id
     LEFT JOIN users u ON u.id = d.reviewer_id
     ORDER BY d.decided_at DESC
     LIMIT $1`,
    [limitCount]
  );
  return result.rows;
}
