import type { BookingKind, BookingStatus, CheckInApprovalStatus } from '../../types/lar.ts';
import { queryDb, withTenantTransaction, type TenantQueryContext } from '../db.ts';
import { resolveStructureUuid } from './structures.ts';

export interface DbReservationRow {
  id: string;
  external_code: string | null;
  structure_id: string;
  structure_slug?: string | null;
  structure_name?: string | null;
  kind: BookingKind;
  guest_name: string;
  guest_email: string | null;
  guest_phone: string | null;
  check_in: string;
  check_out: string;
  guests_count: number;
  experience_selected: string;
  total_eur: string;
  pin_hash: string | null;
  smart_lock_pin_display: string | null;
  smart_lock_expires_at: string | null;
  check_in_status: CheckInApprovalStatus;
  document_type: string | null;
  document_number_masked: string | null;
  status: BookingStatus;
  created_at: string;
}

export interface DbMenuItemRow {
  id: string;
  structure_id: string;
  structure_slug?: string | null;
  course: string;
  name: string;
  description: string;
  title_json: Record<string, string>;
  description_json: Record<string, string>;
  allergens: string[];
  price_cents: number;
  suggested_wine_id: string;
  language: string;
  created_at: string;
}

export async function listReservations(tenant: TenantQueryContext): Promise<DbReservationRow[]> {
  return withTenantTransaction(tenant, async (client) => {
    const result = await client.query<DbReservationRow>(
      `SELECT r.id,
              r.external_code,
              r.structure_id,
              s.slug AS structure_slug,
              s.name AS structure_name,
              r.kind,
              r.guest_name,
              r.guest_email,
              r.guest_phone,
              r.check_in::text,
              r.check_out::text,
              r.guests_count,
              r.experience_selected,
              r.total_eur::text,
              r.pin_hash,
              r.smart_lock_pin_display,
              r.smart_lock_expires_at::text,
              r.check_in_status,
              r.document_type,
              r.document_number_masked,
              r.status,
              r.created_at::text
       FROM v_tenant_reservations r
       LEFT JOIN structures s ON s.id = r.structure_id
       ORDER BY r.created_at DESC`
    );
    return result.rows;
  });
}

export async function createReservation(input: {
  externalCode?: string | null;
  structureId: string;
  kind?: BookingKind;
  guestName: string;
  guestEmail: string | null;
  guestPhone?: string | null;
  checkIn: string;
  checkOut: string;
  guestsCount?: number;
  experienceSelected?: string;
  totalEur?: number;
  status?: BookingStatus;
}): Promise<DbReservationRow> {
  const structureUuid = await resolveStructureUuid(input.structureId);
  if (!structureUuid) {
    throw new Error('Struttura non trovata nel database.');
  }

  const result = await queryDb<DbReservationRow>(
    `INSERT INTO reservations (
      external_code, structure_id, kind, guest_name, guest_email, guest_phone,
      check_in, check_out, guests_count, experience_selected, total_eur, status
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
    RETURNING id, external_code, structure_id, kind, guest_name, guest_email, guest_phone,
              check_in::text, check_out::text, guests_count, experience_selected,
              total_eur::text, pin_hash, smart_lock_pin_display,
              smart_lock_expires_at::text, check_in_status, document_type,
              document_number_masked, status, created_at::text`,
    [
      input.externalCode ?? null,
      structureUuid,
      input.kind ?? 'camera',
      input.guestName,
      input.guestEmail,
      input.guestPhone ?? null,
      input.checkIn,
      input.checkOut,
      input.guestsCount ?? 2,
      input.experienceSelected ?? '',
      input.totalEur ?? 0,
      input.status ?? 'in_attesa',
    ]
  );
  return result.rows[0];
}

export async function requestReservationCheckIn(input: {
  idOrCode: string;
  documentType: string;
  documentNumberMasked: string;
}): Promise<DbReservationRow | null> {
  const result = await queryDb<DbReservationRow>(
    `UPDATE reservations
     SET check_in_status = 'in_attesa_host',
         document_type = $2,
         document_number_masked = $3
     WHERE id::text = $1 OR external_code = $1
     RETURNING id, external_code, structure_id, kind, guest_name, guest_email, guest_phone,
               check_in::text, check_out::text, guests_count, experience_selected,
               total_eur::text, pin_hash, smart_lock_pin_display,
               smart_lock_expires_at::text, check_in_status, document_type,
               document_number_masked, status, created_at::text`,
    [input.idOrCode, input.documentType, input.documentNumberMasked]
  );
  return result.rows[0] ?? null;
}

export async function updateReservationStatus(
  idOrCode: string,
  status: BookingStatus,
  pinHash?: string | null,
  pinDisplay?: string | null,
  expiresAt?: string | null,
  checkInStatus?: CheckInApprovalStatus
): Promise<DbReservationRow | null> {
  const result = await queryDb<DbReservationRow>(
    `UPDATE reservations
     SET status = $2,
         pin_hash = COALESCE($3, pin_hash),
         smart_lock_pin_display = COALESCE($4, smart_lock_pin_display),
         smart_lock_expires_at = COALESCE($5::timestamptz, smart_lock_expires_at),
         check_in_status = COALESCE($6, check_in_status)
     WHERE id::text = $1 OR external_code = $1
     RETURNING id, external_code, structure_id, kind, guest_name, guest_email, guest_phone,
               check_in::text, check_out::text, guests_count, experience_selected,
               total_eur::text, pin_hash, smart_lock_pin_display,
               smart_lock_expires_at::text, check_in_status, document_type,
               document_number_masked, status, created_at::text`,
    [
      idOrCode,
      status,
      pinHash ?? null,
      pinDisplay ?? null,
      expiresAt ?? null,
      checkInStatus ?? null,
    ]
  );
  return result.rows[0] ?? null;
}

export async function listMenuItems(structureId?: string): Promise<DbMenuItemRow[]> {
  if (structureId) {
    const result = await queryDb<DbMenuItemRow>(
      `SELECT m.id, m.structure_id, s.slug AS structure_slug, m.course, m.name, m.description,
              m.title_json, m.description_json, m.allergens, m.price_cents,
              m.suggested_wine_id, m.language, m.created_at::text
       FROM menu_items m
       LEFT JOIN structures s ON s.id = m.structure_id
       WHERE m.structure_id::text = $1 OR s.slug = $1
       ORDER BY m.created_at ASC`,
      [structureId]
    );
    return result.rows;
  }

  const result = await queryDb<DbMenuItemRow>(
    `SELECT m.id, m.structure_id, s.slug AS structure_slug, m.course, m.name, m.description,
            m.title_json, m.description_json, m.allergens, m.price_cents,
            m.suggested_wine_id, m.language, m.created_at::text
     FROM menu_items m
     LEFT JOIN structures s ON s.id = m.structure_id
     ORDER BY m.created_at ASC`
  );
  return result.rows;
}
