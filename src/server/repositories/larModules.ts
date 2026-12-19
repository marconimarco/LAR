import { INITIAL_APP_STATE } from '../../data/seedData.ts';
import type {
  AcademyCompletion,
  AcademyCourse,
  AdoptableProject,
  EnergyReading,
  EquipmentBooking,
  FieldLogEntry,
  GiftCard,
  IctSupplierRecord,
  IsoChecklistItem,
  LegalComplianceSection,
  MaintenanceScheduleItem,
  NetworkExchange,
  Nis2ChecklistItem,
  Nis2IncidentRecord,
  SurplusUrgencyListing,
  UserAdoption,
} from '../../types/lar.ts';
import { queryDb } from '../db.ts';

type ComplianceKind =
  | 'iso_checklist'
  | 'nis2_checklist'
  | 'ict_supplier'
  | 'nis2_incident'
  | 'legal_section';

export async function upsertNetworkExchange(item: NetworkExchange): Promise<NetworkExchange> {
  await queryDb(
    `INSERT INTO network_exchanges (
      id, from_agriturismo, to_agriturismo, product, quantity, unit, estimated_value_eur, status, requested_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::timestamptz)
    ON CONFLICT (id) DO UPDATE SET
      status = EXCLUDED.status,
      quantity = EXCLUDED.quantity,
      estimated_value_eur = EXCLUDED.estimated_value_eur`,
    [
      item.id,
      item.fromAgriturismo,
      item.toAgriturismo,
      item.product,
      item.quantity,
      item.unit,
      item.estimatedValueEur,
      item.status,
      item.requestedAt,
    ]
  );
  return { ...item, synced: true };
}

export async function listNetworkExchanges(): Promise<NetworkExchange[]> {
  const res = await queryDb<{
    id: string;
    from_agriturismo: string;
    to_agriturismo: string;
    product: string;
    quantity: string;
    unit: string;
    estimated_value_eur: string;
    status: NetworkExchange['status'];
    requested_at: string;
  }>(
    `SELECT id, from_agriturismo, to_agriturismo, product, quantity::text, unit,
            estimated_value_eur::text, status, requested_at::text
     FROM network_exchanges
     ORDER BY requested_at DESC`
  );
  return res.rows.map((r) => ({
    id: r.id,
    fromAgriturismo: r.from_agriturismo,
    toAgriturismo: r.to_agriturismo,
    product: r.product,
    quantity: Number(r.quantity),
    unit: r.unit,
    estimatedValueEur: Number(r.estimated_value_eur),
    status: r.status,
    requestedAt: r.requested_at,
    synced: true,
  }));
}

export async function upsertSurplusListing(
  item: SurplusUrgencyListing
): Promise<SurplusUrgencyListing> {
  await queryDb(
    `INSERT INTO surplus_listings (
      id, listing_type, agriturismo_id, agriturismo_name, province, product_name, category,
      quantity, unit, expiry_date, pickup_window, status, claimed_by_structure, notes, created_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::timestamptz)
    ON CONFLICT (id) DO UPDATE SET
      status = EXCLUDED.status,
      claimed_by_structure = COALESCE(EXCLUDED.claimed_by_structure, surplus_listings.claimed_by_structure),
      notes = EXCLUDED.notes`,
    [
      item.id,
      item.listingType,
      item.agriturismoId,
      item.agriturismoName,
      item.province,
      item.productName,
      item.category,
      item.quantity,
      item.unit,
      item.expiryDate,
      item.pickupWindow,
      item.status,
      item.claimedByStructure ?? null,
      item.notes,
      item.createdAt,
    ]
  );
  return { ...item, synced: true };
}

export async function listSurplusListings(): Promise<SurplusUrgencyListing[]> {
  const res = await queryDb<{
    id: string;
    listing_type: SurplusUrgencyListing['listingType'];
    agriturismo_id: string;
    agriturismo_name: string;
    province: string;
    product_name: string;
    category: SurplusUrgencyListing['category'];
    quantity: string;
    unit: string;
    expiry_date: string;
    pickup_window: string;
    status: SurplusUrgencyListing['status'];
    claimed_by_structure: string | null;
    notes: string;
    created_at: string;
  }>(
    `SELECT id, listing_type, agriturismo_id, agriturismo_name, province, product_name,
            category, quantity::text, unit, expiry_date, pickup_window, status,
            claimed_by_structure, notes, created_at::text
     FROM surplus_listings
     ORDER BY created_at DESC`
  );
  return res.rows.map((r) => ({
    id: r.id,
    listingType: r.listing_type,
    agriturismoId: r.agriturismo_id,
    agriturismoName: r.agriturismo_name,
    province: r.province,
    productName: r.product_name,
    category: r.category,
    quantity: Number(r.quantity),
    unit: r.unit,
    expiryDate: r.expiry_date,
    pickupWindow: r.pickup_window,
    status: r.status,
    claimedByStructure: r.claimed_by_structure ?? undefined,
    notes: r.notes,
    createdAt: r.created_at,
    synced: true,
  }));
}

export async function insertEnergyReading(item: EnergyReading): Promise<EnergyReading> {
  await queryDb(
    `INSERT INTO energy_readings (
      id, agriturismo_id, agriturismo_name, pod_code, month_label, utility_type,
      consumption_unit, kwh_consumed, kwh_produced_solar, kwh_shared_cer,
      bill_total_eur, peak_alert, peak_note, recorded_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14::timestamptz)
    ON CONFLICT (id) DO UPDATE SET
      kwh_consumed = EXCLUDED.kwh_consumed,
      bill_total_eur = EXCLUDED.bill_total_eur,
      peak_note = EXCLUDED.peak_note`,
    [
      item.id,
      item.agriturismoId,
      item.agriturismoName,
      item.podCode,
      item.monthLabel,
      item.utilityType ?? 'Elettricità',
      item.consumptionUnit ?? 'kWh',
      item.kwhConsumed,
      item.kwhProducedSolar,
      item.kwhSharedCer,
      item.billTotalEur,
      item.peakAlert,
      item.peakNote,
      item.recordedAt,
    ]
  );
  return { ...item, synced: true };
}

export async function listEnergyReadings(
  structureFilter?: string | string[] | null
): Promise<EnergyReading[]> {
  const ids = Array.isArray(structureFilter)
    ? structureFilter
    : structureFilter
      ? [structureFilter]
      : null;

  if (Array.isArray(structureFilter) && ids !== null && ids.length === 0) {
    return [];
  }

  const res = ids
    ? await queryDb<{
        id: string;
        agriturismo_id: string;
        agriturismo_name: string;
        pod_code: string;
        month_label: string;
        utility_type: EnergyReading['utilityType'];
        consumption_unit: EnergyReading['consumptionUnit'];
        kwh_consumed: string;
        kwh_produced_solar: string;
        kwh_shared_cer: string;
        bill_total_eur: string;
        peak_alert: boolean;
        peak_note: string;
        recorded_at: string;
      }>(
        `SELECT id, agriturismo_id, agriturismo_name, pod_code, month_label, utility_type,
                consumption_unit, kwh_consumed::text, kwh_produced_solar::text, kwh_shared_cer::text,
                bill_total_eur::text, peak_alert, peak_note, recorded_at::text
         FROM energy_readings
         WHERE agriturismo_id = ANY($1::text[])
         ORDER BY recorded_at DESC`,
        [ids]
      )
    : await queryDb<{
        id: string;
        agriturismo_id: string;
        agriturismo_name: string;
        pod_code: string;
        month_label: string;
        utility_type: EnergyReading['utilityType'];
        consumption_unit: EnergyReading['consumptionUnit'];
        kwh_consumed: string;
        kwh_produced_solar: string;
        kwh_shared_cer: string;
        bill_total_eur: string;
        peak_alert: boolean;
        peak_note: string;
        recorded_at: string;
      }>(
        `SELECT id, agriturismo_id, agriturismo_name, pod_code, month_label, utility_type,
                consumption_unit, kwh_consumed::text, kwh_produced_solar::text, kwh_shared_cer::text,
                bill_total_eur::text, peak_alert, peak_note, recorded_at::text
         FROM energy_readings
         ORDER BY recorded_at DESC`
      );

  return res.rows.map((r) => ({
    id: r.id,
    agriturismoId: r.agriturismo_id,
    agriturismoName: r.agriturismo_name,
    podCode: r.pod_code,
    monthLabel: r.month_label,
    utilityType: r.utility_type ?? 'Elettricità',
    consumptionUnit: r.consumption_unit ?? 'kWh',
    kwhConsumed: Number(r.kwh_consumed),
    kwhProducedSolar: Number(r.kwh_produced_solar),
    kwhSharedCer: Number(r.kwh_shared_cer),
    billTotalEur: Number(r.bill_total_eur),
    peakAlert: r.peak_alert,
    peakNote: r.peak_note,
    recordedAt: r.recorded_at,
    synced: true,
  }));
}

export async function upsertGiftCard(card: GiftCard): Promise<GiftCard> {
  await queryDb(
    `INSERT INTO gift_cards (
      id, code, amount_eur, remaining_eur, recipient_name, sender_name, message,
      agriturismo_id, agriturismo_name, province, region, created_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::timestamptz)
    ON CONFLICT (code) DO UPDATE SET
      remaining_eur = EXCLUDED.remaining_eur,
      recipient_name = EXCLUDED.recipient_name`,
    [
      card.id,
      card.code,
      card.amountEur,
      card.remainingEur,
      card.recipientName,
      card.senderName,
      card.message,
      card.agriturismoId ?? null,
      card.agriturismoName ?? null,
      card.province ?? null,
      card.region ?? null,
      card.createdAt,
    ]
  );
  return { ...card, synced: true };
}

export async function redeemGiftCardByCode(code: string): Promise<GiftCard | null> {
  const res = await queryDb<{
    id: string;
    code: string;
    amount_eur: string;
    remaining_eur: string;
    recipient_name: string;
    sender_name: string;
    message: string;
    agriturismo_id: string | null;
    agriturismo_name: string | null;
    province: string | null;
    region: string | null;
    created_at: string;
  }>(
    `UPDATE gift_cards
     SET remaining_eur = 0
     WHERE UPPER(code) = UPPER($1) AND remaining_eur > 0
     RETURNING id, code, amount_eur::text, remaining_eur::text, recipient_name, sender_name,
               message, agriturismo_id, agriturismo_name, province, region, created_at::text`,
    [code.trim()]
  );
  const r = res.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    code: r.code,
    amountEur: Number(r.amount_eur),
    remainingEur: Number(r.remaining_eur),
    recipientName: r.recipient_name,
    senderName: r.sender_name,
    message: r.message,
    agriturismoId: r.agriturismo_id ?? undefined,
    agriturismoName: r.agriturismo_name ?? undefined,
    province: r.province ?? undefined,
    region: r.region ?? undefined,
    createdAt: r.created_at,
    synced: true,
  };
}

export async function listGiftCards(): Promise<GiftCard[]> {
  const res = await queryDb<{
    id: string;
    code: string;
    amount_eur: string;
    remaining_eur: string;
    recipient_name: string;
    sender_name: string;
    message: string;
    agriturismo_id: string | null;
    agriturismo_name: string | null;
    province: string | null;
    region: string | null;
    created_at: string;
  }>(
    `SELECT id, code, amount_eur::text, remaining_eur::text, recipient_name, sender_name,
            message, agriturismo_id, agriturismo_name, province, region, created_at::text
     FROM gift_cards
     ORDER BY created_at DESC`
  );
  return res.rows.map((r) => ({
    id: r.id,
    code: r.code,
    amountEur: Number(r.amount_eur),
    remainingEur: Number(r.remaining_eur),
    recipientName: r.recipient_name,
    senderName: r.sender_name,
    message: r.message,
    agriturismoId: r.agriturismo_id ?? undefined,
    agriturismoName: r.agriturismo_name ?? undefined,
    province: r.province ?? undefined,
    region: r.region ?? undefined,
    createdAt: r.created_at,
    synced: true,
  }));
}

export async function upsertAdoptableProject(project: AdoptableProject): Promise<AdoptableProject> {
  await queryDb(
    `INSERT INTO adoptable_projects (
      id, kind, agriturismo_id, agriturismo_name, title,
      annual_contribution_eur, reward_included, available_units, description
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    ON CONFLICT (id) DO UPDATE SET
      available_units = EXCLUDED.available_units,
      title = EXCLUDED.title,
      description = EXCLUDED.description`,
    [
      project.id,
      project.kind,
      project.agriturismoId,
      project.agriturismoName,
      project.title,
      project.annualContributionEur,
      project.rewardIncluded,
      project.availableUnits,
      project.description,
    ]
  );
  return project;
}

export async function listAdoptableProjects(): Promise<AdoptableProject[]> {
  const res = await queryDb<{
    id: string;
    kind: AdoptableProject['kind'];
    agriturismo_id: string;
    agriturismo_name: string;
    title: string;
    annual_contribution_eur: string;
    reward_included: string;
    available_units: number;
    description: string;
  }>(
    `SELECT id, kind, agriturismo_id, agriturismo_name, title,
            annual_contribution_eur::text, reward_included, available_units, description
     FROM adoptable_projects
     ORDER BY created_at DESC`
  );
  return res.rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    agriturismoId: r.agriturismo_id,
    agriturismoName: r.agriturismo_name,
    title: r.title,
    annualContributionEur: Number(r.annual_contribution_eur),
    rewardIncluded: r.reward_included,
    availableUnits: r.available_units,
    description: r.description,
  }));
}

export async function insertAdoption(item: UserAdoption): Promise<UserAdoption> {
  await queryDb(
    `INSERT INTO adoptions (
      id, kind, agriturismo_id, agriturismo_name, adopter_name,
      dedication, annual_contribution_eur, reward_included, certificate_code, created_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamptz)
    ON CONFLICT (id) DO NOTHING`,
    [
      item.id,
      item.kind,
      item.agriturismoId,
      item.agriturismoName,
      item.adopterName,
      item.dedication,
      item.annualContributionEur,
      item.rewardIncluded,
      item.certificateCode,
      item.createdAt,
    ]
  );
  return { ...item, synced: true };
}

export async function listAdoptions(): Promise<UserAdoption[]> {
  const res = await queryDb<{
    id: string;
    kind: UserAdoption['kind'];
    agriturismo_id: string;
    agriturismo_name: string;
    adopter_name: string;
    dedication: string;
    annual_contribution_eur: string;
    reward_included: string;
    certificate_code: string;
    created_at: string;
  }>(
    `SELECT id, kind, agriturismo_id, agriturismo_name, adopter_name,
            dedication, annual_contribution_eur::text, reward_included, certificate_code, created_at::text
     FROM adoptions
     ORDER BY created_at DESC`
  );
  return res.rows.map((r) => ({
    id: r.id,
    certificateCode: r.certificate_code,
    kind: r.kind,
    agriturismoId: r.agriturismo_id,
    agriturismoName: r.agriturismo_name,
    adopterName: r.adopter_name,
    dedication: r.dedication,
    annualContributionEur: Number(r.annual_contribution_eur),
    rewardIncluded: r.reward_included,
    createdAt: r.created_at,
    synced: true,
  }));
}

export async function upsertFieldLog(log: FieldLogEntry): Promise<FieldLogEntry> {
  await queryDb(
    `INSERT INTO field_logs (
      id, agriturismo_id, agriturismo_name, author_name, author_role,
      category, title, quantity_label, notes, scheduled_date, completed, recorded_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::timestamptz)
    ON CONFLICT (id) DO UPDATE SET
      completed = EXCLUDED.completed,
      notes = EXCLUDED.notes,
      scheduled_date = EXCLUDED.scheduled_date`,
    [
      log.id,
      log.agriturismoId,
      log.agriturismoName,
      log.authorName,
      log.authorRole,
      log.category,
      log.title,
      log.quantityLabel,
      log.notes,
      log.scheduledDate ?? '',
      Boolean(log.completed),
      log.timestamp,
    ]
  );
  return { ...log, synced: true };
}

export async function listFieldLogs(): Promise<FieldLogEntry[]> {
  const res = await queryDb<{
    id: string;
    agriturismo_id: string;
    agriturismo_name: string;
    author_name: string;
    author_role: FieldLogEntry['authorRole'];
    category: FieldLogEntry['category'];
    title: string;
    quantity_label: string;
    notes: string;
    scheduled_date: string;
    completed: boolean;
    recorded_at: string;
  }>(
    `SELECT id, agriturismo_id, agriturismo_name, author_name, author_role, category,
            title, quantity_label, notes, scheduled_date, completed, recorded_at::text
     FROM field_logs
     ORDER BY recorded_at DESC`
  );
  return res.rows.map((r) => ({
    id: r.id,
    agriturismoId: r.agriturismo_id,
    agriturismoName: r.agriturismo_name,
    authorName: r.author_name,
    authorRole: r.author_role,
    category: r.category,
    title: r.title,
    quantityLabel: r.quantity_label,
    notes: r.notes,
    scheduledDate: r.scheduled_date || undefined,
    completed: r.completed,
    timestamp: r.recorded_at,
    synced: true,
  }));
}

export async function upsertMaintenanceItem(
  item: MaintenanceScheduleItem
): Promise<MaintenanceScheduleItem> {
  await queryDb(
    `INSERT INTO maintenance_items (
      id, agriturismo_id, agriturismo_name, asset_name, category, due_date,
      interval_months, meter_reading, last_completed_at, notes
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    ON CONFLICT (id) DO UPDATE SET
      due_date = EXCLUDED.due_date,
      last_completed_at = EXCLUDED.last_completed_at,
      notes = EXCLUDED.notes`,
    [
      item.id,
      item.agriturismoId,
      item.agriturismoName,
      item.assetName,
      item.category,
      item.dueDate,
      item.intervalMonths,
      item.meterReading,
      item.lastCompletedAt,
      item.notes,
    ]
  );
  return { ...item, synced: true };
}

export async function listMaintenanceItems(): Promise<MaintenanceScheduleItem[]> {
  const res = await queryDb<{
    id: string;
    agriturismo_id: string;
    agriturismo_name: string;
    asset_name: string;
    category: MaintenanceScheduleItem['category'];
    due_date: string;
    interval_months: number;
    meter_reading: string;
    last_completed_at: string;
    notes: string;
  }>(
    `SELECT id, agriturismo_id, agriturismo_name, asset_name, category, due_date,
            interval_months, meter_reading, last_completed_at, notes
     FROM maintenance_items
     ORDER BY due_date ASC`
  );
  return res.rows.map((r) => ({
    id: r.id,
    agriturismoId: r.agriturismo_id,
    agriturismoName: r.agriturismo_name,
    assetName: r.asset_name,
    category: r.category,
    dueDate: r.due_date,
    intervalMonths: r.interval_months,
    meterReading: r.meter_reading,
    lastCompletedAt: r.last_completed_at,
    notes: r.notes,
    synced: true,
  }));
}

export async function upsertEquipmentBooking(
  item: EquipmentBooking
): Promise<EquipmentBooking> {
  await queryDb(
    `INSERT INTO equipment_bookings (
      id, equipment_id, equipment_name, owner_agriturismo_name,
      borrower_agriturismo_name, start_date, end_date, purpose, status, created_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamptz)
    ON CONFLICT (id) DO UPDATE SET
      status = EXCLUDED.status`,
    [
      item.id,
      item.equipmentId,
      item.equipmentName,
      item.ownerAgriturismoName,
      item.borrowerAgriturismoName,
      item.startDate,
      item.endDate,
      item.purpose,
      item.status,
      item.createdAt,
    ]
  );
  return { ...item, synced: true };
}

export async function listEquipmentBookings(): Promise<EquipmentBooking[]> {
  const res = await queryDb<{
    id: string;
    equipment_id: string;
    equipment_name: string;
    owner_agriturismo_name: string;
    borrower_agriturismo_name: string;
    start_date: string;
    end_date: string;
    purpose: string;
    status: EquipmentBooking['status'];
    created_at: string;
  }>(
    `SELECT id, equipment_id, equipment_name, owner_agriturismo_name, borrower_agriturismo_name,
            start_date, end_date, purpose, status, created_at::text
     FROM equipment_bookings
     ORDER BY created_at DESC`
  );
  return res.rows.map((r) => ({
    id: r.id,
    equipmentId: r.equipment_id,
    equipmentName: r.equipment_name,
    ownerAgriturismoName: r.owner_agriturismo_name,
    borrowerAgriturismoName: r.borrower_agriturismo_name,
    startDate: r.start_date,
    endDate: r.end_date,
    purpose: r.purpose,
    status: r.status,
    createdAt: r.created_at,
    synced: true,
  }));
}

export async function upsertAcademyCourse(
  course: AcademyCourse,
  createdBy: string
): Promise<AcademyCourse> {
  await queryDb(
    `INSERT INTO academy_courses (
      id, topic, title, duration_minutes, summary, key_points, manual_sections, fallback_quiz, created_by
    )
    VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9)
    ON CONFLICT (id) DO UPDATE SET
      title = EXCLUDED.title,
      summary = EXCLUDED.summary,
      key_points = EXCLUDED.key_points,
      manual_sections = EXCLUDED.manual_sections,
      fallback_quiz = EXCLUDED.fallback_quiz`,
    [
      course.id,
      course.topic,
      course.title,
      course.durationMinutes,
      course.summary,
      JSON.stringify(course.keyPoints),
      JSON.stringify(course.manualSections ?? []),
      JSON.stringify(course.fallbackQuiz),
      createdBy,
    ]
  );
  return course;
}

export async function listAcademyCourses(): Promise<AcademyCourse[]> {
  const res = await queryDb<{
    id: string;
    topic: AcademyCourse['topic'];
    title: string;
    duration_minutes: number;
    summary: string;
    key_points: string[];
    manual_sections: AcademyCourse['manualSections'];
    fallback_quiz: AcademyCourse['fallbackQuiz'];
  }>(
    `SELECT id, topic, title, duration_minutes, summary, key_points, manual_sections, fallback_quiz
     FROM academy_courses
     ORDER BY created_at DESC`
  );
  return res.rows.map((r) => ({
    id: r.id,
    topic: r.topic,
    title: r.title,
    durationMinutes: r.duration_minutes,
    summary: r.summary,
    keyPoints: Array.isArray(r.key_points) ? r.key_points : [],
    manualSections: Array.isArray(r.manual_sections) ? r.manual_sections : [],
    fallbackQuiz: Array.isArray(r.fallback_quiz) ? r.fallback_quiz : [],
  }));
}

export async function insertAcademyCompletion(
  completion: AcademyCompletion,
  learnerEmail: string,
  learnerName: string
): Promise<AcademyCompletion> {
  const id = `ACOMP-${Date.now().toString(36).toUpperCase()}`;
  await queryDb(
    `INSERT INTO academy_completions (
      id, course_id, learner_email, learner_name, score, total, completed_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7::timestamptz)`,
    [
      id,
      completion.courseId,
      learnerEmail,
      learnerName,
      completion.score,
      completion.total,
      completion.completedAt,
    ]
  );
  return completion;
}

export async function listAcademyCompletions(): Promise<AcademyCompletion[]> {
  const res = await queryDb<{
    course_id: string;
    score: number;
    total: number;
    completed_at: string;
  }>(
    `SELECT course_id, score, total, completed_at::text
     FROM academy_completions
     ORDER BY completed_at DESC
     LIMIT 200`
  );
  return res.rows.map((r) => ({
    courseId: r.course_id,
    score: r.score,
    total: r.total,
    completedAt: r.completed_at,
  }));
}

export async function upsertComplianceRecord(
  id: string,
  recordKind: ComplianceKind,
  payload: unknown,
  structureScope = 'ALL'
): Promise<void> {
  await queryDb(
    `INSERT INTO compliance_records (id, record_kind, structure_scope, payload, updated_at)
     VALUES ($1, $2, $3, $4::jsonb, NOW())
     ON CONFLICT (id) DO UPDATE SET
       payload = EXCLUDED.payload,
       structure_scope = EXCLUDED.structure_scope,
       updated_at = NOW()`,
    [id, recordKind, structureScope, JSON.stringify(payload)]
  );
}

export async function deleteComplianceRecord(id: string): Promise<void> {
  await queryDb(`DELETE FROM compliance_records WHERE id = $1`, [id]);
}

export async function listComplianceRecords(): Promise<{
  isoChecklist: IsoChecklistItem[];
  nis2Checklist: Nis2ChecklistItem[];
  ictSuppliers: IctSupplierRecord[];
  nis2Incidents: Nis2IncidentRecord[];
  legalSections: LegalComplianceSection[];
}> {
  const res = await queryDb<{
    record_kind: ComplianceKind;
    payload: unknown;
  }>(
    `SELECT record_kind, payload
     FROM compliance_records
     ORDER BY updated_at DESC`
  );

  const isoChecklist: IsoChecklistItem[] = [];
  const nis2Checklist: Nis2ChecklistItem[] = [];
  const ictSuppliers: IctSupplierRecord[] = [];
  const nis2Incidents: Nis2IncidentRecord[] = [];
  const legalSections: LegalComplianceSection[] = [];

  for (const row of res.rows) {
    if (row.record_kind === 'iso_checklist') isoChecklist.push(row.payload as IsoChecklistItem);
    else if (row.record_kind === 'nis2_checklist')
      nis2Checklist.push(row.payload as Nis2ChecklistItem);
    else if (row.record_kind === 'ict_supplier')
      ictSuppliers.push(row.payload as IctSupplierRecord);
    else if (row.record_kind === 'nis2_incident')
      nis2Incidents.push(row.payload as Nis2IncidentRecord);
    else if (row.record_kind === 'legal_section')
      legalSections.push(row.payload as LegalComplianceSection);
  }

  return { isoChecklist, nis2Checklist, ictSuppliers, nis2Incidents, legalSections };
}

export async function upsertWorkspaceSlice(
  moduleKey: string,
  payload: unknown,
  updatedBy: string
): Promise<void> {
  await queryDb(
    `INSERT INTO network_workspace_state (module_key, payload, updated_by, updated_at)
     VALUES ($1, $2::jsonb, $3, NOW())
     ON CONFLICT (module_key) DO UPDATE SET
       payload = EXCLUDED.payload,
       updated_by = EXCLUDED.updated_by,
       updated_at = NOW()`,
    [moduleKey, JSON.stringify(payload), updatedBy]
  );
}

export async function listWorkspaceSlices(): Promise<Record<string, unknown>> {
  const res = await queryDb<{ module_key: string; payload: unknown }>(
    `SELECT module_key, payload FROM network_workspace_state`
  );
  const map: Record<string, unknown> = {};
  for (const row of res.rows) {
    map[row.module_key] = row.payload;
  }
  return map;
}

export async function seedOperationalTablesIfEmpty(): Promise<void> {
  const exchangesCount = await queryDb<{ total: string }>(
    'SELECT COUNT(*)::text AS total FROM network_exchanges'
  );
  if (Number(exchangesCount.rows[0]?.total ?? 0) === 0) {
    for (const item of INITIAL_APP_STATE.exchanges) {
      await upsertNetworkExchange(item);
    }
  }

  const surplusCount = await queryDb<{ total: string }>(
    'SELECT COUNT(*)::text AS total FROM surplus_listings'
  );
  if (Number(surplusCount.rows[0]?.total ?? 0) === 0) {
    for (const item of INITIAL_APP_STATE.surplusListings) {
      await upsertSurplusListing(item);
    }
  }

  const energyCount = await queryDb<{ total: string }>(
    'SELECT COUNT(*)::text AS total FROM energy_readings'
  );
  if (Number(energyCount.rows[0]?.total ?? 0) === 0) {
    for (const item of INITIAL_APP_STATE.energyReadings) {
      await insertEnergyReading(item);
    }
  }

  const giftCount = await queryDb<{ total: string }>(
    'SELECT COUNT(*)::text AS total FROM gift_cards'
  );
  if (Number(giftCount.rows[0]?.total ?? 0) === 0) {
    for (const card of INITIAL_APP_STATE.giftCards) {
      await upsertGiftCard(card);
    }
  }

  const projectsCount = await queryDb<{ total: string }>(
    'SELECT COUNT(*)::text AS total FROM adoptable_projects'
  );
  if (Number(projectsCount.rows[0]?.total ?? 0) === 0) {
    for (const proj of INITIAL_APP_STATE.adoptableProjects) {
      await upsertAdoptableProject(proj);
    }
  }

  const adoptionsCount = await queryDb<{ total: string }>(
    'SELECT COUNT(*)::text AS total FROM adoptions'
  );
  if (Number(adoptionsCount.rows[0]?.total ?? 0) === 0) {
    for (const ad of INITIAL_APP_STATE.adoptions) {
      await insertAdoption(ad);
    }
  }

  const logsCount = await queryDb<{ total: string }>(
    'SELECT COUNT(*)::text AS total FROM field_logs'
  );
  if (Number(logsCount.rows[0]?.total ?? 0) === 0) {
    for (const log of INITIAL_APP_STATE.fieldLogs) {
      await upsertFieldLog(log);
    }
  }

  const maintCount = await queryDb<{ total: string }>(
    'SELECT COUNT(*)::text AS total FROM maintenance_items'
  );
  if (Number(maintCount.rows[0]?.total ?? 0) === 0) {
    for (const item of INITIAL_APP_STATE.maintenanceItems) {
      await upsertMaintenanceItem(item);
    }
  }

  const eqCount = await queryDb<{ total: string }>(
    'SELECT COUNT(*)::text AS total FROM equipment_bookings'
  );
  if (Number(eqCount.rows[0]?.total ?? 0) === 0) {
    for (const eq of INITIAL_APP_STATE.equipmentBookings) {
      await upsertEquipmentBooking(eq);
    }
  }

  const compCount = await queryDb<{ total: string }>(
    'SELECT COUNT(*)::text AS total FROM compliance_records'
  );
  if (Number(compCount.rows[0]?.total ?? 0) === 0) {
    for (const item of INITIAL_APP_STATE.isoChecklist) {
      await upsertComplianceRecord(item.id, 'iso_checklist', item);
    }
    for (const item of INITIAL_APP_STATE.nis2Checklist) {
      await upsertComplianceRecord(item.id, 'nis2_checklist', item);
    }
    for (const item of INITIAL_APP_STATE.ictSuppliers) {
      await upsertComplianceRecord(item.id, 'ict_supplier', item);
    }
    for (const item of INITIAL_APP_STATE.nis2Incidents) {
      await upsertComplianceRecord(item.id, 'nis2_incident', item);
    }
    for (const item of INITIAL_APP_STATE.legalSections) {
      await upsertComplianceRecord(item.id, 'legal_section', item);
    }
  }

  const sliceCount = await queryDb<{ total: string }>(
    'SELECT COUNT(*)::text AS total FROM network_workspace_state'
  );
  if (Number(sliceCount.rows[0]?.total ?? 0) === 0) {
    await upsertWorkspaceSlice('grants', INITIAL_APP_STATE.grants, 'seed');
    await upsertWorkspaceSlice('farmEvents', INITIAL_APP_STATE.farmEvents, 'seed');
    await upsertWorkspaceSlice('damagePhotos', INITIAL_APP_STATE.damagePhotos, 'seed');
    await upsertWorkspaceSlice('circularEntries', INITIAL_APP_STATE.circularEntries, 'seed');
    await upsertWorkspaceSlice('prevalenceEntries', INITIAL_APP_STATE.prevalenceEntries, 'seed');
    await upsertWorkspaceSlice('staffShifts', INITIAL_APP_STATE.staffShifts, 'seed');
    await upsertWorkspaceSlice('institutionalRecords', INITIAL_APP_STATE.institutionalRecords, 'seed');
    await upsertWorkspaceSlice('luggageTransfers', INITIAL_APP_STATE.luggageTransfers, 'seed');
    await upsertWorkspaceSlice('reviews', INITIAL_APP_STATE.reviews, 'seed');
    await upsertWorkspaceSlice('fidelity', INITIAL_APP_STATE.fidelity, 'seed');
  }
}
