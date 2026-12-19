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

export async function listOwnedStructureIdentifiers(
  ownerUserId: string | null,
  primaryStructureId: string | null
): Promise<string[]> {
  if (!ownerUserId && !primaryStructureId) return [];
  const res = await queryDb<{ id: string; slug: string | null }>(
    `SELECT id, slug
     FROM structures
     WHERE ($1::uuid IS NOT NULL AND owner_user_id = $1::uuid)
        OR ($2::text IS NOT NULL AND (id::text = $2 OR slug = $2))`,
    [ownerUserId, primaryStructureId]
  );
  const ids = new Set<string>();
  for (const row of res.rows) {
    ids.add(row.id);
    if (row.slug) ids.add(row.slug);
  }
  return Array.from(ids);
}

export async function setStructureOwner(idOrSlug: string, ownerUserId: string): Promise<void> {
  await queryDb(
    `UPDATE structures
     SET owner_user_id = $2
     WHERE id::text = $1 OR slug = $1`,
    [idOrSlug, ownerUserId]
  );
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
  certifications?: string[];
  specialties?: string[];
  experiences?: string[];
  allergenOptions?: string[];
  ebikeCharging?: boolean;
  luggageTransferHub?: boolean;
  workation?: Partial<WorkationSpecs>;
  description?: string;
  ragNotes?: string;
  imageUrl?: string | null;
}): Promise<DbStructureRow> {
  const result = await queryDb<DbStructureRow>(
    `INSERT INTO structures (
      slug, name, region, province, address, municipality, owner_name, owner_user_id,
      rooms_total, annual_fee_eur, price_per_night_eur, certifications, specialties,
      experiences, allergen_options, ebike_charging, luggage_transfer_hub, workation_json,
      description, rag_notes, image_url
    )
    VALUES (
      $1, $2, $3, $4, $5, $6, $7, $8,
      $9, $10, $11, $12, $13,
      $14, $15, $16, $17, $18::jsonb,
      $19, $20, $21
    )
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
      input.certifications ?? ['Agriturismo L.A.R.', 'Prenotazione Diretta 0% OTA'],
      input.specialties ?? ['Ospitalità rurale', 'Prodotti tipici aziendali'],
      input.experiences ?? ['Degustazione aziendale', 'Soggiorno in natura'],
      input.allergenOptions ?? ['Senza glutine su richiesta'],
      input.ebikeCharging ?? false,
      input.luggageTransferHub ?? false,
      JSON.stringify(
        input.workation ?? {
          enabled: false,
          downloadMbps: 100,
          uploadMbps: 40,
          pingMs: 18,
          vineyardDesks: 4,
          weekdayPriceEur: Math.max(45, Math.round((input.pricePerNightEur ?? 110) * 0.72)),
          quietZoneLabel: 'Sala lettura / Pergolato Wi-Fi',
        }
      ),
      input.description ?? '',
      input.ragNotes ?? '',
      input.imageUrl ?? null,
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
  name?: string;
  region?: string;
  province?: string;
  address?: string;
  municipality?: string;
  roomsTotal?: number;
  certifications?: string[];
  ebikeCharging?: boolean;
  luggageTransferHub?: boolean;
  workation?: Partial<WorkationSpecs>;
  imageUrl?: string | null;
  description?: string;
  ragNotes?: string;
  specialties?: string[];
  experiences?: string[];
  allergenOptions?: string[];
  pricePerNightEur?: number;
}): Promise<DbStructureRow | null> {
  const updateImage = input.imageUrl !== undefined;
  const result = await queryDb<DbStructureRow>(
    `UPDATE structures
     SET name = COALESCE($2, name),
         region = COALESCE($3, region),
         province = COALESCE($4, province),
         address = COALESCE($5, address),
         municipality = COALESCE($6, municipality),
         rooms_total = COALESCE($7, rooms_total),
         certifications = COALESCE($8, certifications),
         ebike_charging = COALESCE($9, ebike_charging),
         luggage_transfer_hub = COALESCE($10, luggage_transfer_hub),
         workation_json = COALESCE($11::jsonb, workation_json),
         image_url = CASE WHEN $12::boolean THEN $13 ELSE image_url END,
         description = COALESCE($14, description),
         rag_notes = COALESCE($15, rag_notes),
         specialties = COALESCE($16, specialties),
         experiences = COALESCE($17, experiences),
         allergen_options = COALESCE($18, allergen_options),
         price_per_night_eur = COALESCE($19, price_per_night_eur)
     WHERE id::text = $1 OR slug = $1
     RETURNING ${STRUCTURE_SELECT}`,
    [
      input.id,
      input.name ?? null,
      input.region ?? null,
      input.province ?? null,
      input.address ?? null,
      input.municipality ?? null,
      input.roomsTotal ?? null,
      input.certifications ?? null,
      typeof input.ebikeCharging === 'boolean' ? input.ebikeCharging : null,
      typeof input.luggageTransferHub === 'boolean' ? input.luggageTransferHub : null,
      input.workation ? JSON.stringify(input.workation) : null,
      updateImage,
      input.imageUrl ?? null,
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
