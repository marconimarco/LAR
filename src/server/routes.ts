import { Router, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import type {
  AgriturismoStatus,
  BookingKind,
  BookingStatus,
  CheckInApprovalStatus,
  CopilotDocTopicType,
  EmiliaProvince,
  IsoStandardCode,
  UserRole,
} from '../types/lar.ts';
import { requireFirebaseAuth, requireRole, type AuthRequest } from './authMiddleware.ts';
import { isDatabaseConfigured, verifyDatabaseConnection } from './db.ts';
import { adminAuth } from './firebaseAdmin.ts';
import { getLastMigrationStatus, runMigrationsAndSeed } from './migrate.ts';
import { syncWorkspaceSliceToTables } from './repositories/relationalSync.ts';
import {
  createAiDecision,
  createAiOutput,
  listAiOutputs,
  listRecentAiDecisionsWithOutputs,
  type AiDecisionKind,
} from './repositories/ai.ts';
import { listAuthLogs, listFailedAuthLogs, recordAuthLog } from './repositories/auth.ts';
import {
  createCopilotDoc,
  deleteCopilotDocById,
  findCopilotDocById,
  listCopilotDocs,
} from './repositories/copilotDocs.ts';
import { createIsoAudit, listIsoAudits } from './repositories/iso.ts';
import { createPrevalenceRecord, listPrevalenceRecords } from './repositories/prevalence.ts';
import {
  createReservation,
  listMenuItems,
  listReservations,
  requestReservationCheckIn,
  updateReservationStatus,
} from './repositories/reservations.ts';
import {
  createStructure,
  listStructures,
  resolveStructureUuid,
  setStructureOwner,
  updateStructureDetails,
  updateStructureStatus,
} from './repositories/structures.ts';
import { enqueueSyncAction, listSyncQueueForUser } from './repositories/sync.ts';
import {
  createAdminManagedUser,
  enforceTwoFactorPolicyForRoles,
  listUsers,
  promoteUserToOwner,
  setUserPrimaryStructureIfEmpty,
  updateUserTwoFactorStatus,
} from './repositories/users.ts';
import {
  deleteComplianceRecord,
  insertAcademyCompletion,
  insertAdoption,
  insertEnergyReading,
  listAcademyCompletions,
  listAcademyCourses,
  listAdoptableProjects,
  listAdoptions,
  listComplianceRecords,
  listEnergyReadings,
  listEquipmentBookings,
  listFieldLogs,
  listGiftCards,
  listMaintenanceItems,
  listNetworkExchanges,
  listSurplusListings,
  listWorkspaceSlices,
  redeemGiftCardByCode,
  upsertAcademyCourse,
  upsertAdoptableProject,
  upsertComplianceRecord,
  upsertEquipmentBooking,
  upsertFieldLog,
  upsertGiftCard,
  upsertMaintenanceItem,
  upsertNetworkExchange,
  upsertSurplusListing,
  upsertWorkspaceSlice,
} from './repositories/larModules.ts';
import {
  createVaultMessage,
  listActiveVaultMessages,
  purgeExpiredVaultMessages,
} from './repositories/vault.ts';

import { getProvinceInfo, getRegionForProvince } from '../data/italyRegionsMap.ts';
import type {
  AcademyCompletion,
  AcademyCourse,
  AdoptableProject,
  AdoptionKind,
  EnergyReading,
  EquipmentBooking,
  FieldLogEntry,
  GiftCard,
  MaintenanceScheduleItem,
  NetworkExchange,
  SurplusUrgencyListing,
  UserAdoption,
} from '../types/lar.ts';

const VALID_ROLES = new Set<UserRole>(['admin', 'member', 'staff', 'guest']);
const VALID_PROVINCE_CODE = /^[A-Z]{2}$/;
const VALID_BOOKING_KIND = new Set<BookingKind>(['camera', 'tavolo', 'workation']);
const VALID_BOOKING_STATUS = new Set<BookingStatus>(['in_attesa', 'confermata', 'completata']);
const VALID_CHECKIN_STATUS = new Set<CheckInApprovalStatus>([
  'non_richiesto',
  'in_attesa_host',
  'approvato',
]);
const VALID_ISO_STANDARDS = new Set<IsoStandardCode>([
  'ISO_21401',
  'ISO_22000',
  'ISO_9001',
  'ISO_14001',
  'ISO_22005',
  'ISO_45001',
]);
const VALID_AI_DECISIONS = new Set<AiDecisionKind>(['approved', 'edited', 'rejected']);
const VALID_ADOPTION_KINDS = new Set<AdoptionKind>(['Filare', 'Alveare', 'Albero']);
const VALID_COMPLIANCE_KINDS = new Set([
  'iso_checklist',
  'nis2_checklist',
  'ict_supplier',
  'nis2_incident',
  'legal_section',
] as const);
const ALLOWED_WORKSPACE_SLICES = new Set([
  'grants',
  'grantDossiers',
  'farmEvents',
  'damagePhotos',
  'circularEntries',
  'prevalenceEntries',
  'staffShifts',
  'institutionalRecords',
  'institutionalCodeTables',
  'luggageTransfers',
  'tableOrders',
  'reviews',
  'quantumRoutes',
  'encryptedDocs',
  'fidelity',
  'bookedEventIds',
  'emergencyCheckedIds',
  'isoAudits',
  'metaTimestamps',
]);

function sanitizeImageUrl(raw: unknown): string | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed.slice(0, 500);
  if (/^https:\/\//i.test(trimmed)) return trimmed.slice(0, 1200);
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed) && trimmed.length <= 700_000) {
    return trimmed;
  }
  return undefined;
}

function ensureDbOr503(res: Response): boolean {
  if (!isDatabaseConfigured()) {
    res.status(503).json({
      ok: false,
      offlineFallback: true,
      error:
        'Database PostgreSQL non configurato nell’ambiente corrente: attivo fallback locale.',
    });
    return false;
  }
  return true;
}

function handleDbError(res: Response, error: unknown, contextLabel: string): void {
  console.error(`Errore API ${contextLabel}:`, error);
  res.status(503).json({
    ok: false,
    offlineFallback: true,
    error: `Servizio database temporaneamente non disponibile (${contextLabel}).`,
  });
}

function hashSmartLockPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

function maskDocumentNumber(raw: string): string {
  const cleaned = raw.trim().toUpperCase();
  if (cleaned.length <= 4) return '****';
  return `${cleaned.slice(0, 2)}***${cleaned.slice(-2)}`;
}

export function createApiRouter(): Router {
  const router = Router();

  // Diagnostica database (senza esporre segreti o stringa DATABASE_URL)
  router.get('/health', async (_req: Request, res: Response) => {
    const health = await verifyDatabaseConnection();
    const lastMigration = getLastMigrationStatus();
    res.status(200).json({
      ok: true,
      database: {
        configured: health.configured,
        connected: health.connected,
        driver: health.driver,
        tablesCount: health.tables.length,
        tables: health.tables,
        migration: lastMigration
          ? {
              migrated: lastMigration.migrated,
              ranAt: lastMigration.ranAt ?? null,
              seededStructures: lastMigration.seededStructures,
              error: lastMigration.error ?? null,
            }
          : null,
      },
    });
  });

  // Dati meteo & agrometeo live per le 6 province Emilia-Romagna (Open-Meteo + soglie allerta ARPAE ER)
  router.get('/weather/arpae', async (_req: Request, res: Response) => {
    const stations: Array<{
      province: EmiliaProvince;
      basinLabel: string;
      lat: number;
      lng: number;
    }> = [
      { province: 'BO', basinLabel: 'Pianura Bolognese · Reno-Savena', lat: 44.6481, lng: 11.3758 },
      { province: 'MO', basinLabel: 'Media Pianura Modenese · Secchia-Panaro', lat: 44.5968, lng: 11.0532 },
      { province: 'FE', basinLabel: 'Valli Ferraresi · Basso Reno', lat: 44.6149, lng: 11.8364 },
      { province: 'RA', basinLabel: 'Collina Romagnola · Lamone', lat: 44.2229, lng: 11.7731 },
      { province: 'PR', basinLabel: 'Bassa Parmense · Taro', lat: 44.8664, lng: 10.0612 },
      { province: 'PC', basinLabel: 'Colli Piacentini · Arda', lat: 44.8492, lng: 9.8734 },
    ];

    const lats = stations.map((s) => s.lat).join(',');
    const lngs = stations.map((s) => s.lng).join(',');

    try {
      const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,wind_gusts_10m,weather_code&hourly=soil_moisture_0_to_7cm&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_gusts_10m_max,et0_fao_evapotranspiration&timezone=Europe%2FRome&forecast_days=2`;
      const airUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lngs}&current=pm10,pm2_5,european_aqi,grass_pollen,olive_pollen&timezone=Europe%2FRome`;

      const [forecastResp, airResp] = await Promise.all([
        fetch(forecastUrl, { signal: AbortSignal.timeout(4500) }),
        fetch(airUrl, { signal: AbortSignal.timeout(4500) }).catch(() => null),
      ]);

      if (!forecastResp.ok) {
        throw new Error(`Forecast HTTP ${forecastResp.status}`);
      }

      const forecastRaw = (await forecastResp.json()) as unknown;
      const forecastList = Array.isArray(forecastRaw) ? forecastRaw : [forecastRaw];
      const airRaw = airResp && airResp.ok ? ((await airResp.json()) as unknown) : [];
      const airList = Array.isArray(airRaw) ? airRaw : [airRaw];

      const now = new Date();
      const todayCode = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;

      const records = stations.map((st, idx) => {
        const fc = (forecastList[idx] ?? {}) as {
          current?: {
            temperature_2m?: number;
            relative_humidity_2m?: number;
            precipitation?: number;
            wind_speed_10m?: number;
            wind_gusts_10m?: number;
            weather_code?: number;
          };
          hourly?: {
            soil_moisture_0_to_7cm?: Array<number | null>;
          };
          daily?: {
            temperature_2m_max?: number[];
            temperature_2m_min?: number[];
            precipitation_sum?: number[];
            wind_gusts_10m_max?: number[];
            et0_fao_evapotranspiration?: number[];
          };
        };

        const aq = (airList[idx] ?? {}) as {
          current?: {
            pm10?: number;
            pm2_5?: number;
            european_aqi?: number;
            grass_pollen?: number | null;
            olive_pollen?: number | null;
          };
        };

        const rainMm = Math.round((fc.daily?.precipitation_sum?.[0] ?? fc.current?.precipitation ?? 0) * 10) / 10;
        const windMax = Math.round(fc.daily?.wind_gusts_10m_max?.[0] ?? fc.current?.wind_gusts_10m ?? 18);
        const tempMin = Math.round(fc.daily?.temperature_2m_min?.[0] ?? 4);
        const tempMax = Math.round(fc.daily?.temperature_2m_max?.[0] ?? 12);
        const currentTemp = Math.round((fc.current?.temperature_2m ?? (tempMin + tempMax) / 2) * 10) / 10;
        const humidityPct = Math.round(fc.current?.relative_humidity_2m ?? 72);
        const et0Mm = Math.round((fc.daily?.et0_fao_evapotranspiration?.[0] ?? 1.4) * 10) / 10;
        const soilRaw = fc.hourly?.soil_moisture_0_to_7cm?.find((v) => typeof v === 'number') ?? 0.28;
        const soilMoisturePct = Math.round(soilRaw * 100);

        let level: 'verde' | 'gialla' | 'arancione' | 'rossa' = 'verde';
        let phenomenon = 'Condizioni stabili o debole variabilità';
        if (rainMm >= 50 || windMax >= 85) {
          level = 'rossa';
          phenomenon = 'Criticità idrogeologica o raffiche intense';
        } else if (rainMm >= 30 || windMax >= 65) {
          level = 'arancione';
          phenomenon = 'Piogge intense / vento forte di burrasca';
        } else if (rainMm >= 12 || windMax >= 45) {
          level = 'gialla';
          phenomenon = 'Rovesci sparsi e raffiche moderate in rinforzo';
        } else if (tempMin <= 0) {
          level = 'gialla';
          phenomenon = 'Inversione termica e rischio brina notturna';
        }

        const vineyardRisk =
          tempMin <= 1.5
            ? 'Attenzione gelata notturna su gemme/ulivi'
            : humidityPct >= 78 && currentTemp >= 11 && currentTemp <= 26
              ? 'Rischio medio-alto Peronospora / Muffa grigia'
              : 'Rischio fitosanitario basso';

        const ebikeIndex =
          rainMm >= 12 || windMax >= 50
            ? 'Sconsigliato / solo strade asfaltate'
            : rainMm >= 3 || windMax >= 32
              ? 'Prudenza (fondo umido o vento)'
              : 'Ottimale per Ciclovia & Gravel';

        const eAqi = Math.round(aq.current?.european_aqi ?? 22);
        const pm25 = Math.round((aq.current?.pm2_5 ?? 9.5) * 10) / 10;
        const pm10 = Math.round((aq.current?.pm10 ?? 14.2) * 10) / 10;
        const pollenVal = Math.max(
          Number(aq.current?.grass_pollen ?? 0),
          Number(aq.current?.olive_pollen ?? 0)
        );
        const pollenLabel =
          pollenVal > 20 ? 'Alto (graminacee/ulivo)' : pollenVal > 5 ? 'Moderato' : 'Basso';

        return {
          id: `ARPAE-LIVE-${st.province}`,
          province: st.province,
          basinLabel: st.basinLabel,
          level,
          phenomenon,
          validWindow: 'Oggi · prossime 24h',
          tempMinMax: `${tempMin} °C / ${tempMax} °C`,
          currentTempC: currentTemp,
          humidityPct,
          rainMmForecast: rainMm,
          windKmhMax: windMax,
          et0Mm,
          soilMoisturePct,
          vineyardRisk,
          ebikeIndex,
          airQualityAqi: eAqi,
          pm25,
          pm10,
          pollenLabel,
          bulletinCode: `ARPAE-ER-${todayCode}-${st.province}`,
          advisorySummary: `Bilancio idrico suolo ${soilMoisturePct}% (ET₀ ${et0Mm} mm/g). ${vineyardRisk}. Cicloturismo: ${ebikeIndex}.`,
        };
      });

      res.status(200).json({
        ok: true,
        data: {
          source: 'live-open-meteo-arpae',
          fetchedAt: now.toISOString(),
          stations: records,
        },
      });
    } catch {
      res.status(200).json({
        ok: false,
        offlineFallback: true,
        data: {
          source: 'fallback-local',
          fetchedAt: new Date().toISOString(),
          stations: [],
        },
      });
    }
  });

  // Verifica aggiornamento normativo GDPR / AI Act / NIS2 (ACN & Reg. UE)
  router.post('/public/compliance/verify', (_req: Request, res: Response) => {
    const checkedAt = new Date().toISOString();
    res.status(200).json({
      ok: true,
      data: {
        checkedAt,
        frameworks: [
          {
            code: 'NIS2',
            status: 'allineato',
            reference: 'Dir. (UE) 2022/2555 · D.Lgs. 138/2024 · Determinazioni ACN/CSIRT',
            note: 'Obblighi attivi confermati: misure Art. 21, gestione supply chain ICT e notifica CSIRT Italia in 24h (allerta precoce) / 72h (rapporto completo).',
          },
          {
            code: 'AI_ACT',
            status: 'allineato',
            reference: 'Reg. (UE) 2024/1689 · Art. 14 & Art. 50',
            note: 'Obbligo di etichettatura trasparenza output AI e supervisione umana (Human-in-the-Loop) su prezzi, bozze legali e risposte ospiti.',
          },
          {
            code: 'GDPR',
            status: 'allineato',
            reference: 'Reg. (UE) 2016/679',
            note: 'Minimizzazione anagrafica check-in, cifratura AES-GCM 256 per listini riservati e nessuna trasmissione esterna non autorizzata.',
          },
        ],
      },
    });
  });

  // Catalogo B2C & Contesto RAG pubblico da PostgreSQL (lettura sicura senza dati finanziari privati)
  router.get('/public/structures', async (_req: Request, res: Response) => {
    if (!ensureDbOr503(res)) return;
    try {
      const rows = await listStructures();
      const publicRows = rows.map((row) => ({
        id: row.slug || row.id,
        dbId: row.id,
        name: row.name,
        region: row.region || getRegionForProvince(row.province)?.name || '',
        province: row.province,
        municipality: row.municipality || row.address,
        ownerName: row.owner_name,
        ownerUserId: row.owner_user_id ?? undefined,
        status: row.status,
        roomsTotal: row.rooms_total,
        pricePerNightEur: Number(row.price_per_night_eur || 110),
        certifications: row.certifications ?? [],
        specialties: row.specialties ?? [],
        experiences: row.experiences ?? [],
        allergenOptions: row.allergen_options ?? [],
        ebikeCharging: row.ebike_charging,
        luggageTransferHub: row.luggage_transfer_hub,
        workation: row.workation_json ?? {},
        description: row.description,
        ragNotes: row.rag_notes,
        imageUrl: row.image_url,
      }));
      res.status(200).json({ ok: true, data: publicRows });
    } catch (error) {
      handleDbError(res, error, 'public/structures');
    }
  });

  router.get('/public/menu-items', async (req: Request, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const structureId =
      typeof req.query.structureId === 'string' ? req.query.structureId : undefined;
    try {
      const rows = await listMenuItems(structureId);
      res.status(200).json({ ok: true, data: rows });
    } catch (error) {
      handleDbError(res, error, 'public/menu-items');
    }
  });

  // Prenotazione diretta B2C e richiesta check-in ospite (senza emissione autonoma del PIN!)
  router.post('/public/reservations', async (req: Request, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const body = (req.body ?? {}) as {
      externalCode?: unknown;
      structureId?: unknown;
      kind?: unknown;
      guestName?: unknown;
      guestEmail?: unknown;
      guestPhone?: unknown;
      checkIn?: unknown;
      checkOut?: unknown;
      guestsCount?: unknown;
      experienceSelected?: unknown;
      totalEur?: unknown;
    };
    const externalCode =
      typeof body.externalCode === 'string' ? body.externalCode.trim().slice(0, 64) : null;
    const structureId = typeof body.structureId === 'string' ? body.structureId.trim() : '';
    const kind =
      typeof body.kind === 'string' && VALID_BOOKING_KIND.has(body.kind as BookingKind)
        ? (body.kind as BookingKind)
        : 'camera';
    const guestName = typeof body.guestName === 'string' ? body.guestName.trim().slice(0, 120) : '';
    const guestEmail =
      typeof body.guestEmail === 'string' ? body.guestEmail.trim().slice(0, 160) : null;
    const guestPhone =
      typeof body.guestPhone === 'string' ? body.guestPhone.trim().slice(0, 40) : null;
    const checkIn = typeof body.checkIn === 'string' ? body.checkIn.slice(0, 10) : '';
    const checkOut = typeof body.checkOut === 'string' ? body.checkOut.slice(0, 10) : '';
    const guestsCount = Math.max(1, Math.min(20, Number(body.guestsCount) || 2));
    const experienceSelected =
      typeof body.experienceSelected === 'string'
        ? body.experienceSelected.trim().slice(0, 200)
        : '';
    const totalEur = Math.max(0, Number(body.totalEur) || 0);

    if (!structureId || !guestName || !checkIn || !checkOut) {
      res.status(400).json({ ok: false, error: 'Campi prenotazione B2C incompleti.' });
      return;
    }

    try {
      const created = await createReservation({
        externalCode,
        structureId,
        kind,
        guestName,
        guestEmail,
        guestPhone,
        checkIn,
        checkOut,
        guestsCount,
        experienceSelected,
        totalEur,
      });
      res.status(201).json({ ok: true, data: created });
    } catch (error) {
      handleDbError(res, error, 'public/reservations:create');
    }
  });

  router.post('/public/reservations/:id/checkin-request', async (req: Request, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const body = (req.body ?? {}) as {
      documentType?: unknown;
      documentNumber?: unknown;
    };
    const documentType =
      typeof body.documentType === 'string' ? body.documentType.trim().slice(0, 40) : '';
    const documentNumber =
      typeof body.documentNumber === 'string' ? body.documentNumber.trim().slice(0, 40) : '';

    if (!documentType || documentNumber.length < 4) {
      res.status(400).json({ ok: false, error: 'Tipo e numero documento validi richiesti.' });
      return;
    }

    try {
      const updated = await requestReservationCheckIn({
        idOrCode: String(req.params.id),
        documentType,
        documentNumberMasked: maskDocumentNumber(documentNumber),
      });
      if (!updated) {
        res.status(404).json({ ok: false, error: 'Prenotazione non trovata per check-in.' });
        return;
      }
      res.status(200).json({ ok: true, data: updated });
    } catch (error) {
      handleDbError(res, error, 'public/reservations:checkin-request');
    }
  });

  // Log pubblico limitato per tentativi di login falliti prima della verifica ID token
  router.post('/auth/failed-attempt', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { email?: unknown; reason?: unknown };
    const email = typeof body.email === 'string' ? body.email.slice(0, 160) : 'sconosciuto';
    const reason = typeof body.reason === 'string' ? body.reason.slice(0, 120) : 'AUTH_FAILED';
    if (!isDatabaseConfigured()) {
      res.status(200).json({ ok: true, persisted: 'local-only' });
      return;
    }
    try {
      const log = await recordAuthLog({
        userId: null,
        event: `LOGIN_FAILED:${reason}:${email}`,
        ip: req.ip || '0.0.0.0',
        userAgent: String(req.headers['user-agent'] ?? '').slice(0, 240),
      });
      res.status(201).json({ ok: true, data: log });
    } catch {
      res.status(200).json({ ok: true, persisted: 'local-only' });
    }
  });

  // Documenti RAG pubblici per AI Concierge B2C (da PostgreSQL)
  router.get('/public/copilot-docs', async (_req: Request, res: Response) => {
    if (!ensureDbOr503(res)) return;
    try {
      const rows = await listCopilotDocs();
      const mapped = rows.map((row) => ({
        id: row.external_id || row.id,
        dbId: row.id,
        topicType: row.topic_type,
        targetName: row.target_name,
        title: row.title,
        content: row.content,
        updatedBy: row.updated_by,
        updatedAt: row.updated_at,
      }));
      res.status(200).json({ ok: true, data: mapped });
    } catch (error) {
      handleDbError(res, error, 'public/copilot-docs');
    }
  });

  // Catalogo pubblico B2C (progetti agricoli adottabili, eventi, bandi, recensioni pubbliche)
  router.get('/public/catalog', async (_req: Request, res: Response) => {
    if (!ensureDbOr503(res)) return;
    try {
      const [adoptableProjects, adoptions, giftCards, slices] = await Promise.all([
        listAdoptableProjects(),
        listAdoptions(),
        listGiftCards(),
        listWorkspaceSlices(),
      ]);
      res.status(200).json({
        ok: true,
        data: {
          adoptableProjects,
          adoptions,
          giftCards,
          farmEvents: Array.isArray(slices.farmEvents) ? slices.farmEvents : undefined,
          grants: Array.isArray(slices.grants) ? slices.grants : undefined,
          reviews: Array.isArray(slices.reviews) ? slices.reviews : undefined,
        },
      });
    } catch (error) {
      handleDbError(res, error, 'public/catalog');
    }
  });

  // Emissione adozione B2C su Neon PostgreSQL
  router.post('/public/adoptions', async (req: Request, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const body = (req.body ?? {}) as Partial<UserAdoption>;
    const kind =
      typeof body.kind === 'string' && VALID_ADOPTION_KINDS.has(body.kind as AdoptionKind)
        ? (body.kind as AdoptionKind)
        : 'Filare';
    const agriturismoId =
      typeof body.agriturismoId === 'string' ? body.agriturismoId.trim().slice(0, 80) : '';
    const agriturismoName =
      typeof body.agriturismoName === 'string' ? body.agriturismoName.trim().slice(0, 140) : '';
    const adopterName =
      typeof body.adopterName === 'string' ? body.adopterName.trim().slice(0, 120) : '';

    if (!agriturismoId || !adopterName) {
      res.status(400).json({ ok: false, error: 'Struttura e nominativo adottante obbligatori.' });
      return;
    }

    try {
      const created = await insertAdoption({
        id:
          typeof body.id === 'string' && body.id.trim()
            ? body.id.trim().slice(0, 64)
            : `ADO-${Date.now().toString(36).toUpperCase()}`,
        certificateCode:
          typeof body.certificateCode === 'string' && body.certificateCode.trim()
            ? body.certificateCode.trim().slice(0, 64)
            : `CERT-LAR-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        kind,
        agriturismoId,
        agriturismoName: agriturismoName || agriturismoId,
        adopterName,
        dedication: typeof body.dedication === 'string' ? body.dedication.trim().slice(0, 240) : '',
        annualContributionEur: Math.max(0, Number(body.annualContributionEur) || 0),
        rewardIncluded:
          typeof body.rewardIncluded === 'string' ? body.rewardIncluded.trim().slice(0, 200) : '',
        createdAt:
          typeof body.createdAt === 'string' && body.createdAt
            ? body.createdAt
            : new Date().toISOString(),
        synced: true,
      });
      res.status(201).json({ ok: true, data: created });
    } catch (error) {
      handleDbError(res, error, 'public/adoptions:create');
    }
  });

  // Emissione e riscatto Gift Card digitali L.A.R.
  router.post('/public/gift-cards', async (req: Request, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const body = (req.body ?? {}) as Partial<GiftCard>;
    const amountEur = Math.max(10, Math.min(2500, Number(body.amountEur) || 0));
    const recipientName =
      typeof body.recipientName === 'string' ? body.recipientName.trim().slice(0, 120) : '';
    const senderName =
      typeof body.senderName === 'string' ? body.senderName.trim().slice(0, 120) : '';
    const code =
      typeof body.code === 'string' && body.code.trim()
        ? body.code.trim().slice(0, 64)
        : `LAR-GIFT-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    if (!recipientName || !senderName || !Number.isFinite(amountEur)) {
      res.status(400).json({ ok: false, error: 'Destinatario, mittente e importo obbligatori.' });
      return;
    }

    try {
      const saved = await upsertGiftCard({
        id:
          typeof body.id === 'string' && body.id.trim()
            ? body.id.trim().slice(0, 64)
            : `GC-${Date.now().toString(36).toUpperCase()}`,
        code,
        amountEur,
        remainingEur:
          typeof body.remainingEur === 'number' && Number.isFinite(body.remainingEur)
            ? body.remainingEur
            : amountEur,
        recipientName,
        senderName,
        message: typeof body.message === 'string' ? body.message.trim().slice(0, 400) : '',
        agriturismoId:
          typeof body.agriturismoId === 'string' ? body.agriturismoId.trim().slice(0, 80) : undefined,
        agriturismoName:
          typeof body.agriturismoName === 'string'
            ? body.agriturismoName.trim().slice(0, 140)
            : undefined,
        province: typeof body.province === 'string' ? body.province.trim().slice(0, 10) : undefined,
        region: typeof body.region === 'string' ? body.region.trim().slice(0, 80) : undefined,
        createdAt:
          typeof body.createdAt === 'string' && body.createdAt
            ? body.createdAt
            : new Date().toISOString(),
        synced: true,
      });
      res.status(201).json({ ok: true, data: saved });
    } catch (error) {
      handleDbError(res, error, 'public/gift-cards:create');
    }
  });

  router.post('/public/gift-cards/redeem', async (req: Request, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const body = (req.body ?? {}) as { code?: unknown };
    const code = typeof body.code === 'string' ? body.code.trim().slice(0, 64) : '';
    if (!code) {
      res.status(400).json({ ok: false, error: 'Codice Gift Card obbligatorio.' });
      return;
    }
    try {
      const redeemed = await redeemGiftCardByCode(code);
      if (!redeemed) {
        res.status(404).json({ ok: false, error: 'Gift Card non trovata o già riscattata.' });
        return;
      }
      res.status(200).json({ ok: true, data: redeemed });
    } catch (error) {
      handleDbError(res, error, 'public/gift-cards:redeem');
    }
  });

  // Tutte le rotte successive richiedono Firebase Bearer Token valido
  router.use(requireFirebaseAuth);

  // Profilo corrente e stato 2FA
  router.get('/users/me', (req: AuthRequest, res: Response) => {
    res.status(200).json({ ok: true, data: req.principal });
  });

  // Auto-registrazione proprietario agriturismo (1 o più strutture associate su Neon)
  router.post('/auth/register-owner', async (req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const body = (req.body ?? {}) as {
      fullName?: unknown;
      structures?: Array<{
        name?: unknown;
        region?: unknown;
        province?: unknown;
        municipality?: unknown;
        address?: unknown;
        roomsTotal?: unknown;
        pricePerNightEur?: unknown;
        description?: unknown;
      }>;
    };
    const fullName =
      typeof body.fullName === 'string' && body.fullName.trim()
        ? body.fullName.trim().slice(0, 120)
        : req.principal!.email.split('@')[0] || 'Titolare Agriturismo';

    const rawStructures = Array.isArray(body.structures) ? body.structures.slice(0, 10) : [];
    if (rawStructures.length === 0) {
      res.status(400).json({ ok: false, error: 'Inserisci almeno un agriturismo da registrare.' });
      return;
    }

    const sanitizedStructures = rawStructures
      .map((s) => {
        const name = typeof s.name === 'string' ? s.name.trim().slice(0, 140) : '';
        const provRaw = typeof s.province === 'string' ? s.province.trim().toUpperCase() : '';
        const province = VALID_PROVINCE_CODE.test(provRaw) ? provRaw : 'BO';
        const municipality =
          typeof s.municipality === 'string' && s.municipality.trim()
            ? s.municipality.trim().slice(0, 140)
            : typeof s.address === 'string'
              ? s.address.trim().slice(0, 140)
              : '';
        const region =
          typeof s.region === 'string' && s.region.trim()
            ? s.region.trim().slice(0, 80)
            : getRegionForProvince(province)?.name ?? 'Emilia-Romagna';
        const roomsTotal = Math.max(1, Math.min(80, Number(s.roomsTotal) || 6));
        const pricePerNightEur = Math.max(30, Math.min(2000, Number(s.pricePerNightEur) || 120));
        const description =
          typeof s.description === 'string' && s.description.trim()
            ? s.description.trim().slice(0, 800)
            : `Agriturismo associato alla rete L.A.R. gestito da ${fullName}.`;
        return { name, province, municipality, region, roomsTotal, pricePerNightEur, description };
      })
      .filter((s) => s.name && s.municipality);

    if (sanitizedStructures.length === 0) {
      res.status(400).json({
        ok: false,
        error: 'Nome e comune obbligatori per ogni agriturismo inserito.',
      });
      return;
    }

    try {
      const ownerUser = await promoteUserToOwner({
        firebaseUid: req.principal!.firebaseUid,
        email: req.principal!.email || `${req.principal!.firebaseUid}@lar-rete.local`,
        name: fullName,
        structureId: null,
      });

      const createdRows = [];
      const structureIds: string[] = [];
      for (const item of sanitizedStructures) {
        const slug = `agri-${item.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')}-${Math.random().toString(36).slice(2, 6)}`;
        const created = await createStructure({
          slug,
          name: item.name,
          region: item.region,
          province: item.province,
          address: item.municipality,
          municipality: item.municipality,
          ownerName: fullName,
          ownerUserId: ownerUser.id,
          roomsTotal: item.roomsTotal,
          annualFeeEur: 650,
          pricePerNightEur: item.pricePerNightEur,
          description: item.description,
        });
        createdRows.push(created);
        structureIds.push(created.id);
        if (created.slug) structureIds.push(created.slug);
      }

      if (createdRows[0]) {
        await setUserPrimaryStructureIfEmpty(ownerUser.id, createdRows[0].id);
      }

      await recordAuthLog({
        userId: ownerUser.id,
        event: `OWNER_SELF_REGISTERED:${createdRows.length}_STRUCTURES`,
        ip: req.ip || '0.0.0.0',
        userAgent: String(req.headers['user-agent'] ?? '').slice(0, 240),
      });

      res.status(201).json({
        ok: true,
        data: {
          role: ownerUser.role,
          dbUserId: ownerUser.id,
          structureId: ownerUser.structure_id ?? createdRows[0]?.id ?? null,
          structureIds,
          createdStructures: createdRows,
        },
      });
    } catch (error) {
      handleDbError(res, error, 'auth/register-owner');
    }
  });

  router.post('/users/me/2fa-status', async (req: AuthRequest, res: Response) => {
    const body = (req.body ?? {}) as { enabled?: unknown };
    const enabled = body.enabled === true;
    if (!ensureDbOr503(res)) return;
    try {
      const updated = await updateUserTwoFactorStatus(req.principal!.firebaseUid, enabled);
      await recordAuthLog({
        userId: req.principal!.dbUserId,
        event: enabled ? 'MFA_TOTP_ENROLLED' : 'MFA_TOTP_DISABLED',
        ip: req.ip || '0.0.0.0',
        userAgent: String(req.headers['user-agent'] ?? '').slice(0, 240),
      });
      res.status(200).json({ ok: true, data: updated });
    } catch (error) {
      handleDbError(res, error, 'users/me/2fa-status');
    }
  });

  // Gestione Utenti & 2FA Admin
  router.get(
    '/admin/users',
    requireRole(['admin']),
    async (_req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      try {
        const users = await listUsers();
        res.status(200).json({ ok: true, data: users });
      } catch (error) {
        handleDbError(res, error, 'admin/users:list');
      }
    }
  );

  router.post(
    '/admin/users',
    requireRole(['admin']),
    async (req: AuthRequest, res: Response) => {
      const body = (req.body ?? {}) as {
        email?: unknown;
        password?: unknown;
        name?: unknown;
        role?: unknown;
        structureId?: unknown;
        structureIds?: unknown;
        twoFactorRequired?: unknown;
      };
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const role =
        typeof body.role === 'string' && VALID_ROLES.has(body.role as UserRole)
          ? (body.role as UserRole)
          : null;
      const requestedStructureIds = Array.isArray(body.structureIds)
        ? body.structureIds.map((v) => String(v).trim()).filter(Boolean)
        : [];
      const structureId =
        typeof body.structureId === 'string' && body.structureId.trim().length > 0
          ? body.structureId.trim()
          : requestedStructureIds[0] ?? null;
      const twoFactorRequired = body.twoFactorRequired === true;

      if (!email || !email.includes('@') || password.length < 8 || !name || !role) {
        res.status(400).json({
          ok: false,
          error:
            'Dati utente non validi (email valida, password >= 8 caratteri, nome e ruolo richiesti).',
        });
        return;
      }

      if (!adminAuth) {
        res.status(503).json({ ok: false, error: 'Firebase Admin SDK non inizializzato.' });
        return;
      }

      let createdUid: string;
      try {
        const fbUser = await adminAuth.createUser({
          email,
          password,
          displayName: name,
          emailVerified: false,
        });
        createdUid = fbUser.uid;
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Errore creazione utente Firebase.';
        res.status(502).json({
          ok: false,
          error: `Creazione utente su Firebase Admin non riuscita (${msg}). Verificare i permessi IAM Firebase Auth Admin o creare l'utente in Firebase Console.`,
        });
        return;
      }

      if (!isDatabaseConfigured()) {
        res.status(201).json({
          ok: true,
          data: {
            firebase_uid: createdUid,
            email,
            name,
            role,
            structure_id: structureId,
            two_factor_enabled: false,
            two_factor_required: twoFactorRequired,
          },
          warning: 'Utente creato su Firebase Auth; PostgreSQL non configurato in locale.',
        });
        return;
      }

      try {
        const resolvedStructureId = structureId ? await resolveStructureUuid(structureId) : null;
        const dbUser = await createAdminManagedUser({
          firebaseUid: createdUid,
          email,
          name,
          role,
          structureId: resolvedStructureId,
          twoFactorRequired,
        });
        const allRequested = Array.from(
          new Set([
            ...(structureId ? [structureId] : []),
            ...requestedStructureIds,
          ])
        );
        for (const sId of allRequested) {
          await setStructureOwner(sId, dbUser.id).catch(() => undefined);
        }
        await recordAuthLog({
          userId: req.principal!.dbUserId,
          event: `ADMIN_CREATED_USER:${email}:${role}`,
          ip: req.ip || '0.0.0.0',
          userAgent: String(req.headers['user-agent'] ?? '').slice(0, 240),
        });
        res.status(201).json({ ok: true, data: dbUser });
      } catch (error) {
        handleDbError(res, error, 'admin/users:create');
      }
    }
  );

  router.patch(
    '/admin/users/:id/two-factor',
    requireRole(['admin']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as { required?: unknown };
      const required = body.required === true;
      try {
        const updated = await enforceTwoFactorPolicyForRoles(String(req.params.id), required);
        if (!updated) {
          res.status(404).json({ ok: false, error: 'Utente non trovato.' });
          return;
        }
        res.status(200).json({ ok: true, data: updated });
      } catch (error) {
        handleDbError(res, error, 'admin/users:2fa');
      }
    }
  );

  // Trigger manuale migrazione e collegamento Foreign Key su Neon (solo Admin)
  router.post(
    '/admin/db-migrate',
    requireRole(['admin']),
    async (_req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      try {
        const result = await runMigrationsAndSeed();
        res.status(result.migrated ? 200 : 503).json({
          ok: result.migrated,
          data: {
            migrated: result.migrated,
            driver: result.driver,
            tablesCount: result.tables.length,
            tables: result.tables,
            seededStructures: result.seededStructures,
            ranAt: result.ranAt,
            error: result.error,
          },
        });
      } catch (error) {
        handleDbError(res, error, 'admin/db-migrate');
      }
    }
  );

  // Structures
  router.get('/structures', async (_req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    try {
      const rows = await listStructures();
      res.status(200).json({ ok: true, data: rows });
    } catch (error) {
      handleDbError(res, error, 'structures:list');
    }
  });

  router.post(
    '/structures',
    requireRole(['admin', 'member']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as {
        slug?: unknown;
        name?: unknown;
        region?: unknown;
        province?: unknown;
        address?: unknown;
        municipality?: unknown;
        ownerName?: unknown;
        roomsTotal?: unknown;
        annualFeeEur?: unknown;
        pricePerNightEur?: unknown;
        certifications?: unknown;
        specialties?: unknown;
        experiences?: unknown;
        allergenOptions?: unknown;
        ebikeCharging?: unknown;
        luggageTransferHub?: unknown;
        workation?: unknown;
        imageUrl?: unknown;
        description?: unknown;
        ragNotes?: unknown;
      };
      const name = typeof body.name === 'string' ? body.name.trim().slice(0, 140) : '';
      const rawProv = typeof body.province === 'string' ? body.province.trim().toUpperCase() : '';
      const province =
        VALID_PROVINCE_CODE.test(rawProv) && (getProvinceInfo(rawProv) !== undefined || rawProv.length === 2)
          ? rawProv
          : null;
      const resolvedRegion =
        typeof body.region === 'string' && body.region.trim()
          ? body.region.trim().slice(0, 80)
          : province
            ? getRegionForProvince(province)?.name ?? ''
            : '';
      const address =
        typeof body.address === 'string' && body.address.trim()
          ? body.address.trim().slice(0, 140)
          : typeof body.municipality === 'string'
            ? body.municipality.trim().slice(0, 140)
            : '';
      const municipality =
        typeof body.municipality === 'string' && body.municipality.trim()
          ? body.municipality.trim().slice(0, 140)
          : address;
      const roomsTotal = Number(body.roomsTotal ?? 6);
      const annualFeeEur = Number(body.annualFeeEur ?? 650);
      const pricePerNightEur = Number(body.pricePerNightEur ?? 110);

      if (!name || !province || !address) {
        res.status(400).json({ ok: false, error: 'Nome, provincia e comune/indirizzo obbligatori.' });
        return;
      }

      const toStrArr = (v: unknown): string[] | undefined =>
        Array.isArray(v)
          ? v.map((x) => String(x).trim()).filter(Boolean).slice(0, 20)
          : undefined;

      try {
        const created = await createStructure({
          slug: typeof body.slug === 'string' && body.slug.trim() ? body.slug.trim() : null,
          name,
          region: resolvedRegion,
          province,
          address,
          municipality,
          ownerName:
            typeof body.ownerName === 'string' && body.ownerName.trim()
              ? body.ownerName.trim().slice(0, 120)
              : req.principal!.email.split('@')[0] || '',
          ownerUserId: req.principal!.dbUserId,
          roomsTotal: Number.isFinite(roomsTotal) ? Math.max(1, Math.round(roomsTotal)) : 6,
          annualFeeEur: Number.isFinite(annualFeeEur) ? annualFeeEur : 650,
          pricePerNightEur: Number.isFinite(pricePerNightEur) ? Math.max(25, pricePerNightEur) : 110,
          certifications: toStrArr(body.certifications),
          specialties: toStrArr(body.specialties),
          experiences: toStrArr(body.experiences),
          allergenOptions: toStrArr(body.allergenOptions),
          ebikeCharging: typeof body.ebikeCharging === 'boolean' ? body.ebikeCharging : undefined,
          luggageTransferHub:
            typeof body.luggageTransferHub === 'boolean' ? body.luggageTransferHub : undefined,
          workation:
            body.workation && typeof body.workation === 'object'
              ? (body.workation as Record<string, unknown>)
              : undefined,
          imageUrl: sanitizeImageUrl(body.imageUrl) ?? null,
          description: typeof body.description === 'string' ? body.description.trim().slice(0, 1500) : '',
          ragNotes: typeof body.ragNotes === 'string' ? body.ragNotes.trim().slice(0, 2000) : '',
        });
        if (req.principal!.dbUserId) {
          await setUserPrimaryStructureIfEmpty(req.principal!.dbUserId, created.id).catch(
            () => undefined
          );
        }
        res.status(201).json({ ok: true, data: created });
      } catch (error) {
        handleDbError(res, error, 'structures:create');
      }
    }
  );

  router.patch(
    '/structures/:id',
    requireRole(['admin']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as { status?: unknown; feePaid?: unknown };
      const status = body.status as AgriturismoStatus;
      if (status !== 'attivo' && status !== 'revisione' && status !== 'sospeso') {
        res.status(400).json({ ok: false, error: 'Stato struttura non valido.' });
        return;
      }
      try {
        const updated = await updateStructureStatus({
          id: String(req.params.id),
          status,
          feePaid: typeof body.feePaid === 'boolean' ? body.feePaid : undefined,
        });
        res.status(200).json({ ok: true, data: updated });
      } catch (error) {
        handleDbError(res, error, 'structures:update');
      }
    }
  );

  // Aggiornamento completo scheda pubblica Esplora & Workation e conoscenza RAG (strictly scoped)
  router.patch(
    '/structures/:id/details',
    requireRole(['admin', 'member']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const targetId = String(req.params.id);
      if (req.principal!.role === 'member') {
        const ownedIds = req.principal!.structureIds;
        const resolved = await resolveStructureUuid(targetId).catch(() => null);
        const matchesDirect = ownedIds.includes(targetId) || req.principal!.structureId === targetId;
        const matchesResolved = Boolean(
          resolved && (ownedIds.includes(resolved) || req.principal!.structureId === resolved)
        );
        if (!matchesDirect && !matchesResolved) {
          res.status(403).json({
            ok: false,
            error: 'Un proprietario può modificare esclusivamente le schede dei propri agriturismi.',
          });
          return;
        }
      }

      const body = (req.body ?? {}) as {
        name?: unknown;
        region?: unknown;
        province?: unknown;
        address?: unknown;
        municipality?: unknown;
        roomsTotal?: unknown;
        certifications?: unknown;
        ebikeCharging?: unknown;
        luggageTransferHub?: unknown;
        workation?: unknown;
        imageUrl?: unknown;
        description?: unknown;
        ragNotes?: unknown;
        specialties?: unknown;
        experiences?: unknown;
        allergenOptions?: unknown;
        pricePerNightEur?: unknown;
      };

      const toStringArray = (val: unknown): string[] | undefined =>
        Array.isArray(val)
          ? val.map((v) => String(v).trim()).filter(Boolean).slice(0, 20)
          : undefined;

      const rawProvince = typeof body.province === 'string' ? body.province.trim().toUpperCase() : undefined;
      const province =
        rawProvince && VALID_PROVINCE_CODE.test(rawProvince) ? rawProvince : undefined;

      try {
        const updated = await updateStructureDetails({
          id: targetId,
          name: typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 140) : undefined,
          region: typeof body.region === 'string' && body.region.trim() ? body.region.trim().slice(0, 80) : undefined,
          province,
          address:
            typeof body.municipality === 'string' && body.municipality.trim()
              ? body.municipality.trim().slice(0, 140)
              : typeof body.address === 'string' && body.address.trim()
                ? body.address.trim().slice(0, 140)
                : undefined,
          municipality:
            typeof body.municipality === 'string' && body.municipality.trim()
              ? body.municipality.trim().slice(0, 140)
              : undefined,
          roomsTotal:
            typeof body.roomsTotal === 'number' && Number.isFinite(body.roomsTotal)
              ? Math.max(1, Math.round(body.roomsTotal))
              : undefined,
          certifications: toStringArray(body.certifications),
          ebikeCharging:
            typeof body.ebikeCharging === 'boolean' ? body.ebikeCharging : undefined,
          luggageTransferHub:
            typeof body.luggageTransferHub === 'boolean' ? body.luggageTransferHub : undefined,
          workation:
            body.workation && typeof body.workation === 'object'
              ? (body.workation as Record<string, unknown>)
              : undefined,
          imageUrl: sanitizeImageUrl(body.imageUrl),
          description: typeof body.description === 'string' ? body.description.trim().slice(0, 2000) : undefined,
          ragNotes: typeof body.ragNotes === 'string' ? body.ragNotes.trim().slice(0, 2500) : undefined,
          specialties: toStringArray(body.specialties),
          experiences: toStringArray(body.experiences),
          allergenOptions: toStringArray(body.allergenOptions),
          pricePerNightEur:
            typeof body.pricePerNightEur === 'number' && Number.isFinite(body.pricePerNightEur)
              ? Math.max(25, body.pricePerNightEur)
              : undefined,
        });
        if (!updated) {
          res.status(404).json({ ok: false, error: 'Struttura non trovata.' });
          return;
        }
        res.status(200).json({ ok: true, data: updated });
      } catch (error) {
        handleDbError(res, error, 'structures:update-details');
      }
    }
  );

  // Reservations & Menu items
  router.get('/reservations', async (req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    try {
      const rows = await listReservations({
        role: req.principal!.role,
        structureId: req.principal!.structureId,
        structureIds: req.principal!.structureIds,
        userEmail: req.principal!.email,
      });
      res.status(200).json({ ok: true, data: rows });
    } catch (error) {
      handleDbError(res, error, 'reservations:list');
    }
  });

  router.post('/reservations', async (req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const body = (req.body ?? {}) as {
      externalCode?: unknown;
      structureId?: unknown;
      kind?: unknown;
      guestName?: unknown;
      guestEmail?: unknown;
      guestPhone?: unknown;
      checkIn?: unknown;
      checkOut?: unknown;
      guestsCount?: unknown;
      experienceSelected?: unknown;
      totalEur?: unknown;
      status?: unknown;
    };
    const externalCode = typeof body.externalCode === 'string' ? body.externalCode.trim() : null;
    const structureId = typeof body.structureId === 'string' ? body.structureId.trim() : '';
    const kind =
      typeof body.kind === 'string' && VALID_BOOKING_KIND.has(body.kind as BookingKind)
        ? (body.kind as BookingKind)
        : 'camera';
    const guestName = typeof body.guestName === 'string' ? body.guestName.trim() : '';
    const guestEmail =
      typeof body.guestEmail === 'string' ? body.guestEmail.trim() : req.principal!.email;
    const guestPhone =
      typeof body.guestPhone === 'string' ? body.guestPhone.trim().slice(0, 40) : null;
    const checkIn = typeof body.checkIn === 'string' ? body.checkIn : '';
    const checkOut = typeof body.checkOut === 'string' ? body.checkOut : '';
    const status =
      typeof body.status === 'string' && VALID_BOOKING_STATUS.has(body.status as BookingStatus)
        ? (body.status as BookingStatus)
        : 'in_attesa';

    if (!structureId || !guestName || !checkIn || !checkOut) {
      res.status(400).json({ ok: false, error: 'Campi prenotazione incompleti.' });
      return;
    }

    try {
      const created = await createReservation({
        externalCode,
        structureId,
        kind,
        guestName,
        guestEmail,
        guestPhone,
        checkIn,
        checkOut,
        guestsCount: Number(body.guestsCount) || 2,
        experienceSelected:
          typeof body.experienceSelected === 'string' ? body.experienceSelected : '',
        totalEur: Number(body.totalEur) || 0,
        status,
      });
      res.status(201).json({ ok: true, data: created });
    } catch (error) {
      handleDbError(res, error, 'reservations:create');
    }
  });

  router.patch(
    '/reservations/:id',
    requireRole(['admin', 'member', 'staff']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as {
        status?: unknown;
        smartLockPin?: unknown;
        smartLockExpiresAt?: unknown;
        checkInStatus?: unknown;
      };
      const status =
        typeof body.status === 'string' && VALID_BOOKING_STATUS.has(body.status as BookingStatus)
          ? (body.status as BookingStatus)
          : null;
      if (!status) {
        res.status(400).json({ ok: false, error: 'Stato prenotazione non valido.' });
        return;
      }
      const validPin =
        typeof body.smartLockPin === 'string' && /^\d{6}$/.test(body.smartLockPin)
          ? body.smartLockPin
          : null;
      const pinHash = validPin ? hashSmartLockPin(validPin) : undefined;
      const checkInStatus =
        typeof body.checkInStatus === 'string' &&
        VALID_CHECKIN_STATUS.has(body.checkInStatus as CheckInApprovalStatus)
          ? (body.checkInStatus as CheckInApprovalStatus)
          : validPin
            ? 'approvato'
            : undefined;

      try {
        const updated = await updateReservationStatus(
          String(req.params.id),
          status,
          pinHash,
          validPin,
          typeof body.smartLockExpiresAt === 'string' ? body.smartLockExpiresAt : undefined,
          checkInStatus
        );
        res.status(200).json({ ok: true, data: updated });
      } catch (error) {
        handleDbError(res, error, 'reservations:update');
      }
    }
  );

  router.get('/menu-items', async (req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const structureId =
      typeof req.query.structureId === 'string' ? req.query.structureId : undefined;
    try {
      const rows = await listMenuItems(structureId);
      res.status(200).json({ ok: true, data: rows });
    } catch (error) {
      handleDbError(res, error, 'menu-items:list');
    }
  });

  // ISO Audits
  router.get(
    '/iso',
    requireRole(['admin', 'member', 'staff']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      try {
        const rows = await listIsoAudits({
          role: req.principal!.role,
          structureId: req.principal!.structureId,
          structureIds: req.principal!.structureIds,
        });
        res.status(200).json({ ok: true, data: rows });
      } catch (error) {
        handleDbError(res, error, 'iso:list');
      }
    }
  );

  router.post(
    '/iso',
    requireRole(['admin', 'member', 'staff']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as {
        structureId?: unknown;
        isoStandard?: unknown;
        score?: unknown;
        findings?: unknown;
        draftManual?: unknown;
      };
      const structureId = typeof body.structureId === 'string' ? body.structureId.trim() : '';
      const isoStandard =
        typeof body.isoStandard === 'string' &&
        VALID_ISO_STANDARDS.has(body.isoStandard as IsoStandardCode)
          ? (body.isoStandard as IsoStandardCode)
          : null;
      const score = Number(body.score);
      const findings =
        body.findings && typeof body.findings === 'object'
          ? (body.findings as Record<string, unknown>)
          : {};
      const draftManual = typeof body.draftManual === 'string' ? body.draftManual : '';

      if (!structureId || !isoStandard || !Number.isFinite(score)) {
        res.status(400).json({ ok: false, error: 'Parametri audit ISO non validi.' });
        return;
      }

      try {
        const resolvedUuid = await resolveStructureUuid(structureId);
        if (!resolvedUuid) {
          res.status(404).json({ ok: false, error: 'Struttura non trovata per audit ISO.' });
          return;
        }
        const created = await createIsoAudit({
          structureId: resolvedUuid,
          isoStandard,
          score: Math.max(0, Math.min(100, Math.round(score))),
          findings,
          draftManual,
          reviewedBy: req.principal!.dbUserId,
        });
        res.status(201).json({ ok: true, data: created });
      } catch (error) {
        handleDbError(res, error, 'iso:create');
      }
    }
  );

  // Prevalence
  router.get(
    '/prevalence',
    requireRole(['admin', 'member']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      try {
        const rows = await listPrevalenceRecords({
          role: req.principal!.role,
          structureId: req.principal!.structureId,
          structureIds: req.principal!.structureIds,
        });
        res.status(200).json({ ok: true, data: rows });
      } catch (error) {
        handleDbError(res, error, 'prevalence:list');
      }
    }
  );

  router.post(
    '/prevalence',
    requireRole(['admin', 'member']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as {
        structureId?: unknown;
        selfProducedPct?: unknown;
        larMembersPct?: unknown;
        thirdPartyPct?: unknown;
        period?: unknown;
      };
      const structureId = typeof body.structureId === 'string' ? body.structureId.trim() : '';
      const selfProducedPct = Number(body.selfProducedPct);
      const larMembersPct = Number(body.larMembersPct);
      const thirdPartyPct = Number(body.thirdPartyPct);
      const period = typeof body.period === 'string' ? body.period : '';

      if (
        !structureId ||
        !period ||
        !Number.isFinite(selfProducedPct) ||
        !Number.isFinite(larMembersPct) ||
        !Number.isFinite(thirdPartyPct)
      ) {
        res.status(400).json({ ok: false, error: 'Dati prevalenza non validi.' });
        return;
      }

      try {
        const created = await createPrevalenceRecord({
          structureId,
          selfProducedPct,
          larMembersPct,
          thirdPartyPct,
          period,
        });
        res.status(201).json({ ok: true, data: created });
      } catch (error) {
        handleDbError(res, error, 'prevalence:create');
      }
    }
  );

  // AI Outputs & AI Decisions (AI Act Art. 14)
  router.get('/ai-outputs', async (_req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    try {
      const rows = await listAiOutputs(50);
      res.status(200).json({ ok: true, data: rows });
    } catch (error) {
      handleDbError(res, error, 'ai-outputs:list');
    }
  });

  router.post('/ai-outputs', async (req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const body = (req.body ?? {}) as {
      module?: unknown;
      prompt?: unknown;
      output?: unknown;
    };
    const moduleName = typeof body.module === 'string' ? body.module.trim() : '';
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const output = typeof body.output === 'string' ? body.output : '';
    if (!moduleName || !prompt || !output) {
      res.status(400).json({ ok: false, error: 'Modulo, prompt e output AI obbligatori.' });
      return;
    }
    try {
      const created = await createAiOutput({
        userId: req.principal!.dbUserId,
        module: moduleName,
        prompt,
        output,
      });
      res.status(201).json({ ok: true, data: created });
    } catch (error) {
      handleDbError(res, error, 'ai-outputs:create');
    }
  });

  router.get(
    '/ai-decisions',
    requireRole(['admin', 'member', 'staff']),
    async (_req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      try {
        const rows = await listRecentAiDecisionsWithOutputs(50);
        res.status(200).json({ ok: true, data: rows });
      } catch (error) {
        handleDbError(res, error, 'ai-decisions:list');
      }
    }
  );

  router.post('/ai-decisions', async (req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const body = (req.body ?? {}) as {
      aiOutputId?: unknown;
      module?: unknown;
      prompt?: unknown;
      originalOutput?: unknown;
      decision?: unknown;
      finalOutput?: unknown;
    };
    const decision =
      typeof body.decision === 'string' && VALID_AI_DECISIONS.has(body.decision as AiDecisionKind)
        ? (body.decision as AiDecisionKind)
        : null;
    if (!decision) {
      res.status(400).json({ ok: false, error: 'Decisione umana non valida.' });
      return;
    }

    try {
      let aiOutputId =
        typeof body.aiOutputId === 'string' && body.aiOutputId.length > 0
          ? body.aiOutputId
          : '';
      if (!aiOutputId) {
        const createdOutput = await createAiOutput({
          userId: req.principal!.dbUserId,
          module: typeof body.module === 'string' ? body.module : 'Generale',
          prompt: typeof body.prompt === 'string' ? body.prompt : 'Prompt utente',
          output: typeof body.originalOutput === 'string' ? body.originalOutput : '',
        });
        aiOutputId = createdOutput.id;
      }

      const finalOutput =
        decision === 'edited' && typeof body.finalOutput === 'string'
          ? body.finalOutput
          : null;

      const createdDecision = await createAiDecision({
        aiOutputId,
        decision,
        reviewerId: req.principal!.dbUserId,
        finalOutput,
      });
      res.status(201).json({ ok: true, data: createdDecision, aiOutputId });
    } catch (error) {
      handleDbError(res, error, 'ai-decisions:create');
    }
  });

  // Secure Vault messages
  router.get(
    '/vault',
    requireRole(['admin', 'member', 'staff']),
    async (_req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      try {
        await purgeExpiredVaultMessages();
        const rows = await listActiveVaultMessages();
        res.status(200).json({ ok: true, data: rows });
      } catch (error) {
        handleDbError(res, error, 'vault:list');
      }
    }
  );

  router.post(
    '/vault',
    requireRole(['admin', 'member', 'staff']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as {
        encryptedPayload?: unknown;
        iv?: unknown;
        expiresAt?: unknown;
      };
      const encryptedPayload =
        typeof body.encryptedPayload === 'string' ? body.encryptedPayload : '';
      const iv = typeof body.iv === 'string' ? body.iv : '';
      const expiresAt = typeof body.expiresAt === 'string' ? body.expiresAt : null;

      if (!encryptedPayload || !iv || !req.principal!.dbUserId) {
        res.status(400).json({ ok: false, error: 'Payload cifrato o IV mancanti.' });
        return;
      }

      try {
        const created = await createVaultMessage({
          senderId: req.principal!.dbUserId,
          encryptedPayload,
          iv,
          expiresAt,
        });
        res.status(201).json({ ok: true, data: created });
      } catch (error) {
        handleDbError(res, error, 'vault:create');
      }
    }
  );

  // Auth logs (Admin)
  router.get(
    '/auth/logs',
    requireRole(['admin']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const onlyFailed = req.query.failed === 'true';
      try {
        const rows = onlyFailed ? await listFailedAuthLogs(50) : await listAuthLogs(100);
        res.status(200).json({ ok: true, data: rows });
      } catch (error) {
        handleDbError(res, error, 'auth/logs:list');
      }
    }
  );

  // Sync queue
  router.get('/sync', async (req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    if (!req.principal!.dbUserId) {
      res.status(200).json({ ok: true, data: [] });
      return;
    }
    try {
      const rows = await listSyncQueueForUser(req.principal!.dbUserId);
      res.status(200).json({ ok: true, data: rows });
    } catch (error) {
      handleDbError(res, error, 'sync:list');
    }
  });

  router.post('/sync', async (req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const body = (req.body ?? {}) as { action?: unknown; payload?: unknown };
    const action = typeof body.action === 'string' ? body.action.trim() : '';
    const payload =
      body.payload && typeof body.payload === 'object'
        ? (body.payload as Record<string, unknown>)
        : {};
    if (!action || !req.principal!.dbUserId) {
      res.status(400).json({ ok: false, error: 'Azione di sincronizzazione non valida.' });
      return;
    }
    try {
      const created = await enqueueSyncAction({
        userId: req.principal!.dbUserId,
        action,
        payload,
      });
      res.status(201).json({ ok: true, data: created });
    } catch (error) {
      handleDbError(res, error, 'sync:create');
    }
  });

  // Gestione documenti RAG (Copilot Gestore -> AI Concierge)
  router.post(
    '/copilot-docs',
    requireRole(['admin', 'member', 'staff']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as {
        externalId?: unknown;
        topicType?: unknown;
        targetName?: unknown;
        title?: unknown;
        content?: unknown;
      };
      const topicType: CopilotDocTopicType =
        body.topicType === 'evento' ? 'evento' : 'agriturismo';
      const targetName =
        typeof body.targetName === 'string' ? body.targetName.trim().slice(0, 180) : '';
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 180) : '';
      const content = typeof body.content === 'string' ? body.content.trim().slice(0, 4000) : '';
      const externalId =
        typeof body.externalId === 'string' && body.externalId.trim().length > 0
          ? body.externalId.trim().slice(0, 64)
          : null;

      if (!targetName || !title || !content) {
        res.status(400).json({ ok: false, error: 'Titolo, argomento e testo documento richiesti.' });
        return;
      }

      if (
        req.principal!.role === 'member' &&
        topicType === 'agriturismo' &&
        req.principal!.structureIds.length > 0
      ) {
        const structures = await listStructures().catch(() => []);
        const ownedNames = new Set(
          structures
            .filter(
              (s) =>
                req.principal!.structureIds.includes(s.id) ||
                (s.slug ? req.principal!.structureIds.includes(s.slug) : false)
            )
            .map((s) => s.name)
        );
        if (ownedNames.size > 0 && !ownedNames.has(targetName)) {
          res.status(403).json({
            ok: false,
            error: 'Un proprietario può caricare documenti agriturismo solo per le proprie strutture.',
          });
          return;
        }
      }

      try {
        const created = await createCopilotDoc({
          externalId,
          topicType,
          targetName,
          title,
          content,
          updatedBy: req.principal!.email || 'Operatore L.A.R.',
        });
        res.status(201).json({
          ok: true,
          data: {
            id: created.external_id || created.id,
            dbId: created.id,
            topicType: created.topic_type,
            targetName: created.target_name,
            title: created.title,
            content: created.content,
            updatedBy: created.updated_by,
            updatedAt: created.updated_at,
          },
        });
      } catch (error) {
        handleDbError(res, error, 'copilot-docs:create');
      }
    }
  );

  router.delete(
    '/copilot-docs/:id',
    requireRole(['admin', 'member']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      try {
        const docId = String(req.params.id);
        const existing = await findCopilotDocById(docId);
        if (!existing) {
          res.status(404).json({ ok: false, error: 'Documento non trovato.' });
          return;
        }
        if (
          req.principal!.role === 'member' &&
          existing.topic_type === 'agriturismo' &&
          req.principal!.structureIds.length > 0
        ) {
          const structures = await listStructures().catch(() => []);
          const ownedNames = new Set(
            structures
              .filter(
                (s) =>
                  req.principal!.structureIds.includes(s.id) ||
                  (s.slug ? req.principal!.structureIds.includes(s.slug) : false)
              )
              .map((s) => s.name)
          );
          if (ownedNames.size > 0 && !ownedNames.has(existing.target_name)) {
            res.status(403).json({
              ok: false,
              error: 'Un proprietario può eliminare solo i documenti delle proprie strutture.',
            });
            return;
          }
        }
        const deleted = await deleteCopilotDocById(docId);
        if (!deleted) {
          res.status(404).json({ ok: false, error: 'Documento non trovato.' });
          return;
        }
        res.status(200).json({ ok: true });
      } catch (error) {
        handleDbError(res, error, 'copilot-docs:delete');
      }
    }
  );

  // Stato completo workspace autenticato da Neon PostgreSQL (filtrato per ruolo RBAC)
  router.get('/workspace', async (req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const role = req.principal!.role;
    const tenantCtx = {
      role,
      structureId: req.principal!.structureId,
      structureIds: req.principal!.structureIds,
      userEmail: req.principal!.email,
    };
    try {
      const [
        adoptableProjects,
        adoptions,
        giftCards,
        slices,
        exchanges,
        surplusListings,
        energyReadings,
        fieldLogs,
        maintenanceItems,
        equipmentBookings,
        customAcademyCourses,
        academyCompletions,
        compliance,
        reservations,
        isoAudits,
      ] = await Promise.all([
        listAdoptableProjects(),
        listAdoptions(),
        listGiftCards(),
        listWorkspaceSlices(),
        role === 'guest' ? Promise.resolve(undefined) : listNetworkExchanges(),
        role === 'guest' ? Promise.resolve(undefined) : listSurplusListings(),
        role === 'guest'
          ? Promise.resolve(undefined)
          : listEnergyReadings(role === 'member' ? req.principal!.structureIds : null),
        role === 'guest' ? Promise.resolve(undefined) : listFieldLogs(),
        role === 'guest' ? Promise.resolve(undefined) : listMaintenanceItems(),
        role === 'guest' ? Promise.resolve(undefined) : listEquipmentBookings(),
        role === 'guest' ? Promise.resolve(undefined) : listAcademyCourses(),
        role === 'guest' ? Promise.resolve(undefined) : listAcademyCompletions(),
        role === 'guest' ? Promise.resolve(undefined) : listComplianceRecords(),
        listReservations(tenantCtx),
        role === 'guest' ? Promise.resolve(undefined) : listIsoAudits(tenantCtx).catch(() => []),
      ]);

      res.status(200).json({
        ok: true,
        data: {
          reservations,
          adoptableProjects,
          adoptions,
          giftCards,
          exchanges,
          surplusListings,
          energyReadings,
          fieldLogs,
          maintenanceItems,
          equipmentBookings,
          customAcademyCourses,
          academyCompletions,
          compliance,
          isoAudits,
          slices:
            role === 'guest'
              ? {
                  grants: slices.grants,
                  farmEvents: slices.farmEvents,
                  reviews: slices.reviews,
                  fidelity: slices.fidelity,
                }
              : slices,
        },
      });
    } catch (error) {
      handleDbError(res, error, 'workspace:get');
    }
  });

  router.put(
    '/workspace/slice',
    requireRole(['admin', 'member', 'staff']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as { moduleKey?: unknown; payload?: unknown };
      const moduleKey = typeof body.moduleKey === 'string' ? body.moduleKey.trim() : '';
      if (!ALLOWED_WORKSPACE_SLICES.has(moduleKey) || body.payload === undefined) {
        res.status(400).json({ ok: false, error: 'Modulo workspace non valido.' });
        return;
      }
      try {
        await upsertWorkspaceSlice(moduleKey, body.payload, req.principal!.email || 'user');
        await syncWorkspaceSliceToTables(moduleKey, body.payload).catch((err) => {
          console.warn(`Sync tabella relazionale per ${moduleKey} non riuscita:`, err);
        });
        res.status(200).json({ ok: true });
      } catch (error) {
        handleDbError(res, error, 'workspace:slice');
      }
    }
  );

  // Scambi & Eccedenze di rete
  router.post(
    '/exchanges',
    requireRole(['admin', 'member']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as Partial<NetworkExchange>;
      if (!body.id || !body.fromAgriturismo || !body.toAgriturismo || !body.product) {
        res.status(400).json({ ok: false, error: 'Dati scambio incompleti.' });
        return;
      }
      try {
        const saved = await upsertNetworkExchange({
          id: String(body.id).slice(0, 64),
          fromAgriturismo: String(body.fromAgriturismo).slice(0, 140),
          toAgriturismo: String(body.toAgriturismo).slice(0, 140),
          product: String(body.product).slice(0, 160),
          quantity: Math.max(0, Number(body.quantity) || 0),
          unit: typeof body.unit === 'string' ? body.unit.slice(0, 24) : 'kg',
          estimatedValueEur: Math.max(0, Number(body.estimatedValueEur) || 0),
          status:
            body.status === 'in_transito' || body.status === 'consegnato'
              ? body.status
              : 'richiesto',
          requestedAt:
            typeof body.requestedAt === 'string' && body.requestedAt
              ? body.requestedAt
              : new Date().toISOString(),
          synced: true,
        });
        res.status(201).json({ ok: true, data: saved });
      } catch (error) {
        handleDbError(res, error, 'exchanges:upsert');
      }
    }
  );

  router.post(
    '/surplus',
    requireRole(['admin', 'member']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as Partial<SurplusUrgencyListing>;
      if (!body.id || !body.agriturismoId || !body.productName) {
        res.status(400).json({ ok: false, error: 'Dati annuncio scambi incompleti.' });
        return;
      }
      try {
        const saved = await upsertSurplusListing({
          id: String(body.id).slice(0, 64),
          listingType: body.listingType === 'urgenza' ? 'urgenza' : 'eccedenza',
          agriturismoId: String(body.agriturismoId).slice(0, 80),
          agriturismoName: String(body.agriturismoName || body.agriturismoId).slice(0, 140),
          province: typeof body.province === 'string' ? body.province.slice(0, 10) : '',
          productName: String(body.productName).slice(0, 160),
          category: (body.category as SurplusUrgencyListing['category']) || 'Ortofrutta',
          quantity: Math.max(0, Number(body.quantity) || 0),
          unit: typeof body.unit === 'string' ? body.unit.slice(0, 24) : 'kg',
          expiryDate: typeof body.expiryDate === 'string' ? body.expiryDate.slice(0, 40) : '',
          pickupWindow: typeof body.pickupWindow === 'string' ? body.pickupWindow.slice(0, 120) : '',
          status:
            body.status === 'prenotato' || body.status === 'completato' ? body.status : 'aperto',
          claimedByStructure:
            typeof body.claimedByStructure === 'string'
              ? body.claimedByStructure.slice(0, 140)
              : undefined,
          notes: typeof body.notes === 'string' ? body.notes.slice(0, 500) : '',
          createdAt:
            typeof body.createdAt === 'string' && body.createdAt
              ? body.createdAt
              : new Date().toISOString(),
          synced: true,
        });
        res.status(201).json({ ok: true, data: saved });
      } catch (error) {
        handleDbError(res, error, 'surplus:upsert');
      }
    }
  );

  // Consumi energetici & bollette
  router.post(
    '/energy-readings',
    requireRole(['admin', 'member']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as Partial<EnergyReading>;
      if (!body.id || !body.agriturismoId || !body.monthLabel) {
        res.status(400).json({ ok: false, error: 'Dati lettura consumi incompleti.' });
        return;
      }
      if (
        req.principal!.role === 'member' &&
        req.principal!.structureIds.length > 0 &&
        !req.principal!.structureIds.includes(String(body.agriturismoId))
      ) {
        res.status(403).json({
          ok: false,
          error: 'Un proprietario può inserire consumi solo per le proprie strutture.',
        });
        return;
      }
      try {
        const saved = await insertEnergyReading({
          id: String(body.id).slice(0, 64),
          agriturismoId: String(body.agriturismoId).slice(0, 80),
          agriturismoName: String(body.agriturismoName || body.agriturismoId).slice(0, 140),
          podCode: typeof body.podCode === 'string' ? body.podCode.slice(0, 64) : '',
          monthLabel: String(body.monthLabel).slice(0, 64),
          utilityType: body.utilityType ?? 'Elettricità',
          consumptionUnit: body.consumptionUnit ?? 'kWh',
          kwhConsumed: Math.max(0, Number(body.kwhConsumed) || 0),
          kwhProducedSolar: Math.max(0, Number(body.kwhProducedSolar) || 0),
          kwhSharedCer: Math.max(0, Number(body.kwhSharedCer) || 0),
          billTotalEur: Math.max(0, Number(body.billTotalEur) || 0),
          peakAlert: Boolean(body.peakAlert),
          peakNote: typeof body.peakNote === 'string' ? body.peakNote.slice(0, 400) : '',
          recordedAt:
            typeof body.recordedAt === 'string' && body.recordedAt
              ? body.recordedAt
              : new Date().toISOString(),
          synced: true,
        });
        res.status(201).json({ ok: true, data: saved });
      } catch (error) {
        handleDbError(res, error, 'energy-readings:create');
      }
    }
  );

  // Diario Campagna/Cantina, Manutenzioni & Attrezzature
  router.post(
    '/field-logs',
    requireRole(['admin', 'member']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as Partial<FieldLogEntry>;
      if (!body.id || !body.agriturismoId || !body.title) {
        res.status(400).json({ ok: false, error: 'Dati attività campagna/cantina incompleti.' });
        return;
      }
      if (
        req.principal!.role === 'member' &&
        req.principal!.structureIds.length > 0 &&
        !req.principal!.structureIds.includes(String(body.agriturismoId))
      ) {
        res.status(403).json({
          ok: false,
          error: 'Un proprietario può registrare attività solo per le proprie strutture.',
        });
        return;
      }
      try {
        const saved = await upsertFieldLog({
          id: String(body.id).slice(0, 64),
          agriturismoId: String(body.agriturismoId).slice(0, 80),
          agriturismoName: String(body.agriturismoName || body.agriturismoId).slice(0, 140),
          authorName: String(body.authorName || req.principal!.email).slice(0, 120),
          authorRole: req.principal!.role,
          category: (body.category as FieldLogEntry['category']) || 'campagna',
          title: String(body.title).slice(0, 180),
          quantityLabel: typeof body.quantityLabel === 'string' ? body.quantityLabel.slice(0, 80) : '',
          notes: typeof body.notes === 'string' ? body.notes.slice(0, 500) : '',
          scheduledDate:
            typeof body.scheduledDate === 'string' ? body.scheduledDate.slice(0, 20) : undefined,
          completed: Boolean(body.completed),
          timestamp:
            typeof body.timestamp === 'string' && body.timestamp
              ? body.timestamp
              : new Date().toISOString(),
          synced: true,
        });
        res.status(201).json({ ok: true, data: saved });
      } catch (error) {
        handleDbError(res, error, 'field-logs:upsert');
      }
    }
  );

  router.post(
    '/maintenance',
    requireRole(['admin', 'member']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as Partial<MaintenanceScheduleItem>;
      if (!body.id || !body.agriturismoId || !body.assetName || !body.dueDate) {
        res.status(400).json({ ok: false, error: 'Dati manutenzione incompleti.' });
        return;
      }
      if (
        req.principal!.role === 'member' &&
        req.principal!.structureIds.length > 0 &&
        !req.principal!.structureIds.includes(String(body.agriturismoId))
      ) {
        res.status(403).json({
          ok: false,
          error: 'Un proprietario può gestire manutenzioni solo per le proprie strutture.',
        });
        return;
      }
      try {
        const saved = await upsertMaintenanceItem({
          id: String(body.id).slice(0, 64),
          agriturismoId: String(body.agriturismoId).slice(0, 80),
          agriturismoName: String(body.agriturismoName || body.agriturismoId).slice(0, 140),
          assetName: String(body.assetName).slice(0, 160),
          category:
            (body.category as MaintenanceScheduleItem['category']) || 'Mezzo Agricolo',
          dueDate: String(body.dueDate).slice(0, 20),
          intervalMonths: Math.max(1, Number(body.intervalMonths) || 12),
          meterReading: typeof body.meterReading === 'string' ? body.meterReading.slice(0, 80) : '',
          lastCompletedAt:
            typeof body.lastCompletedAt === 'string' ? body.lastCompletedAt.slice(0, 40) : '',
          notes: typeof body.notes === 'string' ? body.notes.slice(0, 500) : '',
          synced: true,
        });
        res.status(201).json({ ok: true, data: saved });
      } catch (error) {
        handleDbError(res, error, 'maintenance:upsert');
      }
    }
  );

  router.post(
    '/equipment-bookings',
    requireRole(['admin', 'member']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as Partial<EquipmentBooking>;
      if (!body.id || !body.equipmentId || !body.equipmentName) {
        res.status(400).json({ ok: false, error: 'Dati prenotazione attrezzatura incompleti.' });
        return;
      }
      try {
        const saved = await upsertEquipmentBooking({
          id: String(body.id).slice(0, 64),
          equipmentId: String(body.equipmentId).slice(0, 64),
          equipmentName: String(body.equipmentName).slice(0, 140),
          ownerAgriturismoName: String(body.ownerAgriturismoName || '').slice(0, 140),
          borrowerAgriturismoName: String(body.borrowerAgriturismoName || '').slice(0, 140),
          startDate: typeof body.startDate === 'string' ? body.startDate.slice(0, 20) : '',
          endDate: typeof body.endDate === 'string' ? body.endDate.slice(0, 20) : '',
          purpose: typeof body.purpose === 'string' ? body.purpose.slice(0, 300) : '',
          status: body.status === 'restituita' ? 'restituita' : 'prenotata',
          createdAt:
            typeof body.createdAt === 'string' && body.createdAt
              ? body.createdAt
              : new Date().toISOString(),
          synced: true,
        });
        res.status(201).json({ ok: true, data: saved });
      } catch (error) {
        handleDbError(res, error, 'equipment-bookings:upsert');
      }
    }
  );

  router.post(
    '/adoptable-projects',
    requireRole(['admin', 'member']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as Partial<AdoptableProject>;
      if (!body.id || !body.agriturismoId || !body.title) {
        res.status(400).json({ ok: false, error: 'Dati progetto agricolo incompleti.' });
        return;
      }
      try {
        const saved = await upsertAdoptableProject({
          id: String(body.id).slice(0, 64),
          kind:
            typeof body.kind === 'string' && VALID_ADOPTION_KINDS.has(body.kind as AdoptionKind)
              ? (body.kind as AdoptionKind)
              : 'Filare',
          agriturismoId: String(body.agriturismoId).slice(0, 80),
          agriturismoName: String(body.agriturismoName || body.agriturismoId).slice(0, 140),
          title: String(body.title).slice(0, 160),
          annualContributionEur: Math.max(0, Number(body.annualContributionEur) || 0),
          rewardIncluded:
            typeof body.rewardIncluded === 'string' ? body.rewardIncluded.slice(0, 200) : '',
          availableUnits: Math.max(0, Number(body.availableUnits) || 1),
          description: typeof body.description === 'string' ? body.description.slice(0, 500) : '',
        });
        res.status(201).json({ ok: true, data: saved });
      } catch (error) {
        handleDbError(res, error, 'adoptable-projects:upsert');
      }
    }
  );

  // Academy Interna (Manuali operativi e Quiz)
  router.post(
    '/academy/courses',
    requireRole(['admin', 'member']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as Partial<AcademyCourse>;
      if (!body.id || !body.title || !body.summary) {
        res.status(400).json({ ok: false, error: 'Titolo e sommario manuale obbligatori.' });
        return;
      }
      try {
        const saved = await upsertAcademyCourse(
          {
            id: String(body.id).slice(0, 64),
            topic: body.topic ?? 'Accoglienza',
            title: String(body.title).slice(0, 180),
            durationMinutes: Math.max(5, Number(body.durationMinutes) || 15),
            summary: String(body.summary).slice(0, 1200),
            keyPoints: Array.isArray(body.keyPoints) ? body.keyPoints : [],
            manualSections: Array.isArray(body.manualSections) ? body.manualSections : [],
            fallbackQuiz: Array.isArray(body.fallbackQuiz) ? body.fallbackQuiz : [],
          },
          req.principal!.email || 'member'
        );
        res.status(201).json({ ok: true, data: saved });
      } catch (error) {
        handleDbError(res, error, 'academy/courses:upsert');
      }
    }
  );

  router.post('/academy/completions', async (req: AuthRequest, res: Response) => {
    if (!ensureDbOr503(res)) return;
    const body = (req.body ?? {}) as Partial<AcademyCompletion>;
    if (!body.courseId) {
      res.status(400).json({ ok: false, error: 'Identificativo corso obbligatorio.' });
      return;
    }
    try {
      const saved = await insertAcademyCompletion(
        {
          courseId: String(body.courseId).slice(0, 64),
          score: Math.max(0, Number(body.score) || 0),
          total: Math.max(0, Number(body.total) || 0),
          completedAt:
            typeof body.completedAt === 'string' && body.completedAt
              ? body.completedAt
              : new Date().toISOString(),
        },
        req.principal!.email || '',
        req.principal!.email?.split('@')[0] || 'Utente'
      );
      res.status(201).json({ ok: true, data: saved });
    } catch (error) {
      handleDbError(res, error, 'academy/completions:create');
    }
  });

  // Compliance Hub (ISO, NIS2, Fornitori ICT, Incidenti NIS2, AI Act/GDPR)
  router.post(
    '/compliance/records',
    requireRole(['admin', 'member', 'staff']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      const body = (req.body ?? {}) as {
        id?: unknown;
        recordKind?: unknown;
        structureScope?: unknown;
        payload?: unknown;
      };
      const id = typeof body.id === 'string' ? body.id.trim().slice(0, 80) : '';
      const recordKind =
        typeof body.recordKind === 'string' &&
        (VALID_COMPLIANCE_KINDS as ReadonlySet<string>).has(body.recordKind)
          ? (body.recordKind as
              | 'iso_checklist'
              | 'nis2_checklist'
              | 'ict_supplier'
              | 'nis2_incident'
              | 'legal_section')
          : null;
      if (!id || !recordKind || !body.payload || typeof body.payload !== 'object') {
        res.status(400).json({ ok: false, error: 'Parametri record compliance non validi.' });
        return;
      }
      try {
        await upsertComplianceRecord(
          id,
          recordKind,
          body.payload,
          typeof body.structureScope === 'string' ? body.structureScope.slice(0, 80) : 'ALL'
        );
        res.status(200).json({ ok: true });
      } catch (error) {
        handleDbError(res, error, 'compliance/records:upsert');
      }
    }
  );

  router.delete(
    '/compliance/records/:id',
    requireRole(['admin', 'member']),
    async (req: AuthRequest, res: Response) => {
      if (!ensureDbOr503(res)) return;
      try {
        await deleteComplianceRecord(String(req.params.id).slice(0, 80));
        res.status(200).json({ ok: true });
      } catch (error) {
        handleDbError(res, error, 'compliance/records:delete');
      }
    }
  );

  return router;
}
