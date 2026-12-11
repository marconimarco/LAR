import { queryDb, withTenantTransaction, type TenantQueryContext } from '../db.ts';

export interface DbPrevalenceRow {
  id: string;
  structure_id: string;
  self_produced_pct: string;
  lar_members_pct: string;
  third_party_pct: string;
  period: string;
  created_at: string;
}

export async function listPrevalenceRecords(
  tenant: TenantQueryContext
): Promise<DbPrevalenceRow[]> {
  return withTenantTransaction(tenant, async (client) => {
    const result = await client.query<DbPrevalenceRow>(
      `SELECT id, structure_id, self_produced_pct, lar_members_pct, third_party_pct, period, created_at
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
  const result = await queryDb<DbPrevalenceRow>(
    `INSERT INTO prevalence_records (structure_id, self_produced_pct, lar_members_pct, third_party_pct, period)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, structure_id, self_produced_pct, lar_members_pct, third_party_pct, period, created_at`,
    [
      input.structureId,
      input.selfProducedPct,
      input.larMembersPct,
      input.thirdPartyPct,
      input.period,
    ]
  );
  return result.rows[0];
}
