import { ACADEMY_COURSES, INITIAL_APP_STATE } from '../../data/seedData.ts';
import type {
  CircularWasteEntry,
  DamagePhotoRecord,
  EncryptedVaultDocument,
  FarmEvent,
  FidelityWallet,
  GrantOpportunity,
  GuestReview,
  InstitutionalCodeTables,
  InstitutionalGuestRecord,
  LuggageTransferRequest,
  QuantumRoutePlan,
  SavedGrantDossier,
  StaffShift,
  TableProductOrder,
} from '../../types/lar.ts';
import { queryDb } from '../db.ts';
import { upsertAcademyCourse } from './larModules.ts';

async function loadStructureLookup(): Promise<Map<string, string>> {
  const res = await queryDb<{ id: string; slug: string | null; name: string }>(
    `SELECT id, slug, name FROM structures`
  );
  const map = new Map<string, string>();
  for (const row of res.rows) {
    map.set(row.id, row.id);
    if (row.slug) map.set(row.slug, row.id);
    if (row.name) map.set(row.name.trim().toLowerCase(), row.id);
  }
  return map;
}

function resolveUuid(
  lookup: Map<string, string>,
  idOrSlug?: string | null,
  name?: string | null
): string | null {
  if (idOrSlug) {
    const direct = lookup.get(idOrSlug.trim());
    if (direct) return direct;
  }
  if (name) {
    const byName = lookup.get(name.trim().toLowerCase());
    if (byName) return byName;
  }
  return null;
}

function safeTimestamp(value: string | undefined): string {
  if (!value) return new Date().toISOString();
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : new Date().toISOString();
}

export async function syncWorkspaceSliceToTables(
  moduleKey: string,
  payload: unknown
): Promise<void> {
  const lookup = await loadStructureLookup().catch(() => new Map<string, string>());

  switch (moduleKey) {
    case 'grants': {
      if (!Array.isArray(payload)) return;
      for (const item of payload as GrantOpportunity[]) {
        if (!item?.id || !item?.title) continue;
        await queryDb(
          `INSERT INTO grants (
             id, code, program, title, focus_area, aid_intensity_pct, max_grant_eur,
             deadline_label, region, eligible_provinces, eligible_cities, summary,
             published, staff_note, updated_at
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::timestamptz)
           ON CONFLICT (id) DO UPDATE SET
             code = EXCLUDED.code,
             program = EXCLUDED.program,
             title = EXCLUDED.title,
             focus_area = EXCLUDED.focus_area,
             aid_intensity_pct = EXCLUDED.aid_intensity_pct,
             max_grant_eur = EXCLUDED.max_grant_eur,
             deadline_label = EXCLUDED.deadline_label,
             region = EXCLUDED.region,
             eligible_provinces = EXCLUDED.eligible_provinces,
             eligible_cities = EXCLUDED.eligible_cities,
             summary = EXCLUDED.summary,
             published = EXCLUDED.published,
             staff_note = EXCLUDED.staff_note,
             updated_at = EXCLUDED.updated_at`,
          [
            String(item.id).slice(0, 80),
            String(item.code ?? '').slice(0, 80),
            String(item.program ?? '').slice(0, 160),
            String(item.title).slice(0, 260),
            String(item.focusArea ?? 'Qualità & Digitale').slice(0, 100),
            Math.max(0, Math.min(100, Number(item.aidIntensityPct) || 0)),
            Math.max(0, Number(item.maxGrantEur) || 0),
            String(item.deadlineLabel ?? '').slice(0, 120),
            String(item.region ?? 'Nazionale').slice(0, 100),
            Array.isArray(item.eligibleProvinces) ? item.eligibleProvinces.map(String) : [],
            Array.isArray(item.eligibleCities) ? item.eligibleCities.map(String) : [],
            String(item.summary ?? '').slice(0, 2000),
            item.published !== false,
            String(item.staffNote ?? '').slice(0, 1000),
            safeTimestamp(item.updatedAt),
          ]
        );
      }
      return;
    }

    case 'grantDossiers': {
      if (!Array.isArray(payload)) return;
      for (const item of payload as SavedGrantDossier[]) {
        if (!item?.id || !item?.grantTitle) continue;
        const structUuid = resolveUuid(lookup, item.agriturismoId, item.agriturismoName);
        await queryDb(
          `INSERT INTO grant_dossiers (
             id, grant_id, grant_title, agriturismo_id, structure_uuid, agriturismo_name,
             compatibility_pct, estimated_grant_eur, status, created_at
           )
           VALUES ($1, NULLIF($2, ''), $3, $4, $5, $6, $7, $8, $9, $10::timestamptz)
           ON CONFLICT (id) DO UPDATE SET
             status = EXCLUDED.status,
             compatibility_pct = EXCLUDED.compatibility_pct,
             estimated_grant_eur = EXCLUDED.estimated_grant_eur,
             structure_uuid = COALESCE(EXCLUDED.structure_uuid, grant_dossiers.structure_uuid)`,
          [
            String(item.id).slice(0, 80),
            item.grantId ? String(item.grantId).slice(0, 80) : '',
            String(item.grantTitle).slice(0, 260),
            String(item.agriturismoId ?? '').slice(0, 80),
            structUuid,
            String(item.agriturismoName ?? '').slice(0, 160),
            Math.max(0, Math.min(100, Number(item.compatibilityPct) || 0)),
            Math.max(0, Number(item.estimatedGrantEur) || 0),
            item.status === 'inviato' ? 'inviato' : 'in_preparazione',
            safeTimestamp(item.createdAt),
          ]
        ).catch(() => undefined);
      }
      return;
    }

    case 'farmEvents': {
      if (!Array.isArray(payload)) return;
      for (const item of payload as FarmEvent[]) {
        if (!item?.id || !item?.title) continue;
        const structUuid = resolveUuid(lookup, item.agriturismoId, item.agriturismoName);
        await queryDb(
          `INSERT INTO farm_events (
             id, agriturismo_id, structure_uuid, agriturismo_name, title,
             date_label, category, seats_left, price_eur
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
           ON CONFLICT (id) DO UPDATE SET
             title = EXCLUDED.title,
             date_label = EXCLUDED.date_label,
             category = EXCLUDED.category,
             seats_left = EXCLUDED.seats_left,
             price_eur = EXCLUDED.price_eur,
             structure_uuid = COALESCE(EXCLUDED.structure_uuid, farm_events.structure_uuid)`,
          [
            String(item.id).slice(0, 80),
            String(item.agriturismoId ?? '').slice(0, 80),
            structUuid,
            String(item.agriturismoName ?? '').slice(0, 160),
            String(item.title).slice(0, 220),
            String(item.dateLabel ?? '').slice(0, 100),
            String(item.category ?? 'Degustazione').slice(0, 80),
            Math.max(0, Math.round(Number(item.seatsLeft) || 0)),
            Math.max(0, Number(item.priceEur) || 0),
          ]
        );
      }
      return;
    }

    case 'bookedEventIds': {
      if (!Array.isArray(payload)) return;
      for (const eventId of payload) {
        if (typeof eventId !== 'string' || !eventId.trim()) continue;
        await queryDb(
          `INSERT INTO booked_events (event_id) VALUES ($1) ON CONFLICT (event_id) DO NOTHING`,
          [eventId.trim().slice(0, 80)]
        ).catch(() => undefined);
      }
      return;
    }

    case 'damagePhotos': {
      if (!Array.isArray(payload)) return;
      for (const item of payload as DamagePhotoRecord[]) {
        if (!item?.id) continue;
        const structUuid = resolveUuid(lookup, item.agriturismoId, item.agriturismoName);
        await queryDb(
          `INSERT INTO damage_photos (
             id, agriturismo_id, structure_uuid, agriturismo_name, event_type,
             asset_affected, latitude, longitude, gps_accuracy_label, captured_at,
             timestamp_display, sha256_fingerprint, photo_data_url, notes, author_name
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::timestamptz,$11,$12,$13,$14,$15)
           ON CONFLICT (id) DO UPDATE SET
             notes = EXCLUDED.notes,
             structure_uuid = COALESCE(EXCLUDED.structure_uuid, damage_photos.structure_uuid)`,
          [
            String(item.id).slice(0, 80),
            String(item.agriturismoId ?? '').slice(0, 80),
            structUuid,
            String(item.agriturismoName ?? '').slice(0, 160),
            String(item.eventType ?? 'Grandine').slice(0, 60),
            String(item.assetAffected ?? '').slice(0, 200),
            Number(item.latitude) || 0,
            Number(item.longitude) || 0,
            String(item.gpsAccuracyLabel ?? '').slice(0, 100),
            safeTimestamp(item.capturedAt),
            String(item.timestampDisplay ?? '').slice(0, 80),
            String(item.sha256Fingerprint ?? '').slice(0, 128),
            typeof item.photoDataUrl === 'string' ? item.photoDataUrl.slice(0, 750_000) : null,
            String(item.notes ?? '').slice(0, 1000),
            String(item.authorName ?? '').slice(0, 120),
          ]
        );
      }
      return;
    }

    case 'circularEntries': {
      if (!Array.isArray(payload)) return;
      for (const item of payload as CircularWasteEntry[]) {
        if (!item?.id || !item?.materialLabel) continue;
        const structUuid = resolveUuid(lookup, item.agriturismoId, item.agriturismoName);
        await queryDb(
          `INSERT INTO circular_waste_entries (
             id, agriturismo_id, structure_uuid, agriturismo_name, stream_type,
             material_label, cer_code, quantity_kg, destination, partner_name,
             co2_saved_kg, iso_21401_points, recorded_at, status
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::timestamptz,$14)
           ON CONFLICT (id) DO UPDATE SET
             quantity_kg = EXCLUDED.quantity_kg,
             status = EXCLUDED.status,
             partner_name = EXCLUDED.partner_name,
             structure_uuid = COALESCE(EXCLUDED.structure_uuid, circular_waste_entries.structure_uuid)`,
          [
            String(item.id).slice(0, 80),
            String(item.agriturismoId ?? '').slice(0, 80),
            structUuid,
            String(item.agriturismoName ?? '').slice(0, 160),
            String(item.streamType ?? 'scarti_organici').slice(0, 60),
            String(item.materialLabel).slice(0, 220),
            String(item.cerCode ?? '').slice(0, 32),
            Math.max(0, Number(item.quantityKg) || 0),
            String(item.destination ?? 'scambio_socio_lar').slice(0, 60),
            String(item.partnerName ?? '').slice(0, 200),
            Math.max(0, Number(item.co2SavedKg) || 0),
            Math.max(0, Number(item.iso21401ContributionPoints) || 0),
            safeTimestamp(item.recordedAt),
            item.status === 'prenotato_socio' || item.status === 'conferito'
              ? item.status
              : 'disponibile',
          ]
        );
      }
      return;
    }

    case 'staffShifts': {
      if (!Array.isArray(payload)) return;
      for (const item of payload as StaffShift[]) {
        if (!item?.id || !item?.staffName) continue;
        const structUuid = resolveUuid(lookup, item.agriturismoId, null);
        await queryDb(
          `INSERT INTO staff_shifts (
             id, agriturismo_id, structure_uuid, staff_name, area, shift_date,
             start_time, end_time, notes, status
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
           ON CONFLICT (id) DO UPDATE SET
             staff_name = EXCLUDED.staff_name,
             area = EXCLUDED.area,
             shift_date = EXCLUDED.shift_date,
             start_time = EXCLUDED.start_time,
             end_time = EXCLUDED.end_time,
             notes = EXCLUDED.notes,
             status = EXCLUDED.status,
             structure_uuid = COALESCE(EXCLUDED.structure_uuid, staff_shifts.structure_uuid)`,
          [
            String(item.id).slice(0, 80),
            String(item.agriturismoId ?? '').slice(0, 80),
            structUuid,
            String(item.staffName).slice(0, 140),
            String(item.area ?? '').slice(0, 100),
            String(item.date ?? '').slice(0, 20),
            String(item.startTime ?? '').slice(0, 16),
            String(item.endTime ?? '').slice(0, 16),
            String(item.notes ?? '').slice(0, 600),
            item.status === 'completato' ? 'completato' : 'programmato',
          ]
        );
      }
      return;
    }

    case 'institutionalRecords': {
      if (!Array.isArray(payload)) return;
      for (const item of payload as InstitutionalGuestRecord[]) {
        if (!item?.id || !item?.surname || !item?.firstName) continue;
        const structUuid = resolveUuid(lookup, item.agriturismoId, item.agriturismoName);
        await queryDb(
          `INSERT INTO institutional_guest_records (
             id, agriturismo_id, structure_uuid, agriturismo_name, istat_structure_code,
             surname, first_name, gender, birth_date, birth_place, birth_municipality_code,
             birth_province_code, birth_country_code, residence, citizenship, citizenship_code,
             document_type, document_number, issuing_authority, issuing_place_code,
             arrival_date, nights_count, guest_kind_code, created_at
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24::timestamptz)
           ON CONFLICT (id) DO UPDATE SET
             surname = EXCLUDED.surname,
             first_name = EXCLUDED.first_name,
             arrival_date = EXCLUDED.arrival_date,
             nights_count = EXCLUDED.nights_count,
             guest_kind_code = EXCLUDED.guest_kind_code,
             structure_uuid = COALESCE(EXCLUDED.structure_uuid, institutional_guest_records.structure_uuid)`,
          [
            String(item.id).slice(0, 80),
            String(item.agriturismoId ?? '').slice(0, 80),
            structUuid,
            String(item.agriturismoName ?? '').slice(0, 160),
            String(item.istatStructureCode ?? '').slice(0, 64),
            String(item.surname).slice(0, 80),
            String(item.firstName).slice(0, 60),
            item.gender === 'F' ? 'F' : 'M',
            String(item.birthDate ?? '').slice(0, 20),
            String(item.birthPlace ?? '').slice(0, 120),
            item.birthMunicipalityCode ?? null,
            item.birthProvinceCode ?? null,
            item.birthCountryCode ?? null,
            item.residence ?? null,
            String(item.citizenship ?? '').slice(0, 80),
            item.citizenshipCode ?? null,
            String(item.documentType ?? '').slice(0, 32),
            String(item.documentNumber ?? '').slice(0, 40),
            String(item.issuingAuthority ?? '').slice(0, 120),
            item.issuingPlaceCode ?? null,
            String(item.arrivalDate ?? '').slice(0, 20),
            Math.max(1, Math.min(30, Number(item.nightsCount) || 1)),
            ['16', '17', '18', '19', '20'].includes(item.guestKindCode) ? item.guestKindCode : '16',
            safeTimestamp(item.createdAt),
          ]
        );
      }
      return;
    }

    case 'institutionalCodeTables': {
      if (!payload || typeof payload !== 'object') return;
      const tables = payload as InstitutionalCodeTables;
      const keys: Array<keyof Pick<InstitutionalCodeTables, 'comuni' | 'stati' | 'documenti' | 'alloggiati' | 'tipiAlloggio'>> = [
        'comuni',
        'stati',
        'documenti',
        'alloggiati',
        'tipiAlloggio',
      ];
      for (const k of keys) {
        if (!Array.isArray(tables[k])) continue;
        await queryDb(
          `INSERT INTO institutional_code_tables (table_key, entries, imported_at, source_note, updated_at)
           VALUES ($1, $2::jsonb, $3::timestamptz, $4, NOW())
           ON CONFLICT (table_key) DO UPDATE SET
             entries = EXCLUDED.entries,
             imported_at = EXCLUDED.imported_at,
             source_note = EXCLUDED.source_note,
             updated_at = NOW()`,
          [
            k,
            JSON.stringify(tables[k]),
            tables.importedAt ? safeTimestamp(tables.importedAt) : null,
            String(tables.sourceNote ?? '').slice(0, 300),
          ]
        );
      }
      return;
    }

    case 'luggageTransfers': {
      if (!Array.isArray(payload)) return;
      for (const item of payload as LuggageTransferRequest[]) {
        if (!item?.id || !item?.travelerName) continue;
        const fromUuid = resolveUuid(lookup, null, item.fromAgriturismo);
        const toUuid = resolveUuid(lookup, null, item.toAgriturismo);
        await queryDb(
          `INSERT INTO luggage_transfers (
             id, from_agriturismo, to_agriturismo, from_structure_uuid, to_structure_uuid,
             traveler_name, transfer_date, bags_count, route_name, status, created_at
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::timestamptz)
           ON CONFLICT (id) DO UPDATE SET
             status = EXCLUDED.status,
             bags_count = EXCLUDED.bags_count`,
          [
            String(item.id).slice(0, 80),
            String(item.fromAgriturismo ?? '').slice(0, 160),
            String(item.toAgriturismo ?? '').slice(0, 160),
            fromUuid,
            toUuid,
            String(item.travelerName).slice(0, 140),
            String(item.transferDate ?? '').slice(0, 20),
            Math.max(1, Number(item.bagsCount) || 1),
            String(item.routeName ?? '').slice(0, 160),
            item.status === 'in_viaggio' || item.status === 'consegnato'
              ? item.status
              : 'prenotato',
            safeTimestamp(item.createdAt),
          ]
        );
      }
      return;
    }

    case 'tableOrders': {
      if (!Array.isArray(payload)) return;
      for (const item of payload as TableProductOrder[]) {
        if (!item?.id) continue;
        const structUuid = resolveUuid(lookup, null, item.agriturismoName);
        await queryDb(
          `INSERT INTO table_orders (
             id, structure_uuid, agriturismo_name, table_number, lot_code,
             product_name, quantity, total_eur, cashback_earned_eur, created_at
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::timestamptz)
           ON CONFLICT (id) DO UPDATE SET
             quantity = EXCLUDED.quantity,
             total_eur = EXCLUDED.total_eur,
             cashback_earned_eur = EXCLUDED.cashback_earned_eur,
             structure_uuid = COALESCE(EXCLUDED.structure_uuid, table_orders.structure_uuid)`,
          [
            String(item.id).slice(0, 80),
            structUuid,
            String(item.agriturismoName ?? '').slice(0, 160),
            String(item.tableNumber ?? '').slice(0, 40),
            String(item.lotCode ?? '').slice(0, 80),
            String(item.productName ?? '').slice(0, 200),
            Math.max(1, Math.round(Number(item.quantity) || 1)),
            Math.max(0, Number(item.totalEur) || 0),
            Math.max(0, Number(item.cashbackEarnedEur) || 0),
            safeTimestamp(item.createdAt),
          ]
        );
      }
      return;
    }

    case 'reviews': {
      if (!Array.isArray(payload)) return;
      for (const item of payload as GuestReview[]) {
        if (!item?.id || !item?.authorName) continue;
        await queryDb(
          `INSERT INTO guest_reviews (
             id, platform, author_name, rating, date_label, review_text, reply_draft
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7)
           ON CONFLICT (id) DO UPDATE SET
             reply_draft = EXCLUDED.reply_draft,
             rating = EXCLUDED.rating`,
          [
            String(item.id).slice(0, 80),
            String(item.platform ?? 'Google').slice(0, 40),
            String(item.authorName).slice(0, 120),
            Math.max(1, Math.min(5, Number(item.rating) || 5)),
            String(item.dateLabel ?? '').slice(0, 60),
            String(item.text ?? '').slice(0, 2000),
            item.replyDraft ? String(item.replyDraft).slice(0, 2000) : null,
          ]
        );
      }
      return;
    }

    case 'quantumRoutes': {
      if (!Array.isArray(payload)) return;
      for (const item of payload as QuantumRoutePlan[]) {
        if (!item?.id || !item?.depotName) continue;
        await queryDb(
          `INSERT INTO quantum_routes (
             id, depot_name, ordered_stops, total_distance_km, baseline_distance_km,
             qubo_energy, iterations, created_at
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8::timestamptz)
           ON CONFLICT (id) DO UPDATE SET
             ordered_stops = EXCLUDED.ordered_stops,
             total_distance_km = EXCLUDED.total_distance_km`,
          [
            String(item.id).slice(0, 80),
            String(item.depotName).slice(0, 160),
            Array.isArray(item.orderedStops) ? item.orderedStops.map(String) : [],
            Math.max(0, Number(item.totalDistanceKm) || 0),
            Math.max(0, Number(item.baselineDistanceKm) || 0),
            Number(item.quboEnergy) || 0,
            Math.max(0, Math.round(Number(item.iterations) || 0)),
            safeTimestamp(item.createdAt),
          ]
        );
      }
      return;
    }

    case 'encryptedDocs': {
      if (!Array.isArray(payload)) return;
      for (const item of payload as EncryptedVaultDocument[]) {
        if (!item?.id || !item?.title) continue;
        const structUuid = resolveUuid(lookup, null, item.agriturismoName);
        await queryDb(
          `INSERT INTO encrypted_vault_documents (
             id, title, category, agriturismo_name, structure_uuid, algorithm,
             pqc_hybrid_mode, iv_base64, ciphertext_base64, sha256_digest,
             key_fingerprint, created_by, created_at
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::timestamptz)
           ON CONFLICT (id) DO NOTHING`,
          [
            String(item.id).slice(0, 80),
            String(item.title).slice(0, 200),
            String(item.category ?? 'Documento ISO').slice(0, 60),
            String(item.agriturismoName ?? '').slice(0, 160),
            structUuid,
            String(item.algorithm ?? 'AES-GCM-256').slice(0, 40),
            String(item.pqcHybridMode ?? '').slice(0, 120),
            String(item.ivBase64 ?? ''),
            String(item.ciphertextBase64 ?? ''),
            String(item.sha256Digest ?? ''),
            String(item.keyFingerprint ?? ''),
            String(item.createdBy ?? '').slice(0, 120),
            safeTimestamp(item.createdAt),
          ]
        );
      }
      return;
    }

    case 'fidelity': {
      if (!payload || typeof payload !== 'object') return;
      const wallet = payload as FidelityWallet;
      if (!wallet.passportCode) return;
      await queryDb(
        `INSERT INTO fidelity_wallets (passport_code, holder_name, balance_eur, tier_label, updated_at)
         VALUES ($1,$2,$3,$4,NOW())
         ON CONFLICT (passport_code) DO UPDATE SET
           holder_name = EXCLUDED.holder_name,
           balance_eur = EXCLUDED.balance_eur,
           tier_label = EXCLUDED.tier_label,
           updated_at = NOW()`,
        [
          String(wallet.passportCode).slice(0, 64),
          String(wallet.holderName ?? '').slice(0, 140),
          Math.max(0, Number(wallet.balanceEur) || 0),
          String(wallet.tierLabel ?? 'Base').slice(0, 60),
        ]
      );
      if (Array.isArray(wallet.movements)) {
        for (const mov of wallet.movements) {
          if (!mov?.id) continue;
          await queryDb(
            `INSERT INTO fidelity_movements (id, wallet_code, label, amount_eur, kind, created_at)
             VALUES ($1,$2,$3,$4,$5,$6::timestamptz)
             ON CONFLICT (id) DO NOTHING`,
            [
              String(mov.id).slice(0, 80),
              String(wallet.passportCode).slice(0, 64),
              String(mov.label ?? '').slice(0, 220),
              Number(mov.amountEur) || 0,
              mov.kind === 'utilizzo' ? 'utilizzo' : 'accredito',
              safeTimestamp(mov.createdAt),
            ]
          );
        }
      }
      return;
    }

    case 'emergencyCheckedIds': {
      if (!Array.isArray(payload)) return;
      await queryDb(`DELETE FROM emergency_checklist_states`);
      for (const stepId of payload) {
        if (typeof stepId !== 'string' || !stepId.trim()) continue;
        await queryDb(
          `INSERT INTO emergency_checklist_states (step_id, checked, updated_at)
           VALUES ($1, TRUE, NOW())
           ON CONFLICT (step_id) DO UPDATE SET checked = TRUE, updated_at = NOW()`,
          [stepId.trim().slice(0, 80)]
        );
      }
      return;
    }

    case 'metaTimestamps': {
      if (!payload || typeof payload !== 'object') return;
      for (const [k, v] of Object.entries(payload as Record<string, unknown>)) {
        if (v === undefined || v === null) continue;
        await queryDb(
          `INSERT INTO system_meta_timestamps (meta_key, meta_value, updated_at)
           VALUES ($1, $2, NOW())
           ON CONFLICT (meta_key) DO UPDATE SET meta_value = EXCLUDED.meta_value, updated_at = NOW()`,
          [String(k).slice(0, 80), String(v).slice(0, 2000)]
        );
      }
      return;
    }

    default:
      return;
  }
}

export async function seedRelationalTablesIfEmpty(): Promise<void> {
  // 1. Seed dei corsi Academy interni (così le FK di academy_completions sono valide)
  const coursesCount = await queryDb<{ total: string }>(
    'SELECT COUNT(*)::text AS total FROM academy_courses'
  );
  if (Number(coursesCount.rows[0]?.total ?? 0) === 0) {
    for (const course of ACADEMY_COURSES) {
      await upsertAcademyCourse(course, 'seed').catch(() => undefined);
    }
  }

  // 2. Seed tabelle dedicate ex network_workspace_state
  const checks: Array<{ key: string; table: string; value: unknown }> = [
    { key: 'grants', table: 'grants', value: INITIAL_APP_STATE.grants },
    { key: 'farmEvents', table: 'farm_events', value: INITIAL_APP_STATE.farmEvents },
    { key: 'damagePhotos', table: 'damage_photos', value: INITIAL_APP_STATE.damagePhotos },
    { key: 'circularEntries', table: 'circular_waste_entries', value: INITIAL_APP_STATE.circularEntries },
    { key: 'staffShifts', table: 'staff_shifts', value: INITIAL_APP_STATE.staffShifts },
    { key: 'institutionalRecords', table: 'institutional_guest_records', value: INITIAL_APP_STATE.institutionalRecords },
    { key: 'luggageTransfers', table: 'luggage_transfers', value: INITIAL_APP_STATE.luggageTransfers },
    { key: 'reviews', table: 'guest_reviews', value: INITIAL_APP_STATE.reviews },
    { key: 'fidelity', table: 'fidelity_wallets', value: INITIAL_APP_STATE.fidelity },
  ];

  for (const check of checks) {
    const res = await queryDb<{ total: string }>(`SELECT COUNT(*)::text AS total FROM ${check.table}`);
    if (Number(res.rows[0]?.total ?? 0) === 0) {
      await syncWorkspaceSliceToTables(check.key, check.value);
    }
  }
}

export async function resolveAndLinkStructureUuid(
  idOrSlug?: string | null,
  name?: string | null
): Promise<string | null> {
  const lookup = await loadStructureLookup().catch(() => new Map<string, string>());
  return resolveUuid(lookup, idOrSlug, name);
}
