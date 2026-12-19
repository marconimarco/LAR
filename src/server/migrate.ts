import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INITIAL_AGRITURISMI, INITIAL_APP_STATE, INITIAL_BOOKINGS, MENU_DISHES } from '../data/seedData.ts';
import {
  executeSqlScript,
  isDatabaseConfigured,
  queryDb,
  verifyDatabaseConnection,
} from './db.ts';
import { seedOperationalTablesIfEmpty } from './repositories/larModules.ts';
import { seedRelationalTablesIfEmpty } from './repositories/relationalSync.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface MigrationResult {
  migrated: boolean;
  driver: 'neon-serverless' | 'pg-pool' | 'none';
  tables: string[];
  seededStructures: number;
  ranAt?: string;
  error?: string;
}

let lastMigrationStatus: MigrationResult | null = null;

export function getLastMigrationStatus(): MigrationResult | null {
  return lastMigrationStatus;
}

export async function runMigrationsAndSeed(): Promise<MigrationResult> {
  if (!isDatabaseConfigured()) {
    return {
      migrated: false,
      driver: 'none',
      tables: [],
      seededStructures: 0,
      error: 'DATABASE_URL non configurata nell’ambiente.',
    };
  }

  const migration001Path = path.resolve(__dirname, '../../migrations/001_init.sql');
  const migration002Path = path.resolve(__dirname, '../../migrations/002_lar_modules.sql');
  const migration003Path = path.resolve(__dirname, '../../migrations/003_relational_schema.sql');
  const sql001 = fs.readFileSync(migration001Path, 'utf8');
  const sql002 = fs.existsSync(migration002Path) ? fs.readFileSync(migration002Path, 'utf8') : '';
  const sql003 = fs.existsSync(migration003Path) ? fs.readFileSync(migration003Path, 'utf8') : '';

  await executeSqlScript(sql001);
  if (sql002) {
    await executeSqlScript(sql002);
  }
  if (sql003) {
    await executeSqlScript(sql003);
  }

  let seededStructures = 0;
  const countRes = await queryDb<{ total: string }>('SELECT COUNT(*)::text AS total FROM structures');
  const existingCount = Number(countRes.rows[0]?.total ?? 0);

  const slugToUuid = new Map<string, string>();
  for (const agri of INITIAL_AGRITURISMI) {
    const inserted = await queryDb<{ id: string }>(
      `INSERT INTO structures (
        slug, name, region, province, address, municipality, owner_name, status,
        rooms_total, rooms_occupied, annual_fee_eur, fee_paid, monthly_revenue_eur,
        price_per_night_eur, certifications, specialties, experiences, allergen_options,
        ebike_charging, luggage_transfer_hub, workation_json, description, rag_notes, image_url
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21::jsonb, $22, $23, $24)
      ON CONFLICT (slug) DO UPDATE SET
        region = COALESCE(NULLIF(structures.region, ''), EXCLUDED.region)
      RETURNING id`,
      [
        agri.id,
        agri.name,
        agri.region ?? '',
        agri.province,
        agri.municipality,
        agri.municipality,
        agri.ownerName,
        agri.status,
        agri.roomsTotal,
        agri.roomsOccupied,
        agri.annualFeeEur,
        agri.feePaid,
        agri.monthlyRevenueEur,
        agri.pricePerNightEur,
        agri.certifications,
        agri.specialties,
        agri.experiences,
        agri.allergenOptions,
        agri.ebikeCharging,
        agri.luggageTransferHub,
        JSON.stringify(agri.workation),
        agri.description,
        agri.ragNotes ?? '',
        agri.imageUrl,
      ]
    );
    if (inserted.rows[0]?.id) {
      slugToUuid.set(agri.id, inserted.rows[0].id);
      if (existingCount === 0) seededStructures += 1;
    }
  }

  if (existingCount === 0) {
    for (const dish of MENU_DISHES) {
      const structureUuid = slugToUuid.get(dish.agriturismoId);
      if (!structureUuid) continue;
      await queryDb(
        `INSERT INTO menu_items (
          structure_id, course, name, description, title_json, description_json,
          allergens, price_cents, suggested_wine_id, language
        )
        VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8, $9, 'it')`,
        [
          structureUuid,
          dish.course,
          dish.title.it,
          dish.description.it,
          JSON.stringify(dish.title),
          JSON.stringify(dish.description),
          dish.allergens,
          Math.round(dish.priceEur * 100),
          dish.suggestedWineId,
        ]
      );
    }

    for (const booking of INITIAL_BOOKINGS) {
      const structureUuid = slugToUuid.get(booking.agriturismoId);
      if (!structureUuid) continue;
      await queryDb(
        `INSERT INTO reservations (
          external_code, structure_id, kind, guest_name, guest_email, guest_phone,
          check_in, check_out, guests_count, experience_selected, total_eur,
          check_in_status, status
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        ON CONFLICT (external_code) DO NOTHING`,
        [
          booking.id,
          structureUuid,
          booking.kind,
          booking.guestName,
          booking.guestEmail,
          booking.guestPhone ?? null,
          booking.checkIn,
          booking.checkOut,
          booking.guestsCount,
          booking.experienceSelected,
          booking.totalEur,
          booking.checkInStatus ?? 'non_richiesto',
          booking.status,
        ]
      );
    }
  }

  const docsCountRes = await queryDb<{ total: string }>('SELECT COUNT(*)::text AS total FROM copilot_docs');
  const existingDocsCount = Number(docsCountRes.rows[0]?.total ?? 0);
  if (existingDocsCount === 0) {
    for (const doc of INITIAL_APP_STATE.copilotDocs) {
      await queryDb(
        `INSERT INTO copilot_docs (
          external_id, topic_type, target_name, title, content, updated_by, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7::timestamptz)
        ON CONFLICT (external_id) DO NOTHING`,
        [
          doc.id,
          doc.topicType,
          doc.targetName,
          doc.title,
          doc.content,
          doc.updatedBy,
          doc.updatedAt,
        ]
      );
    }
  }

  await seedOperationalTablesIfEmpty();
  await seedRelationalTablesIfEmpty();
  if (sql003) {
    // Rilancia gli UPDATE idempotenti di collegamento FK sui nuovi record seedati
    const backfillStart = sql003.indexOf('-- C. COLLEGAMENTO AUTOMATICO');
    if (backfillStart >= 0) {
      await executeSqlScript(sql003.slice(backfillStart));
    }
  }

  const health = await verifyDatabaseConnection();
  const result: MigrationResult = {
    migrated: health.connected,
    driver: health.driver,
    tables: health.tables,
    seededStructures,
    ranAt: new Date().toISOString(),
    error: health.error,
  };
  lastMigrationStatus = result;
  return result;
}

const isDirectExecution =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectExecution) {
  runMigrationsAndSeed()
    .then((result) => {
      console.log('Risultato migrazione PostgreSQL Neon:', JSON.stringify(result, null, 2));
      process.exit(result.migrated ? 0 : 1);
    })
    .catch((err) => {
      console.error('Migrazione PostgreSQL Neon fallita:', err);
      process.exit(1);
    });
}
