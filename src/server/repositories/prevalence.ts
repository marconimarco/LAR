import { queryDb, withTenantTransaction, type TenantQueryContext } from '../db.ts';
import { resolveStructureUuid } from './structures.ts';

export interface DbPrevalenceRow {
  id: string;
  structure_id: string;
  self_produced_pct: string;
  lar_members_pct: string;
  third_party_pct: string;
  period: string;
  created_at: string;
}

function normalizePeriodToDate(rawPeriod: string): string {
  const trimmed = rawPeriod.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  if (/^\d{4}-\d{2}$/.test(trimmed)) return `${trimmed}-01`;
  return new Date().toISOString().slice(0, 10);
}

export async function listPrevalenceRecords(
  tenant: TenantQueryContext
): Promise<DbPrevalenceRow[]> {
  return withTenantTransaction(tenant, async (client) => {
    const result = await client.query<DbPrevalenceRow>(
      `SELECT id, structure_id, self_produced_pct, lar_members_pct, third_party_pct, period::text, created_at::text
       FROM v_tenant_prevalence_records
       ORDER BY period DESC, created_at DESC`
    );
    return result.rows;
  });
}

export async function createPrevalenceRecord(input: {
  structureId: string;
  selfProducedPct: number;
  larMembersPct: number;
  thirdPartyPct: number;
  period: string;
}): Promise<DbPrevalenceRow> {
  const structureUuid = await resolveStructureUuid(input.structureId);
  if (!structureUuid) {
    throw new Error('Struttura non trovata per il registro prevalenza.');
  }
  const normalizedDate = normalizePeriodToDate(input.period);
  const result = await queryDb<DbPrevalenceRow>(
    `INSERT INTO prevalence_records (structure_id, self_produced_pct, lar_members_pct, third_party_pct, period)
     VALUES ($1, $2, $3, $4, $5::date)
     RETURNING id, structure_id, self_produced_pct, lar_members_pct, third_party_pct, period::text, created_at::text`,
    [
      structureUuid,
      input.selfProducedPct,
      input.larMembersPct,
      input.thirdPartyPct,
      normalizedDate,
    ]
  );
  return result.rows[0];
}
