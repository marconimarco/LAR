import type { BookingStatus } from '../../types/lar.ts';
import { queryDb, withTenantTransaction, type TenantQueryContext } from '../db.ts';

export interface DbReservationRow {
  id: string;
  structure_id: string;
  guest_name: string;
  guest_email: string | null;
  check_in: string;
  check_out: string;
  pin_hash: string | null;
  status: BookingStatus;
  created_at: string;
}

export interface DbMenuItemRow {
  id: string;
  structure_id: string;
  name: string;
  allergens: string[];
  price_cents: number;
  language: string;
  created_at: string;
}

export async function listReservations(tenant: TenantQueryContext): Promise<DbReservationRow[]> {
  return withTenantTransaction(tenant, async (client) => {
    const result = await client.query<DbReservationRow>(
      `SELECT id, structure_id, guest_name, guest_email, check_in, check_out, pin_hash, status, created_at
       FROM v_tenant_reservations
       ORDER BY created_at DESC`
    );
    return result.rows;
  });
}

export async function createReservation(input: {
  structureId: string;
  guestName: string;
  guestEmail: string | null;
  checkIn: string;
  checkOut: string;
}): Promise<DbReservationRow> {
  const result = await queryDb<DbReservationRow>(
    `INSERT INTO reservations (structure_id, guest_name, guest_email, check_in, check_out)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, structure_id, guest_name, guest_email, check_in, check_out, pin_hash, status, created_at`,
    [input.structureId, input.guestName, input.guestEmail, input.checkIn, input.checkOut]
  );
  return result.rows[0];
}

export async function updateReservationStatus(
  id: string,
  status: BookingStatus,
  pinHash?: string | null
): Promise<DbReservationRow | null> {
  const result = await queryDb<DbReservationRow>(
    `UPDATE reservations
     SET status = $2,
         pin_hash = COALESCE($3, pin_hash)
     WHERE id = $1
     RETURNING id, structure_id, guest_name, guest_email, check_in, check_out, pin_hash, status, created_at`,
    [id, status, pinHash ?? null]
  );
  return result.rows[0] ?? null;
}

export async function listMenuItems(structureId?: string): Promise<DbMenuItemRow[]> {
  if (structureId) {
    const result = await queryDb<DbMenuItemRow>(
      `SELECT id, structure_id, name, allergens, price_cents, language, created_at
       FROM menu_items
       WHERE structure_id = $1
       ORDER BY created_at DESC`,
      [structureId]
    );
    return result.rows;
  }

  const result = await queryDb<DbMenuItemRow>(
    `SELECT id, structure_id, name, allergens, price_cents, language, created_at
     FROM menu_items
     ORDER BY created_at DESC`
  );
  return result.rows;
}
