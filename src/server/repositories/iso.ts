import type { IsoStandardCode } from '../../types/lar.ts';
import { queryDb, withTenantTransaction, type TenantQueryContext } from '../db.ts';

export interface DbIsoAuditRow {
  id: string;
  structure_id: string;
  iso_standard: IsoStandardCode;
  score: number;
  findings: Record<string, unknown>;
  draft_manual: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export async function listIsoAudits(tenant: TenantQueryContext): Promise<DbIsoAuditRow[]> {
  return withTenantTransaction(tenant, async (client) => {
    const result = await client.query<DbIsoAuditRow>(
      `SELECT id, structure_id, iso_standard, score, findings, draft_manual, reviewed_by, reviewed_at, created_at
       FROM v_tenant_iso_audits
       ORDER BY created_at DESC`
    );
    return result.rows;
  });
}

export async function createIsoAudit(input: {
  structureId: string;
  isoStandard: IsoStandardCode;
  score: number;
  findings: Record<string, unknown>;
  draftManual: string;
  reviewedBy: string | null;
}): Promise<DbIsoAuditRow> {
  const result = await queryDb<DbIsoAuditRow>(
    `INSERT INTO iso_audits (structure_id, iso_standard, score, findings, draft_manual, reviewed_by, reviewed_at)
     VALUES ($1, $2, $3, $4::jsonb, $5, $6, CASE WHEN $6 IS NOT NULL THEN NOW() ELSE NULL END)
     RETURNING id, structure_id, iso_standard, score, findings, draft_manual, reviewed_by, reviewed_at, created_at`,
    [
      input.structureId,
      input.isoStandard,
      input.score,
      JSON.stringify(input.findings),
      input.draftManual,
      input.reviewedBy,
    ]
  );
  return result.rows[0];
}
