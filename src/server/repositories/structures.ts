import type { AgriturismoStatus, WorkationSpecs } from '../../types/lar.ts';
import { queryDb } from '../db.ts';

export interface DbStructureRow {
  id: string;
  slug: string | null;
  name: string;
  region: string;
  province: string;
  address: string;
  municipality: string;
  owner_name: string;
  owner_user_id: string | null;
  status: AgriturismoStatus;
  rooms_total: number;
  rooms_occupied: number;
  annual_fee_eur: string;
  fee_paid: boolean;
  monthly_revenue_eur: string;
  price_per_night_eur: string;
  certifications: string[];
  specialties: string[];
  experiences: string[];
  allergen_options: string[];
  ebike_charging: boolean;
  luggage_transfer_hub: boolean;
  workation_json: Partial<WorkationSpecs> | null;
  description: string;
  rag_notes: string;
  image_url: string | null;
  created_at: string;
}

const STRUCTURE_SELECT = `
  id, slug, name, region, province, address, municipality, owner_name, owner_user_id,
  status, rooms_total, rooms_occupied, annual_fee_eur, fee_paid, monthly_revenue_eur,
  price_per_night_eur, certifications, specialties, experiences, allergen_options,
  ebike_charging, luggage_transfer_hub, workation_json, description, rag_notes,
  image_url, created_at
`;

export async function listStructures(): Promise<DbStructureRow[]> {
  const result = await queryDb<DbStructureRow>(
    `SELECT ${STRUCTURE_SELECT}
     FROM structures
     ORDER BY created_at ASC`
  );
  return result.rows;
}

export async function resolveStructureUuid(idOrSlug: string): Promise<string | null> {
  const trimmed = idOrSlug.trim();
  if (!trimmed) return null;
  const result = await queryDb<{ id: string }>(
    `SELECT id
     FROM structures
     WHERE id::text = $1 OR slug = $1
     LIMIT 1`,
    [trimmed]
  );
  return result.rows[0]?.id ?? null;
}

export async function createStructure(input: {
  slug?: string | null;
  name: string;
  region?: string;
  province: string;
  address: string;
  municipality?: string;
  ownerName?: string;
  ownerUserId: string | null;
  roomsTotal: number;
  annualFeeEur: number;
  pricePerNightEur?: number;
  description?: string;
  ragNotes?: string;
}): Promise<DbStructureRow> {
  const result = await queryDb<DbStructureRow>(
    `INSERT INTO structures (
      slug, name, region, province, address, municipality, owner_name, owner_user_id,
      rooms_total, annual_fee_eur, price_per_night_eur, description, rag_notes
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
    RETURNING ${STRUCTURE_SELECT}`,
    [
      input.slug ?? null,
      input.name,
      input.region ?? '',
      input.province,
      input.address,
      input.municipality ?? input.address,
      input.ownerName ?? '',
      input.ownerUserId,
      input.roomsTotal,
      input.annualFeeEur,
      input.pricePerNightEur ?? 110,
      input.description ?? '',
      input.ragNotes ?? '',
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
     WHERE id::text = $1 OR slug = $1
     RETURNING ${STRUCTURE_SELECT}`,
    [input.id, input.status, input.feePaid ?? null]
  );
  return result.rows[0] ?? null;
}

export async function updateStructureDetails(input: {
  id: string;
  description?: string;
  ragNotes?: string;
  specialties?: string[];
  experiences?: string[];
  allergenOptions?: string[];
  pricePerNightEur?: number;
}): Promise<DbStructureRow | null> {
  const result = await queryDb<DbStructureRow>(
    `UPDATE structures
     SET description = COALESCE($2, description),
         rag_notes = COALESCE($3, rag_notes),
         specialties = COALESCE($4, specialties),
         experiences = COALESCE($5, experiences),
         allergen_options = COALESCE($6, allergen_options),
         price_per_night_eur = COALESCE($7, price_per_night_eur)
     WHERE id::text = $1 OR slug = $1
     RETURNING ${STRUCTURE_SELECT}`,
    [
      input.id,
      input.description ?? null,
      input.ragNotes ?? null,
      input.specialties ?? null,
      input.experiences ?? null,
      input.allergenOptions ?? null,
      input.pricePerNightEur ?? null,
    ]
  );
  return result.rows[0] ?? null;
}
