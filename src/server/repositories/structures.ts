import type { AgriturismoStatus, EmiliaProvince } from '../../types/lar.ts';
import { queryDb } from '../db.ts';

export interface DbStructureRow {
  id: string;
  name: string;
  province: EmiliaProvince;
  address: string;
  owner_user_id: string | null;
  status: AgriturismoStatus;
  rooms_total: number;
  annual_fee_eur: string;
  fee_paid: boolean;
  created_at: string;
}

export async function listStructures(): Promise<DbStructureRow[]> {
  const result = await queryDb<DbStructureRow>(
    `SELECT id, name, province, address, owner_user_id, status, rooms_total, annual_fee_eur, fee_paid, created_at
     FROM structures
     ORDER BY created_at DESC`
  );
  return result.rows;
}

export async function createStructure(input: {
  name: string;
  province: EmiliaProvince;
  address: string;
  ownerUserId: string | null;
  roomsTotal: number;
  annualFeeEur: number;
}): Promise<DbStructureRow> {
  const result = await queryDb<DbStructureRow>(
    `INSERT INTO structures (name, province, address, owner_user_id, rooms_total, annual_fee_eur)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, name, province, address, owner_user_id, status, rooms_total, annual_fee_eur, fee_paid, created_at`,
    [
      input.name,
      input.province,
      input.address,
      input.ownerUserId,
      input.roomsTotal,
      input.annualFeeEur,
    ]
  );
  return result.rows[0];
}

export async function updateStructureStatus(input: {
  id: string;
  status: AgriturismoStatus;
  feePaid?: boolean;
}): Promise<DbStructureRow | null> {
  const result = await queryDb<DbStructureRow>(
    `UPDATE structures
     SET status = $2,
         fee_paid = COALESCE($3, fee_paid)
     WHERE id = $1
     RETURNING id, name, province, address, owner_user_id, status, rooms_total, annual_fee_eur, fee_paid, created_at`,
    [input.id, input.status, input.feePaid ?? null]
  );
  return result.rows[0] ?? null;
}
