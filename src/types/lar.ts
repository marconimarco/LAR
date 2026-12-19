export type UserRole = 'admin' | 'member' | 'staff' | 'guest';

export interface DemoProfile {
  id: string;
  role: UserRole;
  fullName: string;
  roleTitle: string;
  organization: string;
  email: string;
  structureId: string | null;
  structureIds?: string[];
  summary: string;
}

export type EmiliaProvince = 'BO' | 'MO' | 'FE' | 'RA' | 'PR' | 'PC';

export type AgriturismoStatus = 'attivo' | 'revisione' | 'sospeso';

export type AllergenTag =
  | 'Glutine'
  | 'Lattosio'
  | 'Uova'
  | 'Solfiti'
  | 'Frutta a guscio'
  | 'Sedano';

export interface WorkationSpecs {
  enabled: boolean;
  downloadMbps: number;
  uploadMbps: number;
  pingMs: number;
  vineyardDesks: number;
  weekdayPriceEur: number;
  quietZoneLabel: string;
}

export interface Agriturismo {
  id: string;
  name: string;
  region?: string;
  province: string;
  municipality: string;
  ownerName: string;
  roomsTotal: number;
  roomsOccupied: number;
  ownerUserId?: string;
  status: AgriturismoStatus;
  annualFeeEur: number;
  feePaid: boolean;
  monthlyRevenueEur: number;
  certifications: string[];
  specialties: string[];
  experiences: string[];
  allergenOptions: string[];
  pricePerNightEur: number;
  tableBookingAvailable: boolean;
  ebikeCharging: boolean;
  luggageTransferHub: boolean;
  workation: WorkationSpecs;
  description: string;
  ragNotes?: string;
  imageUrl: string | null;
}

export type BookingKind = 'camera' | 'tavolo' | 'workation';

export type BookingStatus = 'in_attesa' | 'confermata' | 'completata';

export type CheckInApprovalStatus = 'non_richiesto' | 'in_attesa_host' | 'approvato';

export interface BookingRequest {
  id: string;
  kind: BookingKind;
  agriturismoId: string;
  agriturismoName: string;
  guestName: string;
  guestEmail: string;
  guestPhone?: string;
  checkIn: string;
  checkOut: string;
  guestsCount: number;
  experienceSelected: string;
  status: BookingStatus;
  totalEur: number;
  cashbackUsedEur?: number;
  checkInStatus?: CheckInApprovalStatus;
  checkInDocumentType?: string;
  checkInDocumentNumber?: string;
  checkInRequestedAt?: string;
  smartLockPin?: string;
  smartLockExpiresAt?: string;
  createdAt: string;
  synced: boolean;
}

export type FieldLogCategory = 'cantina' | 'campagna' | 'accoglienza' | 'haccp';

export interface FieldLogEntry {
  id: string;
  agriturismoId: string;
  agriturismoName: string;
  authorName: string;
  authorRole: UserRole;
  category: FieldLogCategory;
  title: string;
  quantityLabel: string;
  notes: string;
  scheduledDate?: string;
  completed?: boolean;
  timestamp: string;
  synced: boolean;
}

export type ExchangeStatus = 'richiesto' | 'in_transito' | 'consegnato';

export interface NetworkExchange {
  id: string;
  fromAgriturismo: string;
  toAgriturismo: string;
  product: string;
  quantity: number;
  unit: string;
  estimatedValueEur: number;
  status: ExchangeStatus;
  requestedAt: string;
  synced: boolean;
}

export type SyncQueueAction =
  | 'NUOVA_PRENOTAZIONE'
  | 'REGISTRO_CAMPO_CANTINA'
  | 'SCAMBIO_FILIERA'
  | 'AGGIORNAMENTO_STRUTTURA'
  | 'AGGIORNAMENTO_PRENOTAZIONE'
  | 'SELF_CHECKIN_PIN'
  | 'ORDINE_TAVOLO_QR'
  | 'ADOZIONE_RURALE'
  | 'TRASPORTO_BAGAGLI'
  | 'GIFT_CARD_EMISSIONE'
  | 'TURNO_STAFF'
  | 'CHECKIN_ISTITUZIONALE'
  | 'ACADEMY_QUIZ'
  | 'REGISTRO_PREVALENZA'
  | 'AUDIT_ISO_RETE'
  | 'ECONOMIA_CIRCOLARE'
  | 'SMART_ENERGY_CER'
  | 'BANDO_FINANZA'
  | 'DANNO_METEO_ARPAE'
  | 'MAGAZZINO_ECCEDENZE'
  | 'PERCORSO_QUANTUM'
  | 'SHARING_ATTREZZATURE'
  | 'NIS2_SICUREZZA_INCIDENT'
  | 'CRYPTO_E2E_DOCUMENTO'
  | 'SECURE_VAULT_MSG'
  | 'EMERGENZA_CHECKLIST';

export interface SyncQueueItem {
  id: string;
  tag: 'lar-sync-queue';
  action: SyncQueueAction;
  summary: string;
  actorName: string;
  createdAt: string;
  status: 'in_coda' | 'sincronizzato';
}

export interface LocalizedText {
  it: string;
  en: string;
  de: string;
  fr: string;
}

export interface MenuDish {
  id: string;
  agriturismoId: string;
  course: 'antipasto' | 'primo' | 'secondo' | 'dolce';
  title: LocalizedText;
  description: LocalizedText;
  priceEur: number;
  allergens: AllergenTag[];
  suggestedWineId: string;
}

export interface ProductPassport {
  lotCode: string;
  agriturismoId: string;
  agriturismoName: string;
  productName: string;
  category: 'Vino' | 'Olio' | 'Caseario' | 'Miele & Conserve' | 'Farine';
  originParcel: string;
  harvestDate: string;
  sustainabilityScore: string;
  co2SavedLabel: string;
  certifications: string[];
  priceEur: number;
  unitLabel: string;
  story: string;
}

export interface TableProductOrder {
  id: string;
  agriturismoName: string;
  tableNumber: string;
  lotCode: string;
  productName: string;
  quantity: number;
  totalEur: number;
  cashbackEarnedEur: number;
  createdAt: string;
  synced: boolean;
}

export type AdoptionKind = 'Filare' | 'Alveare' | 'Albero';

export interface AdoptableProject {
  id: string;
  kind: AdoptionKind;
  agriturismoId: string;
  agriturismoName: string;
  title: string;
  annualContributionEur: number;
  rewardIncluded: string;
  availableUnits: number;
  description: string;
}

export interface UserAdoption {
  id: string;
  certificateCode: string;
  kind: AdoptionKind;
  agriturismoId: string;
  agriturismoName: string;
  adopterName: string;
  dedication: string;
  annualContributionEur: number;
  rewardIncluded: string;
  createdAt: string;
  synced: boolean;
}

export interface FarmEvent {
  id: string;
  agriturismoId: string;
  agriturismoName: string;
  title: string;
  dateLabel: string;
  category: 'Fattoria Didattica' | 'Degustazione' | 'Raccolta Stagionale';
  seatsLeft: number;
  priceEur: number;
}

export interface LuggageTransferRequest {
  id: string;
  fromAgriturismo: string;
  toAgriturismo: string;
  travelerName: string;
  transferDate: string;
  bagsCount: number;
  routeName: string;
  status: 'prenotato' | 'in_viaggio' | 'consegnato';
  createdAt: string;
  synced: boolean;
}

export interface GiftCard {
  id: string;
  code: string;
  amountEur: number;
  remainingEur: number;
  recipientName: string;
  senderName: string;
  message: string;
  agriturismoId?: string;
  agriturismoName?: string;
  province?: string;
  region?: string;
  createdAt: string;
  synced: boolean;
}

export interface FidelityMovement {
  id: string;
  label: string;
  amountEur: number;
  kind: 'accredito' | 'utilizzo';
  createdAt: string;
}

export interface FidelityWallet {
  passportCode: string;
  holderName: string;
  balanceEur: number;
  tierLabel: string;
  movements: FidelityMovement[];
}

export type ReviewPlatform = 'Google' | 'Booking' | 'TripAdvisor';

export interface GuestReview {
  id: string;
  platform: ReviewPlatform;
  authorName: string;
  rating: number;
  dateLabel: string;
  text: string;
  replyDraft?: string;
}

export interface DynamicPricingSuggestion {
  seasonLabel: string;
  recommendedNightlyEur: number;
  workationWeekdayEur: number;
  minStayNights: number;
  occupancyTargetPct: number;
  rationale: string;
}

export interface InstitutionalGuestRecord {
  id: string;
  agriturismoId: string;
  agriturismoName: string;
  istatStructureCode: string;
  surname: string;
  firstName: string;
  gender: 'M' | 'F';
  birthDate: string;
  birthPlace: string;
  birthMunicipalityCode?: string;
  birthProvinceCode?: string;
  birthCountryCode?: string;
  residence?: string;
  citizenship: string;
  citizenshipCode?: string;
  documentType: string;
  documentNumber: string;
  issuingAuthority: string;
  issuingPlaceCode?: string;
  arrivalDate: string;
  nightsCount: number;
  guestKindCode: '16' | '17' | '18' | '19' | '20';
  createdAt: string;
  synced: boolean;
}

export interface InstitutionalCodeEntry {
  code: string;
  label: string;
  province?: string;
  extra?: string;
}

export interface InstitutionalCodeTables {
  comuni: InstitutionalCodeEntry[];
  stati: InstitutionalCodeEntry[];
  documenti: InstitutionalCodeEntry[];
  alloggiati: InstitutionalCodeEntry[];
  tipiAlloggio: InstitutionalCodeEntry[];
  importedAt?: string;
  sourceNote?: string;
}

export type ShiftArea =
  | 'Accoglienza & Check-in'
  | 'Cantina & Degustazioni'
  | 'Campagna & Orto'
  | 'Cucina & Colazioni'
  | 'Pulizie & Camere';

export interface StaffShift {
  id: string;
  agriturismoId: string;
  staffName: string;
  area: ShiftArea;
  date: string;
  startTime: string;
  endTime: string;
  notes: string;
  status: 'programmato' | 'completato';
  synced: boolean;
}

export type AcademyTopic = 'Accoglienza' | 'Lingue' | 'Sicurezza' | 'ISO' | 'NIS2';

export interface AcademyQuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface AcademyManualSection {
  heading: string;
  roleFocus: string;
  content: string;
}

export interface AcademyCourse {
  id: string;
  topic: AcademyTopic;
  title: string;
  targetRoles?: string[];
  durationMinutes: number;
  summary: string;
  keyPoints: string[];
  manualSections?: AcademyManualSection[];
  fallbackQuiz: AcademyQuizQuestion[];
}

export interface AcademyCompletion {
  courseId: string;
  score: number;
  total: number;
  completedAt: string;
}

export type PrevalenceSourceCategory = 'autoprodotto' | 'soci_lar_dop_igp' | 'terzi';

export interface PrevalenceEntry {
  id: string;
  agriturismoId: string;
  agriturismoName: string;
  date: string;
  ingredientName: string;
  sourceCategory: PrevalenceSourceCategory;
  supplierOrLot: string;
  dopIgpLabel?: string;
  quantityKg: number;
  valueEur: number;
  synced: boolean;
}

export type IsoStandardCode =
  | 'ISO_21401'
  | 'ISO_22000'
  | 'ISO_9001'
  | 'ISO_14001'
  | 'ISO_22005'
  | 'ISO_45001';

export type AuditCheckStatus = 'conforme' | 'parziale' | 'non_conforme';

export interface IsoChecklistItem {
  id: string;
  standard: IsoStandardCode;
  clause: string;
  requirement: string;
  evidenceHint: string;
  status: AuditCheckStatus;
  linkedToCircularEconomy?: boolean;
  notes?: string;
}

export interface IsoAuditAiReport {
  standard: IsoStandardCode;
  complianceScorePct: number;
  certificationReadiness:
    | 'Pronto per Audit Ente Terzo'
    | 'Azioni Correttive Richieste'
    | 'Non Conforme';
  strengths: string[];
  correctiveActions: {
    priority: 'Alta' | 'Media' | 'Bassa';
    action: string;
    ownerRole: string;
  }[];
  manualDraftTitle: string;
  manualDraftSections: {
    heading: string;
    content: string;
  }[];
}

export interface IsoAuditRecord {
  id: string;
  agriturismoId: string;
  agriturismoName: string;
  standard: IsoStandardCode;
  scorePct: number;
  readinessLabel: string;
  auditedAt: string;
  auditorName: string;
  reportJson: IsoAuditAiReport;
  synced: boolean;
}

export type CircularStreamType =
  | 'olio_esausto'
  | 'scarti_organici'
  | 'vinacce_fecce'
  | 'siero_caseificio'
  | 'potature_vetro';

export type CircularDestination =
  | 'scambio_socio_lar'
  | 'compostaggio_interno'
  | 'consorzio_recupero';

export interface CircularWasteEntry {
  id: string;
  agriturismoId: string;
  agriturismoName: string;
  streamType: CircularStreamType;
  materialLabel: string;
  cerCode: string;
  quantityKg: number;
  destination: CircularDestination;
  partnerName: string;
  co2SavedKg: number;
  iso21401ContributionPoints: number;
  recordedAt: string;
  status: 'disponibile' | 'prenotato_socio' | 'conferito';
  synced: boolean;
}

export type EnergyUtilityType = 'Elettricità' | 'Gas' | 'Acqua' | 'Altro';

export interface EnergyReading {
  id: string;
  agriturismoId: string;
  agriturismoName: string;
  podCode: string;
  monthLabel: string;
  utilityType?: EnergyUtilityType;
  consumptionUnit?: 'kWh' | 'Smc' | 'mc';
  kwhConsumed: number;
  kwhProducedSolar: number;
  kwhSharedCer: number;
  billTotalEur: number;
  peakAlert: boolean;
  peakNote: string;
  recordedAt: string;
  synced: boolean;
}

export interface EnergyBillAnalysis {
  detectedAnomaly: boolean;
  severity: 'normale' | 'attenzione' | 'critico';
  suspectedCause: string;
  estimatedAnnualSavingEur: number;
  cerPotentialKwhYear: number;
  recommendations: string[];
}

export interface GrantOpportunity {
  id: string;
  code: string;
  program: string;
  title: string;
  focusArea: 'Energia & CER' | 'Enoturismo & Ospitalità' | 'Transizione Ecologica' | 'Qualità & Digitale';
  aidIntensityPct: number;
  maxGrantEur: number;
  deadlineLabel: string;
  region?: string;
  eligibleProvinces: string[];
  eligibleCities?: string[];
  summary: string;
  published?: boolean;
  staffNote?: string;
  updatedAt?: string;
}

export interface GrantMatchResult {
  grantId: string;
  grantTitle: string;
  compatibilityPct: number;
  estimatedNonRepayableEur: number;
  eligibilityReasons: string[];
  missingRequirements: string[];
  nextAction: string;
}

export interface SavedGrantDossier {
  id: string;
  grantId: string;
  grantTitle: string;
  agriturismoId: string;
  agriturismoName: string;
  compatibilityPct: number;
  estimatedGrantEur: number;
  status: 'in_preparazione' | 'inviato';
  createdAt: string;
  synced: boolean;
}

export type ArpaeAlertLevel = 'verde' | 'gialla' | 'arancione' | 'rossa';

export interface ArpaeWeatherAlert {
  id: string;
  province: EmiliaProvince;
  basinLabel: string;
  level: ArpaeAlertLevel;
  phenomenon: string;
  validWindow: string;
  tempMinMax: string;
  rainMmForecast: number;
  windKmhMax: number;
  bulletinCode: string;
  advisorySummary: string;
}

export interface DamagePhotoRecord {
  id: string;
  agriturismoId: string;
  agriturismoName: string;
  eventType: 'Grandine' | 'Vento forte' | 'Allagamento' | 'Gelata';
  assetAffected: string;
  latitude: number;
  longitude: number;
  gpsAccuracyLabel: string;
  capturedAt: string;
  timestampDisplay: string;
  sha256Fingerprint: string;
  photoDataUrl: string | null;
  notes: string;
  authorName: string;
  synced: boolean;
}

export type SurplusListingType = 'eccedenza' | 'urgenza';

export type SurplusCategory =
  | 'Ortofrutta'
  | 'Latticini & Freschi'
  | 'Farine & Dispensa'
  | 'Cantina & Imballi';

export interface SurplusUrgencyListing {
  id: string;
  listingType: SurplusListingType;
  agriturismoId: string;
  agriturismoName: string;
  province: string;
  productName: string;
  category: SurplusCategory;
  quantity: number;
  unit: string;
  expiryDate: string;
  pickupWindow: string;
  notes: string;
  status: 'aperto' | 'prenotato' | 'completato';
  claimedByStructure?: string;
  createdAt: string;
  synced: boolean;
}

export interface QuantumRoutePlan {
  id: string;
  depotName: string;
  orderedStops: string[];
  totalDistanceKm: number;
  baselineDistanceKm: number;
  quboEnergy: number;
  iterations: number;
  createdAt: string;
  synced: boolean;
}

export type MaintenanceAssetCategory = 'Mezzo Agricolo' | 'Impianto Cantina' | 'Energia & FV' | 'Ospitalità & E-Bike';

export interface MaintenanceScheduleItem {
  id: string;
  agriturismoId: string;
  agriturismoName: string;
  assetName: string;
  category: MaintenanceAssetCategory;
  dueDate: string;
  intervalMonths: number;
  meterReading: string;
  lastCompletedAt: string;
  notes: string;
  synced: boolean;
}

export interface SharedEquipmentItem {
  id: string;
  ownerAgriturismoId: string;
  ownerAgriturismoName: string;
  province: string;
  name: string;
  category: string;
  specs: string;
  available: boolean;
}

export interface EquipmentBooking {
  id: string;
  equipmentId: string;
  equipmentName: string;
  ownerAgriturismoName: string;
  borrowerAgriturismoName: string;
  startDate: string;
  endDate: string;
  purpose: string;
  status: 'prenotata' | 'restituita';
  createdAt: string;
  synced: boolean;
}

export type Nis2ControlStatus = 'conforme' | 'parziale' | 'non_conforme';

export interface Nis2ChecklistItem {
  id: string;
  articleRef: string;
  domain: string;
  requirement: string;
  evidenceHint: string;
  status: Nis2ControlStatus;
  notes?: string;
}

export type IctSupplierStatus = 'operativo' | 'attenzione' | 'incidente_attivo';

export interface IctSupplierRecord {
  id: string;
  name: string;
  serviceCategory: string;
  agriturismoScope: string;
  criticality: 'alta' | 'media';
  iso27001Certified: boolean;
  mfaEnforced: boolean;
  lastAuditDate: string;
  status: IctSupplierStatus;
  contactEmail: string;
}

export type Nis2IncidentSeverity = 'bassa' | 'media' | 'alta' | 'critica';

export interface Nis2IncidentRecord {
  id: string;
  title: string;
  category:
    | 'Accesso non autorizzato'
    | 'Ransomware / Cifratura'
    | 'Compromissione Fornitore ICT'
    | 'Anomalia Smart-Lock / IoT';
  agriturismoName: string;
  severity: Nis2IncidentSeverity;
  detectedAt: string;
  earlyWarningSentAt?: string;
  fullReportSentAt?: string;
  completedSteps: string[];
  csirtDraft: string;
  status: 'aperto' | 'allerta_24h_inviata' | 'notifica_72h_completata';
  synced: boolean;
}

export type EncryptedDocCategory =
  | 'Listino'
  | 'Contratto'
  | 'Documento ISO'
  | 'Verbale Direttivo';

export interface EncryptedVaultDocument {
  id: string;
  title: string;
  category: EncryptedDocCategory;
  agriturismoName: string;
  algorithm: 'AES-GCM-256';
  pqcHybridMode: 'ECDH-P256 + Mock ML-KEM-768 / ML-DSA-65';
  ivBase64: string;
  ciphertextBase64: string;
  sha256Digest: string;
  keyFingerprint: string;
  createdBy: string;
  createdAt: string;
  synced: boolean;
}

export interface SecureVaultMessage {
  id: string;
  senderName: string;
  senderRole: UserRole;
  structureId: string;
  content: string;
  createdAt: string;
  expiresAt: string;
  ttlSeconds: number;
}

export type EmergencyScenarioId =
  | 'haccp_blackout'
  | 'ospiti'
  | 'meteo_arpae'
  | 'cyber_nis2'
  | 'incendio_fumo'
  | 'allergene_tossinfezione'
  | 'infortunio_agricolo'
  | 'guasto_idrico_gas';

export type AiDecisionStatus = 'approved' | 'edited' | 'rejected';

export interface AiDecisionAuditRecord {
  id: string;
  aiOutputId: string;
  module: string;
  prompt: string;
  originalOutput: string;
  decision: AiDecisionStatus;
  finalOutput: string | null;
  reviewerName: string;
  reviewerRole: UserRole;
  decidedAt: string;
  synced: boolean;
}

export type CopilotDocTopicType = 'agriturismo' | 'evento';

export interface CopilotKnowledgeDoc {
  id: string;
  topicType: CopilotDocTopicType;
  targetName: string;
  title: string;
  content: string;
  updatedBy: string;
  updatedAt: string;
}

export type LegalSectionCategory = 'GDPR' | 'AI_ACT' | 'SUPERVISIONE' | 'NIS2';

export interface LegalComplianceSection {
  id: string;
  category: LegalSectionCategory;
  referenceBadge: string;
  title: string;
  body: string;
  updatedAt: string;
  updatedBy: string;
}

export interface LarAppState {
  agriturismi: Agriturismo[];
  bookings: BookingRequest[];
  fieldLogs: FieldLogEntry[];
  exchanges: NetworkExchange[];
  syncQueue: SyncQueueItem[];
  tableOrders: TableProductOrder[];
  adoptions: UserAdoption[];
  luggageTransfers: LuggageTransferRequest[];
  giftCards: GiftCard[];
  fidelity: FidelityWallet;
  bookedEventIds: string[];
  reviews: GuestReview[];
  institutionalRecords: InstitutionalGuestRecord[];
  staffShifts: StaffShift[];
  academyCompletions: AcademyCompletion[];
  prevalenceEntries: PrevalenceEntry[];
  isoChecklist: IsoChecklistItem[];
  isoAudits: IsoAuditRecord[];
  circularEntries: CircularWasteEntry[];
  energyReadings: EnergyReading[];
  grantDossiers: SavedGrantDossier[];
  damagePhotos: DamagePhotoRecord[];
  surplusListings: SurplusUrgencyListing[];
  quantumRoutes: QuantumRoutePlan[];
  maintenanceItems: MaintenanceScheduleItem[];
  equipmentBookings: EquipmentBooking[];
  nis2Checklist: Nis2ChecklistItem[];
  ictSuppliers: IctSupplierRecord[];
  nis2Incidents: Nis2IncidentRecord[];
  encryptedDocs: EncryptedVaultDocument[];
  secureVaultMessages: SecureVaultMessage[];
  emergencyCheckedIds: string[];
  aiDecisionAudits: AiDecisionAuditRecord[];
  copilotDocs: CopilotKnowledgeDoc[];
  legalSections: LegalComplianceSection[];
  grants: GrantOpportunity[];
  adoptableProjects: AdoptableProject[];
  farmEvents: FarmEvent[];
  customAcademyCourses?: AcademyCourse[];
  institutionalCodeTables?: InstitutionalCodeTables;
  legalLastCheckedAt?: string;
  nis2LastRuleCheckAt?: string;
  nis2RuleCheckSummary?: string;
  isoLastRuleCheckAt?: string;
  isoRuleCheckSummary?: string;
  grantsLastRefreshedAt?: string;
}
