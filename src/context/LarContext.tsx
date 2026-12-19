import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEMO_PROFILES, INITIAL_APP_STATE } from '../data/seedData';
import { apiFetchJson, publicFetchJson } from '../services/apiClient';
import {
  createSyncQueueItem,
  loadActiveProfile,
  loadAppState,
  loadSimulatedOffline,
  persistQueueMirrorToIndexedDB,
  registerBackgroundSyncTag,
  saveActiveProfile,
  saveAppState,
  saveCustomOwnerProfile,
  saveSimulatedOffline,
} from '../services/storageService';
import type {
  AcademyCompletion,
  AcademyCourse,
  AcademyManualSection,
  AcademyQuizQuestion,
  AcademyTopic,
  AdoptableProject,
  AdoptionKind,
  Agriturismo,
  AgriturismoStatus,
  AiDecisionAuditRecord,
  AiDecisionStatus,
  AuditCheckStatus,
  BookingKind,
  BookingRequest,
  BookingStatus,
  CircularDestination,
  CircularStreamType,
  CircularWasteEntry,
  CopilotDocTopicType,
  CopilotKnowledgeDoc,
  DamagePhotoRecord,
  DemoProfile,
  EmiliaProvince,
  EncryptedDocCategory,
  EncryptedVaultDocument,
  EnergyReading,
  EnergyUtilityType,
  EquipmentBooking,
  ExchangeStatus,
  FarmEvent,
  FieldLogCategory,
  FieldLogEntry,
  GiftCard,
  GrantOpportunity,
  IctSupplierRecord,
  IctSupplierStatus,
  InstitutionalCodeTables,
  InstitutionalGuestRecord,
  IsoAuditAiReport,
  IsoAuditRecord,
  IsoChecklistItem,
  IsoStandardCode,
  LarAppState,
  LegalComplianceSection,
  LegalSectionCategory,
  LuggageTransferRequest,
  MaintenanceAssetCategory,
  MaintenanceScheduleItem,
  NetworkExchange,
  Nis2ChecklistItem,
  Nis2ControlStatus,
  Nis2IncidentRecord,
  Nis2IncidentSeverity,
  PrevalenceEntry,
  PrevalenceSourceCategory,
  QuantumRoutePlan,
  SavedGrantDossier,
  SecureVaultMessage,
  ShiftArea,
  StaffShift,
  SurplusCategory,
  SurplusListingType,
  SurplusUrgencyListing,
  SyncQueueAction,
  SyncQueueItem,
  TableProductOrder,
  UserAdoption,
} from '../types/lar';
import { useAuth } from './AuthContext';

interface NewBookingInput {
  kind?: BookingKind;
  agriturismoId: string;
  guestName: string;
  guestEmail: string;
  guestPhone?: string;
  checkIn: string;
  checkOut: string;
  guestsCount: number;
  experienceSelected: string;
  useFidelityCashback?: boolean;
  initialStatus?: BookingStatus;
}

interface NewFieldLogInput {
  agriturismoId: string;
  category: FieldLogCategory;
  title: string;
  quantityLabel: string;
  notes: string;
  scheduledDate?: string;
}

interface NewExchangeInput {
  fromAgriturismo: string;
  toAgriturismo: string;
  product: string;
  quantity: number;
  unit: string;
  estimatedValueEur: number;
}

interface NewAgriturismoInput {
  name: string;
  region?: string;
  province: Agriturismo['province'];
  municipality: string;
  ownerName: string;
  roomsTotal: number;
  annualFeeEur: number;
  pricePerNightEur: number;
  description: string;
}

interface NewTableOrderInput {
  agriturismoName: string;
  tableNumber: string;
  lotCode: string;
  productName: string;
  unitPriceEur: number;
  quantity: number;
}

interface NewAdoptionInput {
  kind: AdoptionKind;
  agriturismoId: string;
  adopterName: string;
  dedication: string;
  annualContributionEur?: number;
  rewardIncluded?: string;
}

interface NewAdoptableProjectInput {
  kind: AdoptionKind;
  agriturismoId: string;
  title: string;
  annualContributionEur: number;
  rewardIncluded: string;
  availableUnits: number;
  description: string;
}

interface NewFarmEventInput {
  agriturismoId: string;
  title: string;
  dateLabel: string;
  category: FarmEvent['category'];
  seatsLeft: number;
  priceEur: number;
}

interface NewGrantInput {
  code: string;
  program: string;
  title: string;
  focusArea: GrantOpportunity['focusArea'];
  aidIntensityPct: number;
  maxGrantEur: number;
  deadlineLabel: string;
  eligibleProvinces: EmiliaProvince[];
  summary: string;
  staffNote?: string;
}

interface NewLuggageTransferInput {
  fromAgriturismo: string;
  toAgriturismo: string;
  travelerName: string;
  transferDate: string;
  bagsCount: number;
  routeName: string;
}

interface NewGiftCardInput {
  amountEur: number;
  recipientName: string;
  senderName: string;
  message: string;
  agriturismoId?: string;
}

interface NewInstitutionalRecordInput {
  agriturismoId: string;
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
}

interface NewStaffShiftInput {
  agriturismoId: string;
  staffName: string;
  area: ShiftArea;
  date: string;
  startTime: string;
  endTime: string;
  notes: string;
}

interface NewPrevalenceEntryInput {
  agriturismoId: string;
  date: string;
  ingredientName: string;
  sourceCategory: PrevalenceSourceCategory;
  supplierOrLot: string;
  dopIgpLabel?: string;
  quantityKg: number;
  valueEur: number;
}

interface NewIsoAuditInput {
  agriturismoId: string;
  standard: IsoStandardCode;
  reportJson: IsoAuditAiReport;
}

interface NewCircularEntryInput {
  agriturismoId: string;
  streamType: CircularStreamType;
  materialLabel: string;
  cerCode: string;
  quantityKg: number;
  destination: CircularDestination;
  partnerName: string;
}

interface NewEnergyReadingInput {
  agriturismoId: string;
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
}

interface NewGrantDossierInput {
  grantId: string;
  grantTitle: string;
  agriturismoId: string;
  compatibilityPct: number;
  estimatedGrantEur: number;
}

interface NewDamagePhotoInput {
  agriturismoId: string;
  eventType: DamagePhotoRecord['eventType'];
  assetAffected: string;
  latitude: number;
  longitude: number;
  gpsAccuracyLabel: string;
  sha256Fingerprint: string;
  photoDataUrl: string | null;
  notes: string;
}

interface NewSurplusListingInput {
  listingType: SurplusListingType;
  agriturismoId: string;
  productName: string;
  category: SurplusCategory;
  quantity: number;
  unit: string;
  expiryDate: string;
  pickupWindow: string;
  notes: string;
}

interface NewQuantumRouteInput {
  depotName: string;
  orderedStops: string[];
  totalDistanceKm: number;
  baselineDistanceKm: number;
  quboEnergy: number;
  iterations: number;
}

interface NewMaintenanceItemInput {
  agriturismoId: string;
  assetName: string;
  category: MaintenanceAssetCategory;
  dueDate: string;
  intervalMonths: number;
  meterReading: string;
  notes: string;
}

interface NewEquipmentBookingInput {
  equipmentId: string;
  equipmentName: string;
  ownerAgriturismoName: string;
  borrowerAgriturismoName: string;
  startDate: string;
  endDate: string;
  purpose: string;
}

interface NewIctSupplierInput {
  name: string;
  serviceCategory: string;
  agriturismoScope: string;
  criticality: 'alta' | 'media';
  iso27001Certified: boolean;
  mfaEnforced: boolean;
  contactEmail: string;
}

interface NewNis2IncidentInput {
  title: string;
  category: Nis2IncidentRecord['category'];
  agriturismoName: string;
  severity: Nis2IncidentSeverity;
}

interface NewEncryptedDocInput {
  title: string;
  category: EncryptedDocCategory;
  agriturismoName: string;
  ivBase64: string;
  ciphertextBase64: string;
  sha256Digest: string;
  keyFingerprint: string;
}

interface RecordAiDecisionInput {
  aiOutputId?: string;
  module: string;
  prompt: string;
  originalOutput: string;
  decision: AiDecisionStatus;
  finalOutput: string | null;
}

interface RegisterOwnerInput {
  fullName: string;
  email: string;
  password?: string;
  structures: Array<{
    name: string;
    region?: string;
    province: string;
    municipality: string;
    roomsTotal: number;
    pricePerNightEur: number;
    description: string;
  }>;
  demoOnly?: boolean;
}

interface StructureStorefrontUpdates {
  name?: string;
  region?: string;
  province?: string;
  municipality?: string;
  roomsTotal?: number;
  certifications?: string[];
  ebikeCharging?: boolean;
  luggageTransferHub?: boolean;
  workation?: Agriturismo['workation'];
  imageUrl?: string | null;
  description?: string;
  ragNotes?: string;
  specialties?: string[];
  experiences?: string[];
  allergenOptions?: string[];
  pricePerNightEur?: number;
}

interface LarContextValue {
  activeProfile: DemoProfile;
  ownedStructures: Agriturismo[];
  canEditStructure: (agriturismoId: string) => boolean;
  switchProfile: (profileId: string) => void;
  registerOwnerAccount: (input: RegisterOwnerInput) => Promise<{ ok: boolean; message: string }>;
  appState: LarAppState;
  browserOnline: boolean;
  simulatedOffline: boolean;
  isOnline: boolean;
  toggleSimulatedOffline: () => void;
  pendingSyncItems: SyncQueueItem[];
  lastSyncAt: string | null;
  persistenceNotice: string | null;
  syncNow: () => void;
  recordAiDecision: (input: RecordAiDecisionInput) => Promise<AiDecisionAuditRecord>;
  createBooking: (input: NewBookingInput) => BookingRequest;
  updateBookingStatus: (bookingId: string, status: BookingStatus) => void;
  requestGuestCheckIn: (bookingId: string, documentType: string, documentNumber: string) => void;
  generateSmartLockPin: (bookingId: string) => { pin: string; expiresAt: string } | null;
  createTableOrder: (input: NewTableOrderInput) => TableProductOrder;
  createAdoption: (input: NewAdoptionInput) => UserAdoption;
  bookFarmEvent: (eventId: string) => void;
  createLuggageTransfer: (input: NewLuggageTransferInput) => LuggageTransferRequest;
  issueGiftCard: (input: NewGiftCardInput) => GiftCard;
  redeemGiftCardToFidelity: (code: string) => { ok: boolean; message: string };
  addFieldLog: (input: NewFieldLogInput) => FieldLogEntry;
  toggleFieldLogCompletion: (logId: string) => void;
  createExchange: (input: NewExchangeInput) => NetworkExchange;
  advanceExchangeStatus: (exchangeId: string, status: ExchangeStatus) => void;
  updateAgriturismoStatus: (agriturismoId: string, status: AgriturismoStatus, feePaid?: boolean) => void;
  updateAgriturismoRag: (agriturismoId: string, updates: StructureStorefrontUpdates) => void;
  addAgriturismo: (input: NewAgriturismoInput) => Agriturismo;
  saveReviewReply: (reviewId: string, replyDraft: string) => void;
  addInstitutionalRecord: (input: NewInstitutionalRecordInput) => InstitutionalGuestRecord;
  updateInstitutionalCodeTables: (tables: InstitutionalCodeTables) => void;
  addStaffShift: (input: NewStaffShiftInput) => StaffShift;
  toggleStaffShiftStatus: (shiftId: string) => void;
  recordAcademyCompletion: (courseId: string, score: number, total: number) => void;
  addPrevalenceEntry: (input: NewPrevalenceEntryInput) => PrevalenceEntry;
  updateIsoChecklistItem: (itemId: string, status: AuditCheckStatus, notes?: string) => void;
  saveIsoAuditRecord: (input: NewIsoAuditInput) => IsoAuditRecord;
  addCircularWasteEntry: (input: NewCircularEntryInput) => CircularWasteEntry;
  updateCircularEntryStatus: (
    entryId: string,
    status: CircularWasteEntry['status'],
    partnerName?: string
  ) => void;
  addEnergyReading: (input: NewEnergyReadingInput) => EnergyReading;
  saveGrantDossier: (input: NewGrantDossierInput) => SavedGrantDossier;
  addGrantOpportunity: (input: NewGrantInput) => GrantOpportunity;
  toggleGrantPublished: (grantId: string) => void;
  addAdoptableProject: (input: NewAdoptableProjectInput) => AdoptableProject;
  addFarmEvent: (input: NewFarmEventInput) => FarmEvent;
  addDamagePhotoRecord: (input: NewDamagePhotoInput) => DamagePhotoRecord;
  addSurplusListing: (input: NewSurplusListingInput) => SurplusUrgencyListing;
  updateSurplusStatus: (
    listingId: string,
    status: SurplusUrgencyListing['status'],
    claimedByStructure?: string
  ) => void;
  saveQuantumRoutePlan: (input: NewQuantumRouteInput) => QuantumRoutePlan;
  addMaintenanceItem: (input: NewMaintenanceItemInput) => MaintenanceScheduleItem;
  completeMaintenanceItem: (itemId: string) => void;
  bookSharedEquipment: (input: NewEquipmentBookingInput) => EquipmentBooking;
  toggleEquipmentBookingStatus: (bookingId: string) => void;
  updateNis2ChecklistStatus: (itemId: string, status: Nis2ControlStatus, notes?: string) => void;
  updateIctSupplierStatus: (supplierId: string, status: IctSupplierStatus) => void;
  addIctSupplier: (input: NewIctSupplierInput) => IctSupplierRecord;
  createNis2Incident: (input: NewNis2IncidentInput) => Nis2IncidentRecord;
  toggleNis2IncidentStep: (incidentId: string, stepId: string) => void;
  updateNis2IncidentDraft: (
    incidentId: string,
    csirtDraft: string,
    status?: Nis2IncidentRecord['status']
  ) => void;
  addEncryptedDocument: (input: NewEncryptedDocInput) => EncryptedVaultDocument;
  deleteEncryptedDocument: (docId: string) => void;
  addSecureVaultMessage: (content: string, ttlSeconds: number) => SecureVaultMessage;
  purgeExpiredVaultMessages: () => void;
  toggleEmergencyStep: (stepId: string) => void;
  resetEmergencyChecklist: () => void;
  addCopilotDoc: (input: {
    topicType: CopilotDocTopicType;
    targetName: string;
    title: string;
    content: string;
  }) => CopilotKnowledgeDoc;
  deleteCopilotDoc: (docId: string) => void;
  upsertLegalSection: (input: {
    id?: string;
    category: LegalSectionCategory;
    referenceBadge: string;
    title: string;
    body: string;
  }) => LegalComplianceSection;
  deleteLegalSection: (sectionId: string) => void;
  markLegalChecked: (timestampIso: string) => void;
  addNis2ChecklistItem: (input: {
    articleRef: string;
    domain: string;
    requirement: string;
    evidenceHint: string;
  }) => Nis2ChecklistItem;
  markNis2RuleChecked: (summary: string) => void;
  addAcademyCourse: (input: {
    topic: AcademyTopic;
    title: string;
    targetRoles?: string[];
    durationMinutes: number;
    summary: string;
    keyPoints: string[];
    manualSections: AcademyManualSection[];
    fallbackQuiz?: AcademyQuizQuestion[];
  }) => AcademyCourse;
  markIsoRuleChecked: (summary: string, extraItems?: IsoChecklistItem[]) => void;
  refreshGrantsCatalog: (incomingGrants?: GrantOpportunity[]) => void;
  resetDemoData: () => void;
}

const LarContext = createContext<LarContextValue | null>(null);

export const LarProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, authMode, registerAccount } = useAuth();
  const [activeProfile, setActiveProfile] = useState<DemoProfile>(() => loadActiveProfile());
  const [appState, setAppState] = useState<LarAppState>(() => loadAppState());
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [simulatedOffline, setSimulatedOffline] = useState<boolean>(() => loadSimulatedOffline());
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [persistenceNotice, setPersistenceNotice] = useState<string | null>(null);

  const isOnline = browserOnline && !simulatedOffline;

  useEffect(() => {
    if (!isOnline) {
      setPersistenceNotice('Dati locali (offline) — sincronizzazione in coda');
    }
  }, [isOnline]);

  useEffect(() => {
    if (!isOnline) return;
    let cancelled = false;
    void (async () => {
      const structRes = await publicFetchJson<
        Array<{
          id: string;
          dbId?: string;
          name: string;
          region?: string;
          province: Agriturismo['province'];
          municipality: string;
          ownerName: string;
          ownerUserId?: string;
          status: AgriturismoStatus;
          roomsTotal: number;
          pricePerNightEur: number;
          certifications: string[];
          specialties: string[];
          experiences: string[];
          allergenOptions: string[];
          ebikeCharging: boolean;
          luggageTransferHub: boolean;
          workation: Partial<Agriturismo['workation']>;
          description: string;
          ragNotes?: string;
          imageUrl: string | null;
        }>
      >('/api/public/structures');
      if (cancelled || !structRes.ok || !Array.isArray(structRes.data) || structRes.data.length === 0) {
        return;
      }
      setAppState((prev) => {
        const byId = new Map(structRes.data!.map((s) => [s.id, s]));
        const byDbId = new Map(structRes.data!.filter((s) => s.dbId).map((s) => [s.dbId!, s]));
        const merged = prev.agriturismi.map((existing) => {
          const remote = byId.get(existing.id) ?? byDbId.get(existing.id);
          if (!remote) return existing;
          return {
            ...existing,
            name: remote.name || existing.name,
            region: remote.region || existing.region,
            province: remote.province || existing.province,
            municipality: remote.municipality || existing.municipality,
            ownerName: remote.ownerName || existing.ownerName,
            ownerUserId: remote.ownerUserId ?? existing.ownerUserId,
            roomsTotal: remote.roomsTotal || existing.roomsTotal,
            status: remote.status || existing.status,
            certifications:
              remote.certifications && remote.certifications.length > 0
                ? remote.certifications
                : existing.certifications,
            ebikeCharging:
              typeof remote.ebikeCharging === 'boolean' ? remote.ebikeCharging : existing.ebikeCharging,
            luggageTransferHub:
              typeof remote.luggageTransferHub === 'boolean'
                ? remote.luggageTransferHub
                : existing.luggageTransferHub,
            workation:
              remote.workation && Object.keys(remote.workation).length > 0
                ? { ...existing.workation, ...remote.workation }
                : existing.workation,
            imageUrl: remote.imageUrl !== undefined ? remote.imageUrl : existing.imageUrl,
            description: remote.description || existing.description,
            ragNotes: remote.ragNotes ?? existing.ragNotes,
            specialties:
              remote.specialties && remote.specialties.length > 0
                ? remote.specialties
                : existing.specialties,
            experiences:
              remote.experiences && remote.experiences.length > 0
                ? remote.experiences
                : existing.experiences,
            allergenOptions:
              remote.allergenOptions && remote.allergenOptions.length > 0
                ? remote.allergenOptions
                : existing.allergenOptions,
            pricePerNightEur: remote.pricePerNightEur || existing.pricePerNightEur,
          };
        });
        const existingIds = new Set(merged.map((m) => m.id));
        for (const remote of structRes.data!) {
          if (!existingIds.has(remote.id) && !(remote.dbId && existingIds.has(remote.dbId))) {
            merged.push({
              id: remote.id,
              name: remote.name,
              region: remote.region,
              province: remote.province,
              municipality: remote.municipality,
              ownerName: remote.ownerName || 'Associato L.A.R.',
              ownerUserId: remote.ownerUserId,
              roomsTotal: remote.roomsTotal || 6,
              roomsOccupied: 0,
              status: remote.status || 'attivo',
              annualFeeEur: 650,
              feePaid: true,
              monthlyRevenueEur: 0,
              certifications: remote.certifications,
              specialties: remote.specialties,
              experiences: remote.experiences,
              allergenOptions: remote.allergenOptions,
              pricePerNightEur: remote.pricePerNightEur || 110,
              tableBookingAvailable: true,
              ebikeCharging: remote.ebikeCharging,
              luggageTransferHub: remote.luggageTransferHub,
              workation: {
                enabled: Boolean(remote.workation?.enabled),
                downloadMbps: remote.workation?.downloadMbps ?? 50,
                uploadMbps: remote.workation?.uploadMbps ?? 15,
                pingMs: remote.workation?.pingMs ?? 25,
                vineyardDesks: remote.workation?.vineyardDesks ?? 2,
                weekdayPriceEur: remote.workation?.weekdayPriceEur ?? 85,
                quietZoneLabel: remote.workation?.quietZoneLabel ?? 'Sala rurale',
              },
              description: remote.description,
              ragNotes: remote.ragNotes ?? '',
              imageUrl: remote.imageUrl,
            });
          }
        }
        return { ...prev, agriturismi: merged };
      });

      const docsRes = await publicFetchJson<CopilotKnowledgeDoc[]>('/api/public/copilot-docs');
      if (!cancelled && docsRes.ok && Array.isArray(docsRes.data) && docsRes.data.length > 0) {
        setAppState((prev) => {
          const remoteIds = new Set(docsRes.data!.map((d) => d.id));
          const localOnly = prev.copilotDocs.filter(
            (localDoc) => !remoteIds.has(localDoc.id) && !localDoc.id.startsWith('DOC-COP-0')
          );
          return {
            ...prev,
            copilotDocs: [...localOnly, ...docsRes.data!],
          };
        });
      }

      const catalogRes = await publicFetchJson<{
        adoptableProjects?: AdoptableProject[];
        adoptions?: UserAdoption[];
        giftCards?: GiftCard[];
        farmEvents?: FarmEvent[];
        grants?: GrantOpportunity[];
        reviews?: LarAppState['reviews'];
      }>('/api/public/catalog');
      if (!cancelled && catalogRes.ok && catalogRes.data) {
        const cat = catalogRes.data;
        setAppState((prev) => ({
          ...prev,
          adoptableProjects:
            cat.adoptableProjects && cat.adoptableProjects.length > 0
              ? cat.adoptableProjects
              : prev.adoptableProjects,
          adoptions:
            cat.adoptions && cat.adoptions.length > 0 ? cat.adoptions : prev.adoptions,
          giftCards:
            cat.giftCards && cat.giftCards.length > 0 ? cat.giftCards : prev.giftCards,
          farmEvents:
            cat.farmEvents && cat.farmEvents.length > 0 ? cat.farmEvents : prev.farmEvents,
          grants: cat.grants && cat.grants.length > 0 ? cat.grants : prev.grants,
          reviews: cat.reviews && cat.reviews.length > 0 ? cat.reviews : prev.reviews,
        }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOnline]);

  useEffect(() => {
    if (!user || authMode !== 'firebase' || !isOnline) return;
    let cancelled = false;
    void (async () => {
      const meRes = await apiFetchJson<{
        email: string;
        role: DemoProfile['role'];
        structureId: string | null;
        structureIds?: string[];
      }>('/api/users/me');
      if (cancelled) return;
      if (meRes.ok && meRes.data) {
        setPersistenceNotice(null);
        const matchedProfile =
          DEMO_PROFILES.find((p) => p.role === meRes.data!.role) ?? DEMO_PROFILES[3];
        const nextStructureIds =
          Array.isArray(meRes.data.structureIds) && meRes.data.structureIds.length > 0
            ? meRes.data.structureIds
            : meRes.data.structureId
              ? [meRes.data.structureId]
              : matchedProfile.structureId
                ? [matchedProfile.structureId]
                : [];
        setActiveProfile({
          ...matchedProfile,
          fullName: user.displayName || meRes.data.email || matchedProfile.fullName,
          email: meRes.data.email || matchedProfile.email,
          role: meRes.data.role,
          structureId: meRes.data.structureId ?? matchedProfile.structureId,
          structureIds: nextStructureIds,
        });

        const wsRes = await apiFetchJson<{
          adoptableProjects?: AdoptableProject[];
          adoptions?: UserAdoption[];
          giftCards?: GiftCard[];
          exchanges?: NetworkExchange[];
          surplusListings?: SurplusUrgencyListing[];
          energyReadings?: EnergyReading[];
          fieldLogs?: FieldLogEntry[];
          maintenanceItems?: MaintenanceScheduleItem[];
          equipmentBookings?: EquipmentBooking[];
          customAcademyCourses?: AcademyCourse[];
          academyCompletions?: AcademyCompletion[];
          compliance?: {
            isoChecklist: IsoChecklistItem[];
            nis2Checklist: Nis2ChecklistItem[];
            ictSuppliers: IctSupplierRecord[];
            nis2Incidents: Nis2IncidentRecord[];
            legalSections: LegalComplianceSection[];
          };
          isoAudits?: Array<{
            id: string;
            structure_id: string;
            iso_standard: IsoStandardCode;
            score: number;
            findings: IsoAuditAiReport | Record<string, unknown>;
            draft_manual: string;
            created_at: string;
          }>;
          slices?: Record<string, unknown>;
        }>('/api/workspace');
        if (!cancelled && wsRes.ok && wsRes.data) {
          const ws = wsRes.data;
          const metaTs =
            ws.slices?.metaTimestamps && typeof ws.slices.metaTimestamps === 'object'
              ? (ws.slices.metaTimestamps as Partial<{
                  legalLastCheckedAt: string;
                  nis2LastRuleCheckAt: string;
                  nis2RuleCheckSummary: string;
                  isoLastRuleCheckAt: string;
                  isoRuleCheckSummary: string;
                  grantsLastRefreshedAt: string;
                }>)
              : undefined;
          setAppState((prev) => {
            const hydratedIsoAudits: IsoAuditRecord[] = Array.isArray(ws.isoAudits) && ws.isoAudits.length > 0
              ? ws.isoAudits.map((row) => {
                  const st = prev.agriturismi.find((a) => a.id === row.structure_id);
                  const findingsReport = row.findings as Partial<IsoAuditAiReport>;
                  return {
                    id: row.id,
                    agriturismoId: st?.id ?? row.structure_id,
                    agriturismoName: st?.name ?? 'Struttura L.A.R.',
                    standard: row.iso_standard,
                    scorePct: row.score,
                    readinessLabel:
                      findingsReport.certificationReadiness ??
                      (row.score >= 85 ? 'Pronto per Audit Ente Terzo' : 'Azioni Correttive Richieste'),
                    auditedAt: row.created_at,
                    auditorName: user.displayName || 'Audit L.A.R.',
                    reportJson: {
                      standard: row.iso_standard,
                      complianceScorePct: row.score,
                      certificationReadiness:
                        findingsReport.certificationReadiness ?? 'Azioni Correttive Richieste',
                      strengths: Array.isArray(findingsReport.strengths) ? findingsReport.strengths : [],
                      correctiveActions: Array.isArray(findingsReport.correctiveActions)
                        ? findingsReport.correctiveActions
                        : [],
                      manualDraftTitle: findingsReport.manualDraftTitle ?? `Manuale ${row.iso_standard}`,
                      manualDraftSections: Array.isArray(findingsReport.manualDraftSections)
                        ? findingsReport.manualDraftSections
                        : [{ heading: 'Bozza Manuale', content: row.draft_manual || '' }],
                    },
                    synced: true,
                  };
                })
              : prev.isoAudits;

            return {
              ...prev,
              adoptableProjects:
                ws.adoptableProjects && ws.adoptableProjects.length > 0
                  ? ws.adoptableProjects
                  : prev.adoptableProjects,
              adoptions:
                ws.adoptions && ws.adoptions.length > 0 ? ws.adoptions : prev.adoptions,
              giftCards:
                ws.giftCards && ws.giftCards.length > 0 ? ws.giftCards : prev.giftCards,
              exchanges:
                ws.exchanges && ws.exchanges.length > 0 ? ws.exchanges : prev.exchanges,
              surplusListings:
                ws.surplusListings && ws.surplusListings.length > 0
                  ? ws.surplusListings
                  : prev.surplusListings,
              energyReadings:
                ws.energyReadings && ws.energyReadings.length > 0
                  ? ws.energyReadings
                  : prev.energyReadings,
              fieldLogs:
                ws.fieldLogs && ws.fieldLogs.length > 0 ? ws.fieldLogs : prev.fieldLogs,
              maintenanceItems:
                ws.maintenanceItems && ws.maintenanceItems.length > 0
                  ? ws.maintenanceItems
                  : prev.maintenanceItems,
              equipmentBookings:
                ws.equipmentBookings && ws.equipmentBookings.length > 0
                  ? ws.equipmentBookings
                  : prev.equipmentBookings,
              customAcademyCourses:
                ws.customAcademyCourses && ws.customAcademyCourses.length > 0
                  ? ws.customAcademyCourses
                  : prev.customAcademyCourses,
              academyCompletions:
                ws.academyCompletions && ws.academyCompletions.length > 0
                  ? ws.academyCompletions
                  : prev.academyCompletions,
              isoChecklist:
                ws.compliance?.isoChecklist && ws.compliance.isoChecklist.length > 0
                  ? ws.compliance.isoChecklist
                  : prev.isoChecklist,
              nis2Checklist:
                ws.compliance?.nis2Checklist && ws.compliance.nis2Checklist.length > 0
                  ? ws.compliance.nis2Checklist
                  : prev.nis2Checklist,
              ictSuppliers:
                ws.compliance?.ictSuppliers && ws.compliance.ictSuppliers.length > 0
                  ? ws.compliance.ictSuppliers
                  : prev.ictSuppliers,
              nis2Incidents:
                ws.compliance?.nis2Incidents && ws.compliance.nis2Incidents.length > 0
                  ? ws.compliance.nis2Incidents
                  : prev.nis2Incidents,
              legalSections:
                ws.compliance?.legalSections && ws.compliance.legalSections.length > 0
                  ? ws.compliance.legalSections
                  : prev.legalSections,
              isoAudits: hydratedIsoAudits,
              grants: Array.isArray(ws.slices?.grants)
                ? (ws.slices!.grants as GrantOpportunity[])
                : prev.grants,
              farmEvents: Array.isArray(ws.slices?.farmEvents)
                ? (ws.slices!.farmEvents as FarmEvent[])
                : prev.farmEvents,
              damagePhotos: Array.isArray(ws.slices?.damagePhotos)
                ? (ws.slices!.damagePhotos as DamagePhotoRecord[])
                : prev.damagePhotos,
              circularEntries: Array.isArray(ws.slices?.circularEntries)
                ? (ws.slices!.circularEntries as CircularWasteEntry[])
                : prev.circularEntries,
              prevalenceEntries: Array.isArray(ws.slices?.prevalenceEntries)
                ? (ws.slices!.prevalenceEntries as PrevalenceEntry[])
                : prev.prevalenceEntries,
              staffShifts: Array.isArray(ws.slices?.staffShifts)
                ? (ws.slices!.staffShifts as StaffShift[])
                : prev.staffShifts,
              institutionalRecords: Array.isArray(ws.slices?.institutionalRecords)
                ? (ws.slices!.institutionalRecords as InstitutionalGuestRecord[])
                : prev.institutionalRecords,
              institutionalCodeTables:
                ws.slices?.institutionalCodeTables &&
                typeof ws.slices.institutionalCodeTables === 'object'
                  ? (ws.slices.institutionalCodeTables as InstitutionalCodeTables)
                  : prev.institutionalCodeTables,
              luggageTransfers: Array.isArray(ws.slices?.luggageTransfers)
                ? (ws.slices!.luggageTransfers as LuggageTransferRequest[])
                : prev.luggageTransfers,
              tableOrders: Array.isArray(ws.slices?.tableOrders)
                ? (ws.slices!.tableOrders as TableProductOrder[])
                : prev.tableOrders,
              reviews: Array.isArray(ws.slices?.reviews)
                ? (ws.slices!.reviews as LarAppState['reviews'])
                : prev.reviews,
              quantumRoutes: Array.isArray(ws.slices?.quantumRoutes)
                ? (ws.slices!.quantumRoutes as QuantumRoutePlan[])
                : prev.quantumRoutes,
              encryptedDocs: Array.isArray(ws.slices?.encryptedDocs)
                ? (ws.slices!.encryptedDocs as EncryptedVaultDocument[])
                : prev.encryptedDocs,
              bookedEventIds: Array.isArray(ws.slices?.bookedEventIds)
                ? (ws.slices!.bookedEventIds as string[])
                : prev.bookedEventIds,
              fidelity:
                ws.slices?.fidelity && typeof ws.slices.fidelity === 'object'
                  ? (ws.slices.fidelity as LarAppState['fidelity'])
                  : prev.fidelity,
              emergencyCheckedIds: Array.isArray(ws.slices?.emergencyCheckedIds)
                ? (ws.slices!.emergencyCheckedIds as string[])
                : prev.emergencyCheckedIds,
              legalLastCheckedAt: metaTs?.legalLastCheckedAt ?? prev.legalLastCheckedAt,
              nis2LastRuleCheckAt: metaTs?.nis2LastRuleCheckAt ?? prev.nis2LastRuleCheckAt,
              nis2RuleCheckSummary: metaTs?.nis2RuleCheckSummary ?? prev.nis2RuleCheckSummary,
              isoLastRuleCheckAt: metaTs?.isoLastRuleCheckAt ?? prev.isoLastRuleCheckAt,
              isoRuleCheckSummary: metaTs?.isoRuleCheckSummary ?? prev.isoRuleCheckSummary,
              grantsLastRefreshedAt: metaTs?.grantsLastRefreshedAt ?? prev.grantsLastRefreshedAt,
            };
          });
        }
      } else if (meRes.offlineFallback) {
        setPersistenceNotice('Dati locali (offline) — sincronizzazione in coda');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authMode, user, isOnline]);

  useEffect(() => {
    saveAppState(appState);
    void persistQueueMirrorToIndexedDB(appState.syncQueue);
  }, [appState]);

  const flushPendingQueue = useCallback(() => {
    setAppState((prev) => {
      const hasPending = prev.syncQueue.some((item) => item.status === 'in_coda');
      if (!hasPending) return prev;
      return {
        ...prev,
        bookings: prev.bookings.map((b) => ({ ...b, synced: true })),
        fieldLogs: prev.fieldLogs.map((l) => ({ ...l, synced: true })),
        exchanges: prev.exchanges.map((e) => ({ ...e, synced: true })),
        tableOrders: prev.tableOrders.map((o) => ({ ...o, synced: true })),
        adoptions: prev.adoptions.map((a) => ({ ...a, synced: true })),
        luggageTransfers: prev.luggageTransfers.map((t) => ({ ...t, synced: true })),
        giftCards: prev.giftCards.map((g) => ({ ...g, synced: true })),
        institutionalRecords: prev.institutionalRecords.map((r) => ({ ...r, synced: true })),
        staffShifts: prev.staffShifts.map((s) => ({ ...s, synced: true })),
        prevalenceEntries: prev.prevalenceEntries.map((p) => ({ ...p, synced: true })),
        isoAudits: prev.isoAudits.map((a) => ({ ...a, synced: true })),
        circularEntries: prev.circularEntries.map((c) => ({ ...c, synced: true })),
        energyReadings: prev.energyReadings.map((e) => ({ ...e, synced: true })),
        grantDossiers: prev.grantDossiers.map((g) => ({ ...g, synced: true })),
        damagePhotos: prev.damagePhotos.map((d) => ({ ...d, synced: true })),
        surplusListings: prev.surplusListings.map((s) => ({ ...s, synced: true })),
        quantumRoutes: prev.quantumRoutes.map((q) => ({ ...q, synced: true })),
        maintenanceItems: prev.maintenanceItems.map((m) => ({ ...m, synced: true })),
        equipmentBookings: prev.equipmentBookings.map((eb) => ({ ...eb, synced: true })),
        nis2Incidents: prev.nis2Incidents.map((inc) => ({ ...inc, synced: true })),
        encryptedDocs: prev.encryptedDocs.map((doc) => ({ ...doc, synced: true })),
        aiDecisionAudits: prev.aiDecisionAudits.map((dec) => ({ ...dec, synced: true })),
        syncQueue: prev.syncQueue.map((item) => ({ ...item, status: 'sincronizzato' })),
      };
    });
    setLastSyncAt(new Date().toISOString());
    if (user && isOnline) {
      void apiFetchJson('/api/sync', {
        method: 'POST',
        body: JSON.stringify({
          action: 'FLUSH_QUEUE',
          payload: { flushedAt: new Date().toISOString() },
        }),
      }).then((res) => {
        if (res.ok) {
          setPersistenceNotice(null);
        } else if (res.offlineFallback) {
          setPersistenceNotice('Dati locali (offline) — sincronizzazione in coda');
        }
      });
    }
  }, [isOnline, user]);

  useEffect(() => {
    const handleOnline = () => setBrowserOnline(true);
    const handleOffline = () => setBrowserOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const handleSwMessage = (event: MessageEvent<{ type?: string }>) => {
      if (event.data?.type === 'LAR_SYNC_TRIGGERED') {
        flushPendingQueue();
      }
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
    };
  }, [flushPendingQueue]);

  useEffect(() => {
    if (isOnline) {
      flushPendingQueue();
    }
  }, [isOnline, flushPendingQueue]);

  const enqueueSyncOperation = useCallback(
    (action: SyncQueueAction, summary: string, actorName: string): SyncQueueItem => {
      const item = createSyncQueueItem(action, summary, actorName);
      if (!isOnline) {
        void registerBackgroundSyncTag();
      } else {
        item.status = 'sincronizzato';
      }
      return item;
    },
    [isOnline]
  );

  const pushRemoteMutation = useCallback(
    (path: string, method: 'POST' | 'PATCH' | 'PUT' | 'DELETE', body?: unknown) => {
      if (!isOnline || !user) {
        setPersistenceNotice('Dati locali (offline) — sincronizzazione in coda');
        return;
      }
      void apiFetchJson(path, {
        method,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      }).then((res) => {
        if (res.ok) {
          setPersistenceNotice(null);
        } else if (res.offlineFallback) {
          setPersistenceNotice('Dati locali (offline) — sincronizzazione in coda');
        }
      });
    },
    [isOnline, user]
  );

  const switchProfile = useCallback((profileId: string) => {
    const profile = DEMO_PROFILES.find((p) => p.id === profileId);
    if (!profile) return;
    saveCustomOwnerProfile(null);
    setActiveProfile(profile);
    saveActiveProfile(profile.id);
  }, []);

  const ownedStructures = useMemo(() => {
    if (activeProfile.role === 'admin' || activeProfile.role === 'staff') {
      return appState.agriturismi;
    }
    if (activeProfile.role === 'guest') {
      return [];
    }
    const idSet = new Set<string>([
      ...(activeProfile.structureIds ?? []),
      ...(activeProfile.structureId ? [activeProfile.structureId] : []),
    ]);
    const matched = appState.agriturismi.filter((a) => idSet.has(a.id));
    if (matched.length > 0) return matched;
    const byOwnerName = appState.agriturismi.filter(
      (a) => a.ownerName.toLowerCase() === activeProfile.fullName.toLowerCase()
    );
    if (byOwnerName.length > 0) return byOwnerName;
    return activeProfile.id === 'prof-member' ? appState.agriturismi.slice(0, 1) : [];
  }, [activeProfile, appState.agriturismi]);

  const canEditStructure = useCallback(
    (agriturismoId: string): boolean => {
      if (activeProfile.role === 'admin') return true;
      if (activeProfile.role === 'member') {
        return ownedStructures.some((s) => s.id === agriturismoId);
      }
      return false;
    },
    [activeProfile.role, ownedStructures]
  );

  const registerOwnerAccount = useCallback(
    async (input: RegisterOwnerInput): Promise<{ ok: boolean; message: string }> => {
      const cleanName = input.fullName.trim();
      const cleanEmail = input.email.trim().toLowerCase();
      if (!cleanName || !cleanEmail || input.structures.length === 0) {
        return {
          ok: false,
          message: 'Inserisci nominativo, email e almeno un agriturismo.',
        };
      }

      const buildLocalStructure = (
        s: RegisterOwnerInput['structures'][number],
        idOverride?: string
      ): Agriturismo => ({
        id:
          idOverride ??
          `agri-${s.name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '')}-${Math.random().toString(36).slice(2, 6)}`,
        name: s.name.trim(),
        region: s.region?.trim() || 'Emilia-Romagna',
        province: s.province.trim().toUpperCase() || 'BO',
        municipality: s.municipality.trim(),
        ownerName: cleanName,
        roomsTotal: Math.max(1, Number(s.roomsTotal) || 6),
        roomsOccupied: 0,
        status: 'attivo',
        annualFeeEur: 650,
        feePaid: true,
        monthlyRevenueEur: 0,
        certifications: [`Agriturismo L.A.R. ${s.region?.trim() || 'Emilia-Romagna'}`],
        specialties: ['Prodotti agricoli aziendali', 'Accoglienza rurale'],
        experiences: ['Degustazione guidata in azienda', 'Passeggiata tra i filari'],
        allergenOptions: ['Senza glutine su richiesta', 'Vegetariano'],
        pricePerNightEur: Math.max(35, Number(s.pricePerNightEur) || 120),
        tableBookingAvailable: true,
        ebikeCharging: false,
        luggageTransferHub: false,
        workation: {
          enabled: false,
          downloadMbps: 100,
          uploadMbps: 40,
          pingMs: 18,
          vineyardDesks: 4,
          weekdayPriceEur: Math.max(45, Math.round((Number(s.pricePerNightEur) || 120) * 0.72)),
          quietZoneLabel: 'Sala rurale Wi-Fi',
        },
        description:
          s.description.trim() ||
          `Agriturismo associato alla rete L.A.R. gestito da ${cleanName}.`,
        ragNotes: '',
        imageUrl: null,
      });

      if (!input.demoOnly && input.password && input.password.length >= 8 && authMode === 'firebase') {
        const fbRes = await registerAccount(cleanEmail, input.password, cleanName);
        if (!fbRes.ok) {
          return fbRes;
        }
        const remoteRes = await apiFetchJson<{
          structureId: string | null;
          structureIds: string[];
          createdStructures: Array<{
            id: string;
            slug: string | null;
            name: string;
            region: string;
            province: string;
            municipality: string;
            owner_name: string;
            owner_user_id: string | null;
            rooms_total: number;
            price_per_night_eur: string;
            description: string;
          }>;
        }>('/api/auth/register-owner', {
          method: 'POST',
          body: JSON.stringify({
            fullName: cleanName,
            structures: input.structures,
          }),
        });

        if (remoteRes.ok && remoteRes.data) {
          const createdDtos = remoteRes.data.createdStructures.map((row, idx) =>
            buildLocalStructure(
              input.structures[idx] ?? {
                name: row.name,
                region: row.region,
                province: row.province,
                municipality: row.municipality,
                roomsTotal: row.rooms_total,
                pricePerNightEur: Number(row.price_per_night_eur || 120),
                description: row.description,
              },
              row.slug || row.id
            )
          );
          setAppState((prev) => ({
            ...prev,
            agriturismi: [...createdDtos, ...prev.agriturismi],
          }));
          const ownerProfile: DemoProfile = {
            id: `prof-owner-${Date.now().toString(36)}`,
            role: 'member',
            fullName: cleanName,
            roleTitle: `Titolare Agriturismo (${createdDtos.length} ${createdDtos.length === 1 ? 'struttura' : 'strutture'})`,
            organization: createdDtos.map((d) => d.name).join(' · '),
            email: cleanEmail,
            structureId: createdDtos[0]?.id ?? remoteRes.data.structureId,
            structureIds: remoteRes.data.structureIds,
            summary: `Account proprietario registrato su Neon PostgreSQL con ${createdDtos.length} strutture.`,
          };
          setActiveProfile(ownerProfile);
          return {
            ok: true,
            message: `Registrazione completata: ${createdDtos.length} ${createdDtos.length === 1 ? 'agriturismo creato' : 'agriturismi creati'} e collegati su Neon.`,
          };
        }
      }

      const localStructures = input.structures.map((s) => buildLocalStructure(s));
      const allIds = localStructures.map((s) => s.id);
      const customProfile: DemoProfile = {
        id: `prof-owner-${Date.now().toString(36)}`,
        role: 'member',
        fullName: cleanName,
        roleTitle: `Titolare Agriturismo (${localStructures.length} ${localStructures.length === 1 ? 'struttura' : 'strutture'})`,
        organization: localStructures.map((s) => s.name).join(' · '),
        email: cleanEmail,
        structureId: allIds[0] ?? null,
        structureIds: allIds,
        summary: `Profilo titolare con ${localStructures.length} agriturismi gestiti in autonomia.`,
      };
      setAppState((prev) => ({
        ...prev,
        agriturismi: [...localStructures, ...prev.agriturismi],
      }));
      setActiveProfile(customProfile);
      saveCustomOwnerProfile(customProfile);
      return {
        ok: true,
        message: `Profilo proprietario creato con ${localStructures.length} ${localStructures.length === 1 ? 'agriturismo' : 'agriturismi'}.`,
      };
    },
    [authMode, registerAccount]
  );

  const toggleSimulatedOffline = useCallback(() => {
    setSimulatedOffline((prev) => {
      const next = !prev;
      saveSimulatedOffline(next);
      return next;
    });
  }, []);

  const syncNow = useCallback(() => {
    if (!isOnline) return;
    void registerBackgroundSyncTag();
    flushPendingQueue();
  }, [isOnline, flushPendingQueue]);

  const recordAiDecision = useCallback(
    async (input: RecordAiDecisionInput): Promise<AiDecisionAuditRecord> => {
      const nowIso = new Date().toISOString();
      let remoteAiOutputId = input.aiOutputId || `OUT-${Date.now().toString(36).toUpperCase()}`;
      let remoteSynced = false;

      if (isOnline && user) {
        const res = await apiFetchJson<{ id?: string }>('/api/ai-decisions', {
          method: 'POST',
          body: JSON.stringify({
            aiOutputId: input.aiOutputId,
            module: input.module,
            prompt: input.prompt,
            originalOutput: input.originalOutput,
            decision: input.decision,
            finalOutput: input.finalOutput,
          }),
        });
        if (res.ok) {
          remoteSynced = true;
          setPersistenceNotice(null);
        } else if (res.offlineFallback) {
          setPersistenceNotice('Dati locali (offline) — sincronizzazione in coda');
        }
      } else {
        setPersistenceNotice('Dati locali (offline) — sincronizzazione in coda');
      }

      const record: AiDecisionAuditRecord = {
        id: `DEC-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`,
        aiOutputId: remoteAiOutputId,
        module: input.module,
        prompt: input.prompt,
        originalOutput: input.originalOutput,
        decision: input.decision,
        finalOutput: input.finalOutput,
        reviewerName: activeProfile.fullName,
        reviewerRole: activeProfile.role,
        decidedAt: nowIso,
        synced: remoteSynced,
      };

      const syncEntry = enqueueSyncOperation(
        'AUDIT_ISO_RETE',
        `Supervisione AI Act (${input.module}): ${input.decision}`,
        activeProfile.fullName
      );

      setAppState((prev) => ({
        ...prev,
        aiDecisionAudits: [record, ...prev.aiDecisionAudits].slice(0, 100),
        syncQueue: remoteSynced ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      return record;
    },
    [activeProfile.fullName, activeProfile.role, enqueueSyncOperation, isOnline, user]
  );

  const createBooking = useCallback(
    (input: NewBookingInput): BookingRequest => {
      const structure = appState.agriturismi.find((a) => a.id === input.agriturismoId);
      const structureName = structure?.name ?? 'Struttura L.A.R.';
      const kind: BookingKind = input.kind ?? 'camera';

      const nights = Math.max(
        1,
        Math.round(
          (new Date(input.checkOut).getTime() - new Date(input.checkIn).getTime()) /
            (1000 * 60 * 60 * 24)
        ) || 1
      );

      let grossTotal = 0;
      if (kind === 'tavolo') {
        grossTotal = input.guestsCount * 35;
      } else if (kind === 'workation') {
        grossTotal = nights * (structure?.workation.weekdayPriceEur ?? 90);
      } else {
        grossTotal = nights * (structure?.pricePerNightEur ?? 110);
      }

      const availableCashback = input.useFidelityCashback ? appState.fidelity.balanceEur : 0;
      const cashbackUsed = Math.min(availableCashback, Math.floor(grossTotal * 0.5));
      const finalTotal = Math.max(0, Number((grossTotal - cashbackUsed).toFixed(2)));
      const earnedCashback = Number((finalTotal * 0.05).toFixed(2));

      const newBooking: BookingRequest = {
        id: `PRN-2026-${Math.floor(200 + Math.random() * 799)}`,
        kind,
        agriturismoId: input.agriturismoId,
        agriturismoName: structureName,
        guestName: input.guestName,
        guestEmail: input.guestEmail,
        guestPhone: input.guestPhone?.trim() || undefined,
        checkIn: input.checkIn,
        checkOut: kind === 'tavolo' ? input.checkIn : input.checkOut,
        guestsCount: input.guestsCount,
        experienceSelected: input.experienceSelected,
        status: input.initialStatus ?? 'in_attesa',
        checkInStatus: 'non_richiesto',
        totalEur: finalTotal,
        cashbackUsedEur: cashbackUsed > 0 ? cashbackUsed : undefined,
        createdAt: new Date().toISOString(),
        synced: isOnline,
      };

      const syncEntry = enqueueSyncOperation(
        'NUOVA_PRENOTAZIONE',
        `Prenotazione diretta (${kind}) ${newBooking.id} presso ${structureName}`,
        input.guestName
      );

      setAppState((prev) => {
        const nextBalance = Number(
          (prev.fidelity.balanceEur - cashbackUsed + earnedCashback).toFixed(2)
        );
        const newMovements = [...prev.fidelity.movements];
        if (cashbackUsed > 0) {
          newMovements.unshift({
            id: `FID-${Date.now().toString(36)}-U`,
            label: `Utilizzo cashback su ${newBooking.id}`,
            amountEur: cashbackUsed,
            kind: 'utilizzo',
            createdAt: new Date().toISOString(),
          });
        }
        newMovements.unshift({
          id: `FID-${Date.now().toString(36)}-A`,
          label: `Cashback 5% prenotazione diretta ${structureName}`,
          amountEur: earnedCashback,
          kind: 'accredito',
          createdAt: new Date().toISOString(),
        });

        return {
          ...prev,
          bookings: [newBooking, ...prev.bookings],
          fidelity: {
            ...prev.fidelity,
            balanceEur: nextBalance,
            movements: newMovements,
          },
          syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
        };
      });

      if (isOnline) {
        void publicFetchJson('/api/public/reservations', {
          method: 'POST',
          body: JSON.stringify({
            externalCode: newBooking.id,
            structureId: input.agriturismoId,
            kind,
            guestName: input.guestName,
            guestEmail: input.guestEmail,
            guestPhone: input.guestPhone?.trim() || null,
            checkIn: input.checkIn,
            checkOut: kind === 'tavolo' ? input.checkIn : input.checkOut,
            guestsCount: input.guestsCount,
            experienceSelected: input.experienceSelected,
            totalEur: finalTotal,
          }),
        });
      }

      return newBooking;
    },
    [appState.agriturismi, appState.fidelity.balanceEur, enqueueSyncOperation, isOnline]
  );

  const updateBookingStatus = useCallback(
    (bookingId: string, status: BookingStatus) => {
      const syncEntry = enqueueSyncOperation(
        'AGGIORNAMENTO_PRENOTAZIONE',
        `Stato prenotazione ${bookingId} aggiornato a ${status}`,
        activeProfile.fullName
      );

      setAppState((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) =>
          b.id === bookingId ? { ...b, status, synced: isOnline } : b
        ),
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      pushRemoteMutation(`/api/reservations/${encodeURIComponent(bookingId)}`, 'PATCH', {
        status,
      });
    },
    [activeProfile.fullName, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const requestGuestCheckIn = useCallback(
    (bookingId: string, documentType: string, documentNumber: string) => {
      const cleanNum = documentNumber.trim().toUpperCase();
      const masked =
        cleanNum.length <= 4 ? '****' : `${cleanNum.slice(0, 2)}***${cleanNum.slice(-2)}`;
      const requestedAt = new Date().toISOString();

      const syncEntry = enqueueSyncOperation(
        'SELF_CHECKIN_PIN',
        `Richiesta conferma Check-in ospite per ${bookingId} (${documentType})`,
        activeProfile.fullName
      );

      setAppState((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                checkInStatus: 'in_attesa_host',
                checkInDocumentType: documentType,
                checkInDocumentNumber: masked,
                checkInRequestedAt: requestedAt,
                synced: isOnline,
              }
            : b
        ),
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      if (isOnline) {
        void publicFetchJson(
          `/api/public/reservations/${encodeURIComponent(bookingId)}/checkin-request`,
          {
            method: 'POST',
            body: JSON.stringify({
              documentType,
              documentNumber: cleanNum,
            }),
          }
        );
      }
    },
    [activeProfile.fullName, enqueueSyncOperation, isOnline]
  );

  const generateSmartLockPin = useCallback(
    (bookingId: string): { pin: string; expiresAt: string } | null => {
      const pin = String(Math.floor(100000 + Math.random() * 900000));
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

      const syncEntry = enqueueSyncOperation(
        'SELF_CHECKIN_PIN',
        `Titolare ha approvato e inviato PIN smart-lock 24h per ${bookingId}`,
        activeProfile.fullName
      );

      setAppState((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                status: 'confermata',
                checkInStatus: 'approvato',
                smartLockPin: pin,
                smartLockExpiresAt: expiresAt,
                synced: isOnline,
              }
            : b
        ),
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      pushRemoteMutation(`/api/reservations/${encodeURIComponent(bookingId)}`, 'PATCH', {
        status: 'confermata',
        checkInStatus: 'approvato',
        smartLockPin: pin,
        smartLockExpiresAt: expiresAt,
      });

      return { pin, expiresAt };
    },
    [activeProfile.fullName, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const createTableOrder = useCallback(
    (input: NewTableOrderInput): TableProductOrder => {
      const totalEur = Number((input.unitPriceEur * input.quantity).toFixed(2));
      const cashbackEarnedEur = Number((totalEur * 0.05).toFixed(2));
      const order: TableProductOrder = {
        id: `TAV-${Math.floor(100 + Math.random() * 899)}`,
        agriturismoName: input.agriturismoName,
        tableNumber: input.tableNumber,
        lotCode: input.lotCode,
        productName: input.productName,
        quantity: input.quantity,
        totalEur,
        cashbackEarnedEur,
        createdAt: new Date().toISOString(),
        synced: isOnline,
      };

      const syncEntry = enqueueSyncOperation(
        'ORDINE_TAVOLO_QR',
        `Ordine al tavolo ${input.tableNumber}: ${input.quantity}x ${input.productName}`,
        activeProfile.fullName
      );

      setAppState((prev) => {
        const nextOrders = [order, ...prev.tableOrders];
        const nextFidelity = {
          ...prev.fidelity,
          balanceEur: Number((prev.fidelity.balanceEur + cashbackEarnedEur).toFixed(2)),
          movements: [
            {
              id: `FID-${Date.now().toString(36)}`,
              label: `Cashback 5% acquisto al tavolo (${input.productName})`,
              amountEur: cashbackEarnedEur,
              kind: 'accredito' as const,
              createdAt: new Date().toISOString(),
            },
            ...prev.fidelity.movements,
          ],
        };
        pushRemoteMutation('/api/workspace/slice', 'PUT', {
          moduleKey: 'tableOrders',
          payload: nextOrders,
        });
        pushRemoteMutation('/api/workspace/slice', 'PUT', {
          moduleKey: 'fidelity',
          payload: nextFidelity,
        });
        return {
          ...prev,
          tableOrders: nextOrders,
          fidelity: nextFidelity,
          syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
        };
      });

      return order;
    },
    [activeProfile.fullName, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const createAdoption = useCallback(
    (input: NewAdoptionInput): UserAdoption => {
      const structure = appState.agriturismi.find((a) => a.id === input.agriturismoId);
      const defaultContribution = input.kind === 'Alveare' ? 120 : input.kind === 'Filare' ? 90 : 75;
      const contribution = input.annualContributionEur ?? defaultContribution;
      const reward =
        input.rewardIncluded ??
        (input.kind === 'Alveare'
          ? '6 vasetti di miele millefiori + visita apiario'
          : input.kind === 'Filare'
            ? '6 bottiglie della vendemmia + targa in vigna'
            : '4 bottiglie olio nuovo / frutti di stagione + certificato');
      const cashbackEarned = Number((contribution * 0.05).toFixed(2));

      const adoption: UserAdoption = {
        id: `ADO-${Date.now().toString(36).toUpperCase()}`,
        certificateCode: `LAR-CERT-${input.kind.toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`,
        kind: input.kind,
        agriturismoId: input.agriturismoId,
        agriturismoName: structure?.name ?? 'Podere San Giorgio',
        adopterName: input.adopterName,
        dedication: input.dedication,
        annualContributionEur: contribution,
        rewardIncluded: reward,
        createdAt: new Date().toISOString(),
        synced: isOnline,
      };

      const syncEntry = enqueueSyncOperation(
        'ADOZIONE_RURALE',
        `Adozione ${input.kind} presso ${adoption.agriturismoName}`,
        input.adopterName
      );

      setAppState((prev) => ({
        ...prev,
        adoptions: [adoption, ...prev.adoptions],
        fidelity: {
          ...prev.fidelity,
          balanceEur: Number((prev.fidelity.balanceEur + cashbackEarned).toFixed(2)),
          movements: [
            {
              id: `FID-${Date.now().toString(36)}`,
              label: `Cashback 5% adozione ${input.kind}`,
              amountEur: cashbackEarned,
              kind: 'accredito',
              createdAt: new Date().toISOString(),
            },
            ...prev.fidelity.movements,
          ],
        },
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      if (isOnline) {
        void publicFetchJson('/api/public/adoptions', {
          method: 'POST',
          body: JSON.stringify(adoption),
        });
      }

      return adoption;
    },
    [appState.agriturismi, enqueueSyncOperation, isOnline]
  );

  const bookFarmEvent = useCallback(
    (eventId: string) => {
      setAppState((prev) => {
        if (prev.bookedEventIds.includes(eventId)) return prev;
        const nextIds = [...prev.bookedEventIds, eventId];
        pushRemoteMutation('/api/workspace/slice', 'PUT', {
          moduleKey: 'bookedEventIds',
          payload: nextIds,
        });
        return {
          ...prev,
          bookedEventIds: nextIds,
        };
      });
    },
    [pushRemoteMutation]
  );

  const createLuggageTransfer = useCallback(
    (input: NewLuggageTransferInput): LuggageTransferRequest => {
      const request: LuggageTransferRequest = {
        id: `BAG-${Math.floor(400 + Math.random() * 599)}`,
        fromAgriturismo: input.fromAgriturismo,
        toAgriturismo: input.toAgriturismo,
        travelerName: input.travelerName,
        transferDate: input.transferDate,
        bagsCount: input.bagsCount,
        routeName: input.routeName,
        status: 'prenotato',
        createdAt: new Date().toISOString(),
        synced: isOnline,
      };

      const syncEntry = enqueueSyncOperation(
        'TRASPORTO_BAGAGLI',
        `Navetta bagagli ${input.fromAgriturismo} → ${input.toAgriturismo}`,
        input.travelerName
      );

      setAppState((prev) => {
        const nextTransfers = [request, ...prev.luggageTransfers];
        pushRemoteMutation('/api/workspace/slice', 'PUT', {
          moduleKey: 'luggageTransfers',
          payload: nextTransfers,
        });
        return {
          ...prev,
          luggageTransfers: nextTransfers,
          syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
        };
      });

      return request;
    },
    [enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const issueGiftCard = useCallback(
    (input: NewGiftCardInput): GiftCard => {
      const targetStructure =
        appState.agriturismi.find((a) => a.id === input.agriturismoId) ??
        appState.agriturismi.find((a) => a.id === activeProfile.structureId) ??
        appState.agriturismi[0];
      const existingCodes = new Set(appState.giftCards.map((g) => g.code.toUpperCase()));
      let code = `LAR-ER-2026-${Math.floor(1000 + Math.random() * 8999)}`;
      while (existingCodes.has(code)) {
        code = `LAR-ER-2026-${Math.floor(1000 + Math.random() * 8999)}`;
      }
      const gift: GiftCard = {
        id: `GC-${Date.now().toString(36).toUpperCase()}`,
        code,
        amountEur: input.amountEur,
        remainingEur: input.amountEur,
        recipientName: input.recipientName.trim() || 'Visitatore Ospite',
        senderName: input.senderName.trim() || activeProfile.fullName,
        message: input.message.trim(),
        agriturismoId: targetStructure?.id,
        agriturismoName: targetStructure?.name ?? 'Rete L.A.R.',
        province: targetStructure?.province ?? 'BO',
        region: targetStructure?.region ?? 'Emilia-Romagna',
        createdAt: new Date().toISOString(),
        synced: isOnline,
      };

      const syncEntry = enqueueSyncOperation(
        'GIFT_CARD_EMISSIONE',
        `Emessa Gift Card € ${input.amountEur} per ${gift.recipientName}`,
        gift.senderName
      );

      setAppState((prev) => ({
        ...prev,
        giftCards: [gift, ...prev.giftCards],
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      if (isOnline) {
        void publicFetchJson('/api/public/gift-cards', {
          method: 'POST',
          body: JSON.stringify(gift),
        });
      }

      return gift;
    },
    [activeProfile.fullName, activeProfile.structureId, appState.agriturismi, appState.giftCards, enqueueSyncOperation, isOnline]
  );

  const redeemGiftCardToFidelity = useCallback(
    (rawCode: string): { ok: boolean; message: string } => {
      const trimmed = rawCode.trim().toUpperCase();
      const normalized = trimmed.startsWith('LAR-GIFT:')
        ? (trimmed.split(':')[1] ?? trimmed).trim()
        : trimmed;
      const target = appState.giftCards.find((g) => g.code.toUpperCase() === normalized);
      if (!target) {
        return { ok: false, message: 'Codice Gift Card non trovato nella rete L.A.R.' };
      }
      if (target.remainingEur <= 0) {
        return { ok: false, message: 'Questa Gift Card è già stata interamente riscattata.' };
      }

      const credit = target.remainingEur;
      setAppState((prev) => ({
        ...prev,
        giftCards: prev.giftCards.map((g) =>
          g.id === target.id ? { ...g, remainingEur: 0 } : g
        ),
        fidelity: {
          ...prev.fidelity,
          balanceEur: Number((prev.fidelity.balanceEur + credit).toFixed(2)),
          movements: [
            {
              id: `FID-${Date.now().toString(36)}`,
              label: `Riscatto Gift Card ${target.code}`,
              amountEur: credit,
              kind: 'accredito',
              createdAt: new Date().toISOString(),
            },
            ...prev.fidelity.movements,
          ],
        },
      }));

      if (isOnline) {
        void publicFetchJson('/api/public/gift-cards/redeem', {
          method: 'POST',
          body: JSON.stringify({ code: target.code }),
        });
      }

      return {
        ok: true,
        message: `Accreditati € ${credit.toFixed(2)} sul tuo Passaporto Fidelity L.A.R.`,
      };
    },
    [appState.giftCards, isOnline]
  );

  const addFieldLog = useCallback(
    (input: NewFieldLogInput): FieldLogEntry => {
      const structure = appState.agriturismi.find((a) => a.id === input.agriturismoId);
      const entry: FieldLogEntry = {
        id: `LOG-${Math.floor(900 + Math.random() * 899)}`,
        agriturismoId: input.agriturismoId,
        agriturismoName: structure?.name ?? 'Podere San Giorgio',
        authorName: activeProfile.fullName,
        authorRole: activeProfile.role,
        category: input.category,
        title: input.title,
        quantityLabel: input.quantityLabel,
        notes: input.notes,
        scheduledDate: input.scheduledDate || new Date().toISOString().slice(0, 10),
        completed: false,
        timestamp: new Date().toISOString(),
        synced: isOnline,
      };

      const syncEntry = enqueueSyncOperation(
        'REGISTRO_CAMPO_CANTINA',
        `${input.category.toUpperCase()}: ${input.title}`,
        activeProfile.fullName
      );

      setAppState((prev) => ({
        ...prev,
        fieldLogs: [entry, ...prev.fieldLogs],
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      pushRemoteMutation('/api/field-logs', 'POST', entry);

      return entry;
    },
    [activeProfile.fullName, activeProfile.role, appState.agriturismi, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const toggleFieldLogCompletion = useCallback(
    (logId: string) => {
      const target = appState.fieldLogs.find((l) => l.id === logId);
      const updated = target ? { ...target, completed: !target.completed } : null;
      setAppState((prev) => ({
        ...prev,
        fieldLogs: prev.fieldLogs.map((l) =>
          l.id === logId ? { ...l, completed: !l.completed } : l
        ),
      }));
      if (updated) {
        pushRemoteMutation('/api/field-logs', 'POST', updated);
      }
    },
    [appState.fieldLogs, pushRemoteMutation]
  );

  const createExchange = useCallback(
    (input: NewExchangeInput): NetworkExchange => {
      const entry: NetworkExchange = {
        id: `SCB-${Math.floor(420 + Math.random() * 570)}`,
        fromAgriturismo: input.fromAgriturismo,
        toAgriturismo: input.toAgriturismo,
        product: input.product,
        quantity: input.quantity,
        unit: input.unit,
        estimatedValueEur: input.estimatedValueEur,
        status: 'richiesto',
        requestedAt: new Date().toISOString(),
        synced: isOnline,
      };

      const syncEntry = enqueueSyncOperation(
        'SCAMBIO_FILIERA',
        `Scambio ${input.product} (${input.quantity} ${input.unit})`,
        activeProfile.fullName
      );

      setAppState((prev) => ({
        ...prev,
        exchanges: [entry, ...prev.exchanges],
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      pushRemoteMutation('/api/exchanges', 'POST', entry);

      return entry;
    },
    [activeProfile.fullName, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const advanceExchangeStatus = useCallback(
    (exchangeId: string, status: ExchangeStatus) => {
      const target = appState.exchanges.find((ex) => ex.id === exchangeId);
      const syncEntry = enqueueSyncOperation(
        'SCAMBIO_FILIERA',
        `Aggiornamento scambio ${exchangeId} a ${status}`,
        activeProfile.fullName
      );

      setAppState((prev) => ({
        ...prev,
        exchanges: prev.exchanges.map((ex) =>
          ex.id === exchangeId ? { ...ex, status, synced: isOnline } : ex
        ),
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      if (target) {
        pushRemoteMutation('/api/exchanges', 'POST', { ...target, status });
      }
    },
    [activeProfile.fullName, appState.exchanges, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const updateAgriturismoStatus = useCallback(
    (agriturismoId: string, status: AgriturismoStatus, feePaid?: boolean) => {
      const syncEntry = enqueueSyncOperation(
        'AGGIORNAMENTO_STRUTTURA',
        `Aggiornamento socio ${agriturismoId} (${status})`,
        activeProfile.fullName
      );

      setAppState((prev) => ({
        ...prev,
        agriturismi: prev.agriturismi.map((a) =>
          a.id === agriturismoId
            ? { ...a, status, feePaid: feePaid !== undefined ? feePaid : a.feePaid }
            : a
        ),
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      pushRemoteMutation(`/api/structures/${encodeURIComponent(agriturismoId)}`, 'PATCH', {
        status,
        feePaid,
      });
    },
    [activeProfile.fullName, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const updateAgriturismoRag = useCallback(
    (agriturismoId: string, updates: StructureStorefrontUpdates) => {
      const syncEntry = enqueueSyncOperation(
        'AGGIORNAMENTO_STRUTTURA',
        `Aggiornata vetrina Esplora & RAG per ${agriturismoId}`,
        activeProfile.fullName
      );

      setAppState((prev) => ({
        ...prev,
        agriturismi: prev.agriturismi.map((a) =>
          a.id === agriturismoId
            ? {
                ...a,
                name: updates.name ?? a.name,
                region: updates.region ?? a.region,
                province: updates.province ?? a.province,
                municipality: updates.municipality ?? a.municipality,
                roomsTotal: updates.roomsTotal ?? a.roomsTotal,
                certifications: updates.certifications ?? a.certifications,
                ebikeCharging: updates.ebikeCharging ?? a.ebikeCharging,
                luggageTransferHub: updates.luggageTransferHub ?? a.luggageTransferHub,
                workation: updates.workation ?? a.workation,
                imageUrl: updates.imageUrl !== undefined ? updates.imageUrl : a.imageUrl,
                description: updates.description ?? a.description,
                ragNotes: updates.ragNotes ?? a.ragNotes,
                specialties: updates.specialties ?? a.specialties,
                experiences: updates.experiences ?? a.experiences,
                allergenOptions: updates.allergenOptions ?? a.allergenOptions,
                pricePerNightEur: updates.pricePerNightEur ?? a.pricePerNightEur,
              }
            : a
        ),
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      pushRemoteMutation(
        `/api/structures/${encodeURIComponent(agriturismoId)}/details`,
        'PATCH',
        updates
      );
    },
    [activeProfile.fullName, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const addAgriturismo = useCallback(
    (input: NewAgriturismoInput): Agriturismo => {
      const slug = `agri-${input.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}-${Date.now().toString(36).slice(-4)}`;
      const newStructure: Agriturismo = {
        id: slug,
        name: input.name.trim(),
        region: input.region || 'Emilia-Romagna',
        province: input.province,
        municipality: input.municipality.trim(),
        ownerName: input.ownerName.trim() || activeProfile.fullName,
        roomsTotal: input.roomsTotal,
        roomsOccupied: 0,
        status: 'attivo',
        annualFeeEur: input.annualFeeEur,
        feePaid: true,
        monthlyRevenueEur: 0,
        certifications: [`Aderente L.A.R. ${input.region || 'Italia'}`],
        specialties: ['Produzione agricola territoriale'],
        experiences: ['Accoglienza rurale e degustazione'],
        allergenOptions: ['Su richiesta in struttura'],
        pricePerNightEur: input.pricePerNightEur,
        tableBookingAvailable: true,
        ebikeCharging: false,
        luggageTransferHub: false,
        workation: {
          enabled: false,
          downloadMbps: 50,
          uploadMbps: 15,
          pingMs: 25,
          vineyardDesks: 2,
          weekdayPriceEur: Math.max(70, input.pricePerNightEur - 20),
          quietZoneLabel: 'Sala rurale',
        },
        description: input.description.trim(),
        imageUrl: null,
      };

      const syncEntry = enqueueSyncOperation(
        'AGGIORNAMENTO_STRUTTURA',
        `Nuova adesione struttura ${input.name}`,
        activeProfile.fullName
      );

      setAppState((prev) => ({
        ...prev,
        agriturismi: [newStructure, ...prev.agriturismi],
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      setActiveProfile((prev) => {
        const nextIds = Array.from(
          new Set([
            ...(prev.structureIds ?? (prev.structureId ? [prev.structureId] : [])),
            newStructure.id,
          ])
        );
        const updated = {
          ...prev,
          structureId: prev.structureId ?? newStructure.id,
          structureIds: nextIds,
        };
        if (prev.id.startsWith('prof-owner-')) {
          saveCustomOwnerProfile(updated);
        }
        return updated;
      });

      if (isOnline && user) {
        void apiFetchJson<{ id?: string; slug?: string | null }>('/api/structures', {
          method: 'POST',
          body: JSON.stringify({
            slug,
            name: input.name,
            region: input.region,
            province: input.province,
            address: input.municipality,
            municipality: input.municipality,
            ownerName: input.ownerName || activeProfile.fullName,
            roomsTotal: input.roomsTotal,
            annualFeeEur: input.annualFeeEur,
            pricePerNightEur: input.pricePerNightEur,
            description: input.description,
          }),
        }).then((res) => {
          if (res.ok && res.data?.id) {
            const dbUuid = res.data.id;
            setActiveProfile((prev) => ({
              ...prev,
              structureId: prev.structureId ?? dbUuid,
              structureIds: Array.from(new Set([...(prev.structureIds ?? []), dbUuid, slug])),
            }));
          }
        });
      }

      return newStructure;
    },
    [activeProfile.fullName, enqueueSyncOperation, isOnline, user]
  );

  const saveReviewReply = useCallback(
    (reviewId: string, replyDraft: string) => {
      setAppState((prev) => {
        const nextReviews = prev.reviews.map((rev) =>
          rev.id === reviewId ? { ...rev, replyDraft } : rev
        );
        pushRemoteMutation('/api/workspace/slice', 'PUT', {
          moduleKey: 'reviews',
          payload: nextReviews,
        });
        return {
          ...prev,
          reviews: nextReviews,
        };
      });
    },
    [pushRemoteMutation]
  );

  const addInstitutionalRecord = useCallback(
    (input: NewInstitutionalRecordInput): InstitutionalGuestRecord => {
      const structure = appState.agriturismi.find((a) => a.id === input.agriturismoId);
      const record: InstitutionalGuestRecord = {
        id: `IST-${Math.floor(910 + Math.random() * 889)}`,
        agriturismoId: input.agriturismoId,
        agriturismoName: structure?.name ?? 'Podere San Giorgio',
        istatStructureCode: `${structure?.province ?? 'BO'}054-LAR-001`,
        surname: input.surname.trim().toUpperCase(),
        firstName: input.firstName.trim().toUpperCase(),
        gender: input.gender,
        birthDate: input.birthDate,
        birthPlace: input.birthPlace.trim().toUpperCase(),
        birthMunicipalityCode: input.birthMunicipalityCode?.trim(),
        birthProvinceCode: input.birthProvinceCode?.trim().toUpperCase(),
        birthCountryCode: input.birthCountryCode?.trim(),
        residence: (input.residence || input.birthPlace).trim().toUpperCase(),
        citizenship: input.citizenship.trim().toUpperCase(),
        citizenshipCode: input.citizenshipCode?.trim(),
        documentType: input.documentType.trim().toUpperCase(),
        documentNumber: input.documentNumber.trim().toUpperCase(),
        issuingAuthority: input.issuingAuthority.trim().toUpperCase(),
        issuingPlaceCode: input.issuingPlaceCode?.trim(),
        arrivalDate: input.arrivalDate,
        nightsCount: input.nightsCount,
        guestKindCode: input.guestKindCode,
        createdAt: new Date().toISOString(),
        synced: isOnline,
      };

      const syncEntry = enqueueSyncOperation(
        'CHECKIN_ISTITUZIONALE',
        `Schedina Questura/ISTAT ${record.surname} ${record.firstName}`,
        activeProfile.fullName
      );

      setAppState((prev) => {
        const nextRecords = [record, ...prev.institutionalRecords];
        pushRemoteMutation('/api/workspace/slice', 'PUT', {
          moduleKey: 'institutionalRecords',
          payload: nextRecords,
        });
        return {
          ...prev,
          institutionalRecords: nextRecords,
          syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
        };
      });

      return record;
    },
    [activeProfile.fullName, appState.agriturismi, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const updateInstitutionalCodeTables = useCallback(
    (tables: InstitutionalCodeTables) => {
      setAppState((prev) => ({
        ...prev,
        institutionalCodeTables: tables,
      }));
      pushRemoteMutation('/api/workspace/slice', 'PUT', {
        moduleKey: 'institutionalCodeTables',
        payload: tables,
      });
    },
    [pushRemoteMutation]
  );

  const addStaffShift = useCallback(
    (input: NewStaffShiftInput): StaffShift => {
      const shift: StaffShift = {
        id: `TRN-${Math.floor(10 + Math.random() * 89)}`,
        agriturismoId: input.agriturismoId,
        staffName: input.staffName.trim(),
        area: input.area,
        date: input.date,
        startTime: input.startTime,
        endTime: input.endTime,
        notes: input.notes.trim(),
        status: 'programmato',
        synced: isOnline,
      };

      const syncEntry = enqueueSyncOperation(
        'TURNO_STAFF',
        `Turno ${shift.area} · ${shift.staffName} (${shift.date})`,
        activeProfile.fullName
      );

      setAppState((prev) => {
        const nextShifts = [shift, ...prev.staffShifts];
        pushRemoteMutation('/api/workspace/slice', 'PUT', {
          moduleKey: 'staffShifts',
          payload: nextShifts,
        });
        return {
          ...prev,
          staffShifts: nextShifts,
          syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
        };
      });

      return shift;
    },
    [activeProfile.fullName, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const toggleStaffShiftStatus = useCallback(
    (shiftId: string) => {
      const syncEntry = enqueueSyncOperation(
        'TURNO_STAFF',
        `Aggiornamento stato turno ${shiftId}`,
        activeProfile.fullName
      );

      setAppState((prev) => {
        const nextShifts = prev.staffShifts.map((s) =>
          s.id === shiftId
            ? {
                ...s,
                status: (s.status === 'programmato' ? 'completato' : 'programmato') as StaffShift['status'],
                synced: isOnline,
              }
            : s
        );
        pushRemoteMutation('/api/workspace/slice', 'PUT', {
          moduleKey: 'staffShifts',
          payload: nextShifts,
        });
        return {
          ...prev,
          staffShifts: nextShifts,
          syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
        };
      });
    },
    [activeProfile.fullName, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const recordAcademyCompletion = useCallback(
    (courseId: string, score: number, total: number) => {
      const completion: AcademyCompletion = {
        courseId,
        score,
        total,
        completedAt: new Date().toISOString(),
      };
      const syncEntry = enqueueSyncOperation(
        'ACADEMY_QUIZ',
        `Completato modulo Academy ${courseId} (${score}/${total})`,
        activeProfile.fullName
      );

      setAppState((prev) => ({
        ...prev,
        academyCompletions: [
          completion,
          ...prev.academyCompletions.filter((c) => c.courseId !== courseId),
        ],
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      pushRemoteMutation('/api/academy/completions', 'POST', completion);
    },
    [activeProfile.fullName, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const addPrevalenceEntry = useCallback(
    (input: NewPrevalenceEntryInput): PrevalenceEntry => {
      const structure = appState.agriturismi.find((a) => a.id === input.agriturismoId);
      const structureName = structure?.name ?? 'Podere San Giorgio';
      const entry: PrevalenceEntry = {
        id: `PRV-${Math.floor(200 + Math.random() * 799)}`,
        agriturismoId: input.agriturismoId,
        agriturismoName: structureName,
        date: input.date,
        ingredientName: input.ingredientName.trim(),
        sourceCategory: input.sourceCategory,
        supplierOrLot: input.supplierOrLot.trim(),
        dopIgpLabel: input.dopIgpLabel?.trim() || undefined,
        quantityKg: input.quantityKg,
        valueEur: input.valueEur,
        synced: isOnline,
      };

      const syncEntry = enqueueSyncOperation(
        'REGISTRO_PREVALENZA',
        `Prevalenza ${entry.sourceCategory}: ${entry.ingredientName} (€ ${entry.valueEur})`,
        activeProfile.fullName
      );

      setAppState((prev) => ({
        ...prev,
        prevalenceEntries: [entry, ...prev.prevalenceEntries],
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      pushRemoteMutation('/api/prevalence', 'POST', {
        structureId: input.agriturismoId,
        selfProducedPct: input.sourceCategory === 'autoprodotto' ? 100 : 0,
        larMembersPct: input.sourceCategory === 'soci_lar_dop_igp' ? 100 : 0,
        thirdPartyPct: input.sourceCategory === 'terzi' ? 100 : 0,
        period: input.date.slice(0, 7),
      });

      return entry;
    },
    [activeProfile.fullName, appState.agriturismi, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const updateIsoChecklistItem = useCallback(
    (itemId: string, status: AuditCheckStatus, notes?: string) => {
      const target = appState.isoChecklist.find((item) => item.id === itemId);
      const updated = target
        ? { ...target, status, notes: notes !== undefined ? notes : target.notes }
        : null;
      setAppState((prev) => ({
        ...prev,
        isoChecklist: prev.isoChecklist.map((item) =>
          item.id === itemId
            ? {
                ...item,
                status,
                notes: notes !== undefined ? notes : item.notes,
              }
            : item
        ),
      }));
      if (updated) {
        pushRemoteMutation('/api/compliance/records', 'POST', {
          id: updated.id,
          recordKind: 'iso_checklist',
          payload: updated,
        });
      }
    },
    [appState.isoChecklist, pushRemoteMutation]
  );

  const saveIsoAuditRecord = useCallback(
    (input: NewIsoAuditInput): IsoAuditRecord => {
      const structure = appState.agriturismi.find((a) => a.id === input.agriturismoId);
      const structureName = structure?.name ?? 'Podere San Giorgio';
      const record: IsoAuditRecord = {
        id: `AUD-${Math.floor(100 + Math.random() * 899)}`,
        agriturismoId: input.agriturismoId,
        agriturismoName: structureName,
        standard: input.standard,
        scorePct: input.reportJson.complianceScorePct,
        readinessLabel: input.reportJson.certificationReadiness,
        auditedAt: new Date().toISOString(),
        auditorName: activeProfile.fullName,
        reportJson: input.reportJson,
        synced: isOnline,
      };

      const syncEntry = enqueueSyncOperation(
        'AUDIT_ISO_RETE',
        `Audit ${input.standard.replace('_', ' ')} (${record.scorePct}%) · ${structureName}`,
        activeProfile.fullName
      );

      setAppState((prev) => ({
        ...prev,
        isoAudits: [record, ...prev.isoAudits],
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      pushRemoteMutation('/api/iso', 'POST', {
        structureId: input.agriturismoId,
        isoStandard: input.standard,
        score: record.scorePct,
        findings: {
          readiness: input.reportJson.certificationReadiness,
          correctiveActions: input.reportJson.correctiveActions,
        },
        draftManual: input.reportJson.manualDraftSections
          .map((s) => `${s.heading}: ${s.content}`)
          .join('\n\n'),
      });

      return record;
    },
    [activeProfile.fullName, appState.agriturismi, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const addCircularWasteEntry = useCallback(
    (input: NewCircularEntryInput): CircularWasteEntry => {
      const structure = appState.agriturismi.find((a) => a.id === input.agriturismoId);
      const structureName = structure?.name ?? 'Podere San Giorgio';
      const co2Factor =
        input.streamType === 'olio_esausto'
          ? 2.4
          : input.streamType === 'scarti_organici' || input.streamType === 'vinacce_fecce'
            ? 0.55
            : 0.65;
      const co2SavedKg = Math.max(1, Math.round(input.quantityKg * co2Factor));
      const isoPoints = Math.min(
        25,
        Math.max(
          4,
          Math.round(input.quantityKg / 18) + (input.destination === 'scambio_socio_lar' ? 4 : 2)
        )
      );

      const entry: CircularWasteEntry = {
        id: `CIR-${Math.floor(600 + Math.random() * 399)}`,
        agriturismoId: input.agriturismoId,
        agriturismoName: structureName,
        streamType: input.streamType,
        materialLabel: input.materialLabel.trim(),
        cerCode: input.cerCode.trim(),
        quantityKg: input.quantityKg,
        destination: input.destination,
        partnerName: input.partnerName.trim(),
        co2SavedKg,
        iso21401ContributionPoints: isoPoints,
        recordedAt: new Date().toISOString(),
        status: input.destination === 'scambio_socio_lar' ? 'disponibile' : 'conferito',
        synced: isOnline,
      };

      const syncEntry = enqueueSyncOperation(
        'ECONOMIA_CIRCOLARE',
        `Conferimento circolare ${entry.materialLabel} (${entry.quantityKg} kg)`,
        activeProfile.fullName
      );

      setAppState((prev) => {
        const nextCircular = [entry, ...prev.circularEntries];
        pushRemoteMutation('/api/workspace/slice', 'PUT', {
          moduleKey: 'circularEntries',
          payload: nextCircular,
        });
        return {
          ...prev,
          circularEntries: nextCircular,
          syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
        };
      });

      return entry;
    },
    [activeProfile.fullName, appState.agriturismi, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const updateCircularEntryStatus = useCallback(
    (entryId: string, status: CircularWasteEntry['status'], partnerName?: string) => {
      const syncEntry = enqueueSyncOperation(
        'ECONOMIA_CIRCOLARE',
        `Aggiornamento flusso circolare ${entryId} → ${status}`,
        activeProfile.fullName
      );

      setAppState((prev) => {
        const nextCircular = prev.circularEntries.map((item) =>
          item.id === entryId
            ? {
                ...item,
                status,
                partnerName: partnerName !== undefined ? partnerName : item.partnerName,
                synced: isOnline,
              }
            : item
        );
        pushRemoteMutation('/api/workspace/slice', 'PUT', {
          moduleKey: 'circularEntries',
          payload: nextCircular,
        });
        return {
          ...prev,
          circularEntries: nextCircular,
          syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
        };
      });
    },
    [activeProfile.fullName, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const addEnergyReading = useCallback(
    (input: NewEnergyReadingInput): EnergyReading => {
      const structure = appState.agriturismi.find((a) => a.id === input.agriturismoId);
      const structureName = structure?.name ?? 'Podere San Giorgio';
      const entry: EnergyReading = {
        id: `ENR-${Math.floor(300 + Math.random() * 699)}`,
        agriturismoId: input.agriturismoId,
        agriturismoName: structureName,
        podCode: input.podCode.trim().toUpperCase(),
        monthLabel: input.monthLabel.trim(),
        utilityType: input.utilityType ?? 'Elettricità',
        consumptionUnit: input.consumptionUnit ?? 'kWh',
        kwhConsumed: input.kwhConsumed,
        kwhProducedSolar: input.kwhProducedSolar,
        kwhSharedCer: input.kwhSharedCer,
        billTotalEur: input.billTotalEur,
        peakAlert: input.peakAlert,
        peakNote: input.peakNote.trim(),
        recordedAt: new Date().toISOString(),
        synced: isOnline,
      };

      const syncEntry = enqueueSyncOperation(
        'SMART_ENERGY_CER',
        `Lettura energia ${entry.monthLabel} · ${structureName} (${entry.kwhSharedCer} kWh CER)`,
        activeProfile.fullName
      );

      setAppState((prev) => ({
        ...prev,
        energyReadings: [entry, ...prev.energyReadings],
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      pushRemoteMutation('/api/energy-readings', 'POST', entry);

      return entry;
    },
    [activeProfile.fullName, appState.agriturismi, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const saveGrantDossier = useCallback(
    (input: NewGrantDossierInput): SavedGrantDossier => {
      const structure = appState.agriturismi.find((a) => a.id === input.agriturismoId);
      const structureName = structure?.name ?? 'Podere San Giorgio';
      const dossier: SavedGrantDossier = {
        id: `FAS-${Math.floor(100 + Math.random() * 899)}`,
        grantId: input.grantId,
        grantTitle: input.grantTitle,
        agriturismoId: input.agriturismoId,
        agriturismoName: structureName,
        compatibilityPct: input.compatibilityPct,
        estimatedGrantEur: input.estimatedGrantEur,
        status: 'in_preparazione',
        createdAt: new Date().toISOString(),
        synced: isOnline,
      };

      const syncEntry = enqueueSyncOperation(
        'BANDO_FINANZA',
        `Fascicolo bando ${input.grantId} · ${structureName}`,
        activeProfile.fullName
      );

      const nextDossiers = [
        dossier,
        ...appState.grantDossiers.filter(
          (d) => !(d.grantId === input.grantId && d.agriturismoId === input.agriturismoId)
        ),
      ];

      setAppState((prev) => ({
        ...prev,
        grantDossiers: nextDossiers,
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      pushRemoteMutation('/api/workspace/slice', 'PUT', {
        moduleKey: 'grantDossiers',
        payload: nextDossiers,
      });

      return dossier;
    },
    [activeProfile.fullName, appState.agriturismi, appState.grantDossiers, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const addDamagePhotoRecord = useCallback(
    (input: NewDamagePhotoInput): DamagePhotoRecord => {
      const structure = appState.agriturismi.find((a) => a.id === input.agriturismoId);
      const structureName = structure?.name ?? 'Podere San Giorgio';
      const now = new Date();
      const record: DamagePhotoRecord = {
        id: `DMG-${Math.floor(710 + Math.random() * 289)}`,
        agriturismoId: input.agriturismoId,
        agriturismoName: structureName,
        eventType: input.eventType,
        assetAffected: input.assetAffected.trim(),
        latitude: input.latitude,
        longitude: input.longitude,
        gpsAccuracyLabel: input.gpsAccuracyLabel,
        capturedAt: now.toISOString(),
        timestampDisplay: `${now.toLocaleDateString('it-IT')} ${now.toLocaleTimeString('it-IT')} CET`,
        sha256Fingerprint: input.sha256Fingerprint,
        photoDataUrl: input.photoDataUrl,
        notes: input.notes.trim(),
        authorName: activeProfile.fullName,
        synced: isOnline,
      };

      const syncEntry = enqueueSyncOperation(
        'DANNO_METEO_ARPAE',
        `Perizia fotografica ${record.eventType} · ${structureName}`,
        activeProfile.fullName
      );

      const nextPhotos = [record, ...appState.damagePhotos];

      setAppState((prev) => ({
        ...prev,
        damagePhotos: nextPhotos,
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      pushRemoteMutation('/api/workspace/slice', 'PUT', {
        moduleKey: 'damagePhotos',
        payload: nextPhotos,
      });

      return record;
    },
    [activeProfile.fullName, appState.agriturismi, appState.damagePhotos, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const addSurplusListing = useCallback(
    (input: NewSurplusListingInput): SurplusUrgencyListing => {
      const structure = appState.agriturismi.find((a) => a.id === input.agriturismoId);
      const listing: SurplusUrgencyListing = {
        id: `ECC-${Math.floor(310 + Math.random() * 689)}`,
        listingType: input.listingType,
        agriturismoId: input.agriturismoId,
        agriturismoName: structure?.name ?? 'Podere San Giorgio',
        province: structure?.province ?? 'BO',
        productName: input.productName.trim(),
        category: input.category,
        quantity: input.quantity,
        unit: input.unit.trim(),
        expiryDate: input.expiryDate,
        pickupWindow: input.pickupWindow.trim(),
        notes: input.notes.trim(),
        status: 'aperto',
        createdAt: new Date().toISOString(),
        synced: isOnline,
      };

      const syncEntry = enqueueSyncOperation(
        'MAGAZZINO_ECCEDENZE',
        `${listing.listingType.toUpperCase()}: ${listing.productName} (${listing.quantity} ${listing.unit})`,
        activeProfile.fullName
      );

      setAppState((prev) => ({
        ...prev,
        surplusListings: [listing, ...prev.surplusListings],
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      pushRemoteMutation('/api/surplus', 'POST', listing);

      return listing;
    },
    [activeProfile.fullName, appState.agriturismi, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const updateSurplusStatus = useCallback(
    (
      listingId: string,
      status: SurplusUrgencyListing['status'],
      claimedByStructure?: string
    ) => {
      const target = appState.surplusListings.find((item) => item.id === listingId);
      const syncEntry = enqueueSyncOperation(
        'MAGAZZINO_ECCEDENZE',
        `Aggiornamento annuncio ${listingId} → ${status}`,
        activeProfile.fullName
      );

      setAppState((prev) => ({
        ...prev,
        surplusListings: prev.surplusListings.map((item) =>
          item.id === listingId
            ? {
                ...item,
                status,
                claimedByStructure:
                  claimedByStructure !== undefined ? claimedByStructure : item.claimedByStructure,
                synced: isOnline,
              }
            : item
        ),
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      if (target) {
        pushRemoteMutation('/api/surplus', 'POST', {
          ...target,
          status,
          claimedByStructure:
            claimedByStructure !== undefined ? claimedByStructure : target.claimedByStructure,
        });
      }
    },
    [activeProfile.fullName, appState.surplusListings, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const saveQuantumRoutePlan = useCallback(
    (input: NewQuantumRouteInput): QuantumRoutePlan => {
      const plan: QuantumRoutePlan = {
        id: `QBO-${Math.floor(100 + Math.random() * 899)}`,
        depotName: input.depotName,
        orderedStops: input.orderedStops,
        totalDistanceKm: input.totalDistanceKm,
        baselineDistanceKm: input.baselineDistanceKm,
        quboEnergy: input.quboEnergy,
        iterations: input.iterations,
        createdAt: new Date().toISOString(),
        synced: isOnline,
      };

      const syncEntry = enqueueSyncOperation(
        'PERCORSO_QUANTUM',
        `Percorso QUBO ${plan.id}: ${plan.totalDistanceKm} km (${plan.orderedStops.length} tappe)`,
        activeProfile.fullName
      );

      setAppState((prev) => {
        const nextRoutes = [plan, ...prev.quantumRoutes];
        pushRemoteMutation('/api/workspace/slice', 'PUT', {
          moduleKey: 'quantumRoutes',
          payload: nextRoutes,
        });
        return {
          ...prev,
          quantumRoutes: nextRoutes,
          syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
        };
      });

      return plan;
    },
    [activeProfile.fullName, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const addMaintenanceItem = useCallback(
    (input: NewMaintenanceItemInput): MaintenanceScheduleItem => {
      const structure = appState.agriturismi.find((a) => a.id === input.agriturismoId);
      const structureName = structure?.name ?? 'Podere San Giorgio';
      const item: MaintenanceScheduleItem = {
        id: `MNT-${Math.floor(200 + Math.random() * 799)}`,
        agriturismoId: input.agriturismoId,
        agriturismoName: structureName,
        assetName: input.assetName.trim(),
        category: input.category,
        dueDate: input.dueDate,
        intervalMonths: input.intervalMonths,
        meterReading: input.meterReading.trim(),
        lastCompletedAt: new Date().toISOString().slice(0, 10),
        notes: input.notes.trim(),
        synced: isOnline,
      };

      const calendarCategory: FieldLogCategory =
        input.category === 'Impianto Cantina' ? 'cantina' : 'campagna';

      const linkedCalendarLog: FieldLogEntry = {
        id: `LOG-MNT-${Date.now().toString(36).toUpperCase()}`,
        agriturismoId: input.agriturismoId,
        agriturismoName: structureName,
        authorName: activeProfile.fullName,
        authorRole: activeProfile.role,
        category: calendarCategory,
        title: `Scadenza manutenzione: ${item.assetName}`,
        quantityLabel: `${item.category}${item.meterReading ? ` · ${item.meterReading}` : ''}`,
        notes:
          item.notes ||
          `Controllo programmato ogni ${item.intervalMonths} mesi (generato automaticamente da Mezzi & Manutenzioni).`,
        scheduledDate: item.dueDate,
        completed: false,
        timestamp: new Date().toISOString(),
        synced: isOnline,
      };

      const syncEntry = enqueueSyncOperation(
        'SHARING_ATTREZZATURE',
        `Nuova scadenza manutenzione: ${item.assetName} (registrata anche in Calendario Campagna/Cantina)`,
        activeProfile.fullName
      );

      setAppState((prev) => ({
        ...prev,
        maintenanceItems: [item, ...prev.maintenanceItems],
        fieldLogs: [linkedCalendarLog, ...prev.fieldLogs],
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      pushRemoteMutation('/api/maintenance', 'POST', item);
      pushRemoteMutation('/api/field-logs', 'POST', linkedCalendarLog);

      return item;
    },
    [activeProfile.fullName, activeProfile.role, appState.agriturismi, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const completeMaintenanceItem = useCallback(
    (itemId: string) => {
      const target = appState.maintenanceItems.find((m) => m.id === itemId);
      const syncEntry = enqueueSyncOperation(
        'SHARING_ATTREZZATURE',
        `Manutenzione completata ${itemId}`,
        activeProfile.fullName
      );

      let updatedItem: MaintenanceScheduleItem | null = null;
      if (target) {
        const nextDue = new Date();
        nextDue.setMonth(nextDue.getMonth() + target.intervalMonths);
        updatedItem = {
          ...target,
          lastCompletedAt: new Date().toISOString().slice(0, 10),
          dueDate: nextDue.toISOString().slice(0, 10),
          synced: isOnline,
        };
      }

      setAppState((prev) => ({
        ...prev,
        maintenanceItems: prev.maintenanceItems.map((m) =>
          m.id === itemId && updatedItem ? updatedItem : m
        ),
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      if (updatedItem) {
        pushRemoteMutation('/api/maintenance', 'POST', updatedItem);
      }
    },
    [activeProfile.fullName, appState.maintenanceItems, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const bookSharedEquipment = useCallback(
    (input: NewEquipmentBookingInput): EquipmentBooking => {
      const booking: EquipmentBooking = {
        id: `EQB-${Math.floor(410 + Math.random() * 589)}`,
        equipmentId: input.equipmentId,
        equipmentName: input.equipmentName,
        ownerAgriturismoName: input.ownerAgriturismoName,
        borrowerAgriturismoName: input.borrowerAgriturismoName,
        startDate: input.startDate,
        endDate: input.endDate,
        purpose: input.purpose.trim(),
        status: 'prenotata',
        createdAt: new Date().toISOString(),
        synced: isOnline,
      };

      const syncEntry = enqueueSyncOperation(
        'SHARING_ATTREZZATURE',
        `Prenotazione attrezzatura: ${booking.equipmentName} (${booking.startDate})`,
        activeProfile.fullName
      );

      setAppState((prev) => ({
        ...prev,
        equipmentBookings: [booking, ...prev.equipmentBookings],
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      pushRemoteMutation('/api/equipment-bookings', 'POST', booking);

      return booking;
    },
    [activeProfile.fullName, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const toggleEquipmentBookingStatus = useCallback(
    (bookingId: string) => {
      const target = appState.equipmentBookings.find((eb) => eb.id === bookingId);
      const updated = target
        ? {
            ...target,
            status: (target.status === 'prenotata' ? 'restituita' : 'prenotata') as EquipmentBooking['status'],
            synced: isOnline,
          }
        : null;
      const syncEntry = enqueueSyncOperation(
        'SHARING_ATTREZZATURE',
        `Aggiornamento prestito attrezzatura ${bookingId}`,
        activeProfile.fullName
      );

      setAppState((prev) => ({
        ...prev,
        equipmentBookings: prev.equipmentBookings.map((eb) =>
          eb.id === bookingId && updated ? updated : eb
        ),
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));

      if (updated) {
        pushRemoteMutation('/api/equipment-bookings', 'POST', updated);
      }
    },
    [activeProfile.fullName, appState.equipmentBookings, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const updateNis2ChecklistStatus = useCallback(
    (itemId: string, status: Nis2ControlStatus, notes?: string) => {
      const target = appState.nis2Checklist.find((item) => item.id === itemId);
      const updated = target
        ? { ...target, status, notes: notes !== undefined ? notes : target.notes }
        : null;
      const syncEntry = enqueueSyncOperation(
        'NIS2_SICUREZZA_INCIDENT',
        `Checklist NIS2 ${itemId} → ${status}`,
        activeProfile.fullName
      );
      setAppState((prev) => ({
        ...prev,
        nis2Checklist: prev.nis2Checklist.map((item) =>
          item.id === itemId && updated ? updated : item
        ),
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));
      if (updated) {
        pushRemoteMutation('/api/compliance/records', 'POST', {
          id: updated.id,
          recordKind: 'nis2_checklist',
          payload: updated,
        });
      }
    },
    [activeProfile.fullName, appState.nis2Checklist, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const updateIctSupplierStatus = useCallback(
    (supplierId: string, status: IctSupplierStatus) => {
      const target = appState.ictSuppliers.find((s) => s.id === supplierId);
      const updated = target
        ? { ...target, status, lastAuditDate: new Date().toISOString().slice(0, 10) }
        : null;
      const syncEntry = enqueueSyncOperation(
        'NIS2_SICUREZZA_INCIDENT',
        `Stato fornitore ICT ${supplierId} → ${status}`,
        activeProfile.fullName
      );
      setAppState((prev) => ({
        ...prev,
        ictSuppliers: prev.ictSuppliers.map((s) =>
          s.id === supplierId && updated ? updated : s
        ),
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));
      if (updated) {
        pushRemoteMutation('/api/compliance/records', 'POST', {
          id: updated.id,
          recordKind: 'ict_supplier',
          payload: updated,
        });
      }
    },
    [activeProfile.fullName, appState.ictSuppliers, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const addIctSupplier = useCallback(
    (input: NewIctSupplierInput): IctSupplierRecord => {
      const supplier: IctSupplierRecord = {
        id: `SUP-${Math.floor(10 + Math.random() * 89)}`,
        name: input.name.trim(),
        serviceCategory: input.serviceCategory.trim(),
        agriturismoScope: input.agriturismoScope.trim(),
        criticality: input.criticality,
        iso27001Certified: input.iso27001Certified,
        mfaEnforced: input.mfaEnforced,
        lastAuditDate: new Date().toISOString().slice(0, 10),
        status: input.mfaEnforced && input.iso27001Certified ? 'operativo' : 'attenzione',
        contactEmail: input.contactEmail.trim(),
      };
      const syncEntry = enqueueSyncOperation(
        'NIS2_SICUREZZA_INCIDENT',
        `Nuovo fornitore ICT censito: ${supplier.name}`,
        activeProfile.fullName
      );
      setAppState((prev) => ({
        ...prev,
        ictSuppliers: [supplier, ...prev.ictSuppliers],
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));
      pushRemoteMutation('/api/compliance/records', 'POST', {
        id: supplier.id,
        recordKind: 'ict_supplier',
        payload: supplier,
      });
      return supplier;
    },
    [activeProfile.fullName, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const createNis2Incident = useCallback(
    (input: NewNis2IncidentInput): Nis2IncidentRecord => {
      const incident: Nis2IncidentRecord = {
        id: `INC-NIS2-${Math.floor(10 + Math.random() * 89)}`,
        title: input.title.trim(),
        category: input.category,
        agriturismoName: input.agriturismoName,
        severity: input.severity,
        detectedAt: new Date().toISOString(),
        completedSteps: [],
        csirtDraft: '',
        status: 'aperto',
        synced: isOnline,
      };
      const syncEntry = enqueueSyncOperation(
        'NIS2_SICUREZZA_INCIDENT',
        `Aperto incidente NIS2 ${incident.id} (${incident.severity})`,
        activeProfile.fullName
      );
      setAppState((prev) => ({
        ...prev,
        nis2Incidents: [incident, ...prev.nis2Incidents],
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));
      pushRemoteMutation('/api/compliance/records', 'POST', {
        id: incident.id,
        recordKind: 'nis2_incident',
        payload: incident,
      });
      return incident;
    },
    [activeProfile.fullName, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const toggleNis2IncidentStep = useCallback(
    (incidentId: string, stepId: string) => {
      const target = appState.nis2Incidents.find((inc) => inc.id === incidentId);
      const updated = target
        ? {
            ...target,
            completedSteps: target.completedSteps.includes(stepId)
              ? target.completedSteps.filter((s) => s !== stepId)
              : [...target.completedSteps, stepId],
          }
        : null;
      setAppState((prev) => ({
        ...prev,
        nis2Incidents: prev.nis2Incidents.map((inc) =>
          inc.id === incidentId && updated ? updated : inc
        ),
      }));
      if (updated) {
        pushRemoteMutation('/api/compliance/records', 'POST', {
          id: updated.id,
          recordKind: 'nis2_incident',
          payload: updated,
        });
      }
    },
    [appState.nis2Incidents, pushRemoteMutation]
  );

  const updateNis2IncidentDraft = useCallback(
    (incidentId: string, csirtDraft: string, status?: Nis2IncidentRecord['status']) => {
      const syncEntry = enqueueSyncOperation(
        'NIS2_SICUREZZA_INCIDENT',
        `Aggiornamento notifica CSIRT ${incidentId}${status ? ` (${status})` : ''}`,
        activeProfile.fullName
      );
      const nowIso = new Date().toISOString();
      const target = appState.nis2Incidents.find((inc) => inc.id === incidentId);
      const nextStatus = status ?? target?.status ?? 'aperto';
      const updated: Nis2IncidentRecord | null = target
        ? {
            ...target,
            csirtDraft,
            status: nextStatus,
            earlyWarningSentAt:
              nextStatus === 'allerta_24h_inviata' && !target.earlyWarningSentAt
                ? nowIso
                : target.earlyWarningSentAt,
            fullReportSentAt:
              nextStatus === 'notifica_72h_completata' && !target.fullReportSentAt
                ? nowIso
                : target.fullReportSentAt,
            synced: isOnline,
          }
        : null;
      setAppState((prev) => ({
        ...prev,
        nis2Incidents: prev.nis2Incidents.map((inc) =>
          inc.id === incidentId && updated ? updated : inc
        ),
        syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
      }));
      if (updated) {
        pushRemoteMutation('/api/compliance/records', 'POST', {
          id: updated.id,
          recordKind: 'nis2_incident',
          payload: updated,
        });
      }
    },
    [activeProfile.fullName, appState.nis2Incidents, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const addEncryptedDocument = useCallback(
    (input: NewEncryptedDocInput): EncryptedVaultDocument => {
      const doc: EncryptedVaultDocument = {
        id: `E2E-${Math.floor(100 + Math.random() * 899)}`,
        title: input.title.trim(),
        category: input.category,
        agriturismoName: input.agriturismoName,
        algorithm: 'AES-GCM-256',
        pqcHybridMode: 'ECDH-P256 + Mock ML-KEM-768 / ML-DSA-65',
        ivBase64: input.ivBase64,
        ciphertextBase64: input.ciphertextBase64,
        sha256Digest: input.sha256Digest,
        keyFingerprint: input.keyFingerprint,
        createdBy: activeProfile.fullName,
        createdAt: new Date().toISOString(),
        synced: isOnline,
      };
      const syncEntry = enqueueSyncOperation(
        'CRYPTO_E2E_DOCUMENTO',
        `Documento cifrato AES-GCM-256: ${doc.title}`,
        activeProfile.fullName
      );
      setAppState((prev) => {
        const nextDocs = [doc, ...prev.encryptedDocs];
        pushRemoteMutation('/api/workspace/slice', 'PUT', {
          moduleKey: 'encryptedDocs',
          payload: nextDocs,
        });
        return {
          ...prev,
          encryptedDocs: nextDocs,
          syncQueue: isOnline ? prev.syncQueue : [syncEntry, ...prev.syncQueue],
        };
      });
      return doc;
    },
    [activeProfile.fullName, enqueueSyncOperation, isOnline, pushRemoteMutation]
  );

  const deleteEncryptedDocument = useCallback(
    (docId: string) => {
      setAppState((prev) => {
        const nextDocs = prev.encryptedDocs.filter((d) => d.id !== docId);
        pushRemoteMutation('/api/workspace/slice', 'PUT', {
          moduleKey: 'encryptedDocs',
          payload: nextDocs,
        });
        return {
          ...prev,
          encryptedDocs: nextDocs,
        };
      });
    },
    [pushRemoteMutation]
  );

  const addSecureVaultMessage = useCallback(
    (content: string, ttlSeconds: number): SecureVaultMessage => {
      const now = Date.now();
      const msg: SecureVaultMessage = {
        id: `VLT-${now.toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`,
        senderName: activeProfile.fullName,
        senderRole: activeProfile.role,
        structureId: activeProfile.structureId ?? 'DIRETTIVO-BO',
        content: content.trim(),
        createdAt: new Date(now).toISOString(),
        expiresAt: new Date(now + ttlSeconds * 1000).toISOString(),
        ttlSeconds,
      };
      setAppState((prev) => ({
        ...prev,
        secureVaultMessages: [...prev.secureVaultMessages, msg],
      }));

      pushRemoteMutation('/api/vault', 'POST', {
        encryptedPayload: btoa(unescape(encodeURIComponent(msg.content))),
        iv: `vlt-${now.toString(36)}`,
        expiresAt: msg.expiresAt,
      });

      return msg;
    },
    [activeProfile.fullName, activeProfile.role, activeProfile.structureId, pushRemoteMutation]
  );

  const purgeExpiredVaultMessages = useCallback(() => {
    const now = Date.now();
    setAppState((prev) => {
      const activeOnly = prev.secureVaultMessages.filter(
        (m) => new Date(m.expiresAt).getTime() > now
      );
      if (activeOnly.length === prev.secureVaultMessages.length) return prev;
      return {
        ...prev,
        secureVaultMessages: activeOnly,
      };
    });
  }, []);

  const toggleEmergencyStep = useCallback(
    (stepId: string) => {
      const exists = appState.emergencyCheckedIds.includes(stepId);
      const nextChecked = exists
        ? appState.emergencyCheckedIds.filter((id) => id !== stepId)
        : [...appState.emergencyCheckedIds, stepId];
      setAppState((prev) => ({
        ...prev,
        emergencyCheckedIds: nextChecked,
      }));
      pushRemoteMutation('/api/workspace/slice', 'PUT', {
        moduleKey: 'emergencyCheckedIds',
        payload: nextChecked,
      });
    },
    [appState.emergencyCheckedIds, pushRemoteMutation]
  );

  const resetEmergencyChecklist = useCallback(() => {
    setAppState((prev) => ({
      ...prev,
      emergencyCheckedIds: [],
    }));
    pushRemoteMutation('/api/workspace/slice', 'PUT', {
      moduleKey: 'emergencyCheckedIds',
      payload: [],
    });
  }, [pushRemoteMutation]);

  const addCopilotDoc = useCallback(
    (input: {
      topicType: CopilotDocTopicType;
      targetName: string;
      title: string;
      content: string;
    }): CopilotKnowledgeDoc => {
      const doc: CopilotKnowledgeDoc = {
        id: `DOC-COP-${Date.now().toString(36).toUpperCase()}`,
        topicType: input.topicType,
        targetName: input.targetName.trim(),
        title: input.title.trim(),
        content: input.content.trim(),
        updatedBy: activeProfile.fullName,
        updatedAt: new Date().toISOString(),
      };
      setAppState((prev) => ({
        ...prev,
        copilotDocs: [doc, ...prev.copilotDocs],
      }));
      if (isOnline && user) {
        void apiFetchJson('/api/copilot-docs', {
          method: 'POST',
          body: JSON.stringify({
            externalId: doc.id,
            topicType: doc.topicType,
            targetName: doc.targetName,
            title: doc.title,
            content: doc.content,
          }),
        });
      }
      return doc;
    },
    [activeProfile.fullName, isOnline, user]
  );

  const deleteCopilotDoc = useCallback(
    (docId: string) => {
      setAppState((prev) => ({
        ...prev,
        copilotDocs: prev.copilotDocs.filter((d) => d.id !== docId),
      }));
      if (isOnline && user) {
        void apiFetchJson(`/api/copilot-docs/${encodeURIComponent(docId)}`, {
          method: 'DELETE',
        });
      }
    },
    [isOnline, user]
  );

  const addGrantOpportunity = useCallback((input: NewGrantInput): GrantOpportunity => {
    const grant: GrantOpportunity = {
      id: `BND-${Date.now().toString(36).toUpperCase()}`,
      code: input.code.trim(),
      program: input.program.trim(),
      title: input.title.trim(),
      focusArea: input.focusArea,
      aidIntensityPct: input.aidIntensityPct,
      maxGrantEur: input.maxGrantEur,
      deadlineLabel: input.deadlineLabel.trim(),
      eligibleProvinces: input.eligibleProvinces.length > 0 ? input.eligibleProvinces : ['BO'],
      summary: input.summary.trim(),
      published: true,
      staffNote: input.staffNote?.trim() || undefined,
    };
    setAppState((prev) => {
      const nextGrants = [grant, ...prev.grants];
      pushRemoteMutation('/api/workspace/slice', 'PUT', {
        moduleKey: 'grants',
        payload: nextGrants,
      });
      return {
        ...prev,
        grants: nextGrants,
      };
    });
    return grant;
  }, [pushRemoteMutation]);

  const toggleGrantPublished = useCallback(
    (grantId: string) => {
      setAppState((prev) => {
        const nextGrants = prev.grants.map((g) =>
          g.id === grantId ? { ...g, published: g.published === false } : g
        );
        pushRemoteMutation('/api/workspace/slice', 'PUT', {
          moduleKey: 'grants',
          payload: nextGrants,
        });
        return {
          ...prev,
          grants: nextGrants,
        };
      });
    },
    [pushRemoteMutation]
  );

  const addAdoptableProject = useCallback(
    (input: NewAdoptableProjectInput): AdoptableProject => {
      const structure = appState.agriturismi.find((a) => a.id === input.agriturismoId);
      const project: AdoptableProject = {
        id: `PRJ-${Date.now().toString(36).toUpperCase()}`,
        kind: input.kind,
        agriturismoId: input.agriturismoId,
        agriturismoName: structure?.name ?? 'Podere San Giorgio',
        title: input.title.trim(),
        annualContributionEur: input.annualContributionEur,
        rewardIncluded: input.rewardIncluded.trim(),
        availableUnits: input.availableUnits,
        description: input.description.trim(),
      };
      setAppState((prev) => ({
        ...prev,
        adoptableProjects: [project, ...prev.adoptableProjects],
      }));
      pushRemoteMutation('/api/adoptable-projects', 'POST', project);
      return project;
    },
    [appState.agriturismi, pushRemoteMutation]
  );

  const addFarmEvent = useCallback(
    (input: NewFarmEventInput): FarmEvent => {
      const structure = appState.agriturismi.find((a) => a.id === input.agriturismoId);
      const evt: FarmEvent = {
        id: `EVT-${Date.now().toString(36).toUpperCase()}`,
        agriturismoId: input.agriturismoId,
        agriturismoName: structure?.name ?? 'Podere San Giorgio',
        title: input.title.trim(),
        dateLabel: input.dateLabel.trim(),
        category: input.category,
        seatsLeft: input.seatsLeft,
        priceEur: input.priceEur,
      };
      const nextEvents = [evt, ...appState.farmEvents];
      setAppState((prev) => ({
        ...prev,
        farmEvents: nextEvents,
      }));
      pushRemoteMutation('/api/workspace/slice', 'PUT', {
        moduleKey: 'farmEvents',
        payload: nextEvents,
      });
      return evt;
    },
    [appState.agriturismi, appState.farmEvents, pushRemoteMutation]
  );

  const upsertLegalSection = useCallback(
    (input: {
      id?: string;
      category: LegalSectionCategory;
      referenceBadge: string;
      title: string;
      body: string;
    }): LegalComplianceSection => {
      const nowIso = new Date().toISOString();
      const entry: LegalComplianceSection = {
        id: input.id ?? `LEG-${Date.now().toString(36).toUpperCase()}`,
        category: input.category,
        referenceBadge: input.referenceBadge.trim(),
        title: input.title.trim(),
        body: input.body.trim(),
        updatedAt: nowIso,
        updatedBy: activeProfile.fullName,
      };
      setAppState((prev) => {
        const exists = prev.legalSections.some((s) => s.id === entry.id);
        return {
          ...prev,
          legalSections: exists
            ? prev.legalSections.map((s) => (s.id === entry.id ? entry : s))
            : [...prev.legalSections, entry],
        };
      });
      pushRemoteMutation('/api/compliance/records', 'POST', {
        id: entry.id,
        recordKind: 'legal_section',
        payload: entry,
      });
      return entry;
    },
    [activeProfile.fullName, pushRemoteMutation]
  );

  const deleteLegalSection = useCallback(
    (sectionId: string) => {
      setAppState((prev) => ({
        ...prev,
        legalSections: prev.legalSections.filter((s) => s.id !== sectionId),
      }));
      pushRemoteMutation(`/api/compliance/records/${encodeURIComponent(sectionId)}`, 'DELETE');
    },
    [pushRemoteMutation]
  );

  const markLegalChecked = useCallback(
    (timestampIso: string) => {
      setAppState((prev) => {
        pushRemoteMutation('/api/workspace/slice', 'PUT', {
          moduleKey: 'metaTimestamps',
          payload: {
            legalLastCheckedAt: timestampIso,
            nis2LastRuleCheckAt: prev.nis2LastRuleCheckAt,
            nis2RuleCheckSummary: prev.nis2RuleCheckSummary,
            isoLastRuleCheckAt: prev.isoLastRuleCheckAt,
            isoRuleCheckSummary: prev.isoRuleCheckSummary,
            grantsLastRefreshedAt: prev.grantsLastRefreshedAt,
          },
        });
        return {
          ...prev,
          legalLastCheckedAt: timestampIso,
        };
      });
    },
    [pushRemoteMutation]
  );

  const addNis2ChecklistItem = useCallback(
    (input: {
      articleRef: string;
      domain: string;
      requirement: string;
      evidenceHint: string;
    }): Nis2ChecklistItem => {
      const item: Nis2ChecklistItem = {
        id: `NIS2-${Date.now().toString(36).toUpperCase()}`,
        articleRef: input.articleRef.trim(),
        domain: input.domain.trim(),
        requirement: input.requirement.trim(),
        evidenceHint: input.evidenceHint.trim(),
        status: 'parziale',
        notes: `Aggiunto da ${activeProfile.fullName} il ${new Date().toLocaleDateString('it-IT')}.`,
      };
      setAppState((prev) => ({
        ...prev,
        nis2Checklist: [item, ...prev.nis2Checklist],
      }));
      pushRemoteMutation('/api/compliance/records', 'POST', {
        id: item.id,
        recordKind: 'nis2_checklist',
        payload: item,
      });
      return item;
    },
    [activeProfile.fullName, pushRemoteMutation]
  );

  const markNis2RuleChecked = useCallback(
    (summary: string) => {
      const nowIso = new Date().toISOString();
      setAppState((prev) => {
        pushRemoteMutation('/api/workspace/slice', 'PUT', {
          moduleKey: 'metaTimestamps',
          payload: {
            legalLastCheckedAt: prev.legalLastCheckedAt,
            nis2LastRuleCheckAt: nowIso,
            nis2RuleCheckSummary: summary,
            isoLastRuleCheckAt: prev.isoLastRuleCheckAt,
            isoRuleCheckSummary: prev.isoRuleCheckSummary,
            grantsLastRefreshedAt: prev.grantsLastRefreshedAt,
          },
        });
        return {
          ...prev,
          nis2LastRuleCheckAt: nowIso,
          nis2RuleCheckSummary: summary,
        };
      });
    },
    [pushRemoteMutation]
  );

  const addAcademyCourse = useCallback(
    (input: {
      topic: AcademyTopic;
      title: string;
      targetRoles?: string[];
      durationMinutes: number;
      summary: string;
      keyPoints: string[];
      manualSections: AcademyManualSection[];
      fallbackQuiz?: AcademyQuizQuestion[];
    }): AcademyCourse => {
      const cleanTitle = input.title.trim();
      const firstPoint = input.keyPoints[0] ?? input.summary.trim();
      const defaultQuiz: AcademyQuizQuestion[] =
        input.fallbackQuiz && input.fallbackQuiz.length > 0
          ? input.fallbackQuiz
          : [
              {
                question: `Qual è il punto operativo chiave del manuale "${cleanTitle}"?`,
                options: [
                  firstPoint,
                  'Rimandare la verifica alla stagione successiva',
                  'Delegare senza alcuna registrazione scritta',
                ],
                correctIndex: 0,
                explanation: `Il manuale aziendale evidenzia: ${firstPoint}`,
              },
              {
                question: `Chi è tenuto ad applicare la procedura "${cleanTitle}" in agriturismo?`,
                options: [
                  'Solo gli ospiti esterni al check-out',
                  'Il personale e i responsabili indicati nelle sezioni del manuale',
                  'Nessuno, è solo materiale promozionale',
                ],
                correctIndex: 1,
                explanation:
                  'Ogni manuale operativo L.A.R. definisce i ruoli aziendali responsabili della corretta esecuzione.',
              },
            ];

      const course: AcademyCourse = {
        id: `CRS-OWN-${Date.now().toString(36).toUpperCase()}`,
        topic: input.topic,
        title: cleanTitle,
        targetRoles: input.targetRoles,
        durationMinutes: Math.max(3, input.durationMinutes),
        summary: input.summary.trim(),
        keyPoints: input.keyPoints.filter((k) => k.trim().length > 0),
        manualSections: input.manualSections.filter((s) => s.heading.trim() && s.content.trim()),
        fallbackQuiz: defaultQuiz,
      };

      setAppState((prev) => ({
        ...prev,
        customAcademyCourses: [course, ...(prev.customAcademyCourses ?? [])],
      }));
      pushRemoteMutation('/api/academy/courses', 'POST', course);
      return course;
    },
    [pushRemoteMutation]
  );

  const markIsoRuleChecked = useCallback(
    (summary: string, extraItems?: IsoChecklistItem[]) => {
      const nowIso = new Date().toISOString();
      const existingIds = new Set(appState.isoChecklist.map((i) => i.id));
      const newOnes = (extraItems ?? []).filter((item) => !existingIds.has(item.id));
      setAppState((prev) => {
        pushRemoteMutation('/api/workspace/slice', 'PUT', {
          moduleKey: 'metaTimestamps',
          payload: {
            legalLastCheckedAt: prev.legalLastCheckedAt,
            nis2LastRuleCheckAt: prev.nis2LastRuleCheckAt,
            nis2RuleCheckSummary: prev.nis2RuleCheckSummary,
            isoLastRuleCheckAt: nowIso,
            isoRuleCheckSummary: summary,
            grantsLastRefreshedAt: prev.grantsLastRefreshedAt,
          },
        });
        return {
          ...prev,
          isoChecklist: newOnes.length > 0 ? [...prev.isoChecklist, ...newOnes] : prev.isoChecklist,
          isoLastRuleCheckAt: nowIso,
          isoRuleCheckSummary: summary,
        };
      });
      for (const item of newOnes) {
        pushRemoteMutation('/api/compliance/records', 'POST', {
          id: item.id,
          recordKind: 'iso_checklist',
          payload: item,
        });
      }
    },
    [appState.isoChecklist, pushRemoteMutation]
  );

  const refreshGrantsCatalog = useCallback(
    (incomingGrants?: GrantOpportunity[]) => {
      const nowIso = new Date().toISOString();
      const base = appState.grants;
      let nextGrants: GrantOpportunity[];
      if (!incomingGrants || incomingGrants.length === 0) {
        nextGrants = base.map((g) => ({ ...g, updatedAt: nowIso }));
      } else {
        const byId = new Map(base.map((g) => [g.id, g]));
        for (const nextG of incomingGrants) {
          byId.set(nextG.id, { ...nextG, published: true, updatedAt: nowIso });
        }
        nextGrants = Array.from(byId.values());
      }
      setAppState((prev) => ({
        ...prev,
        grants: nextGrants,
        grantsLastRefreshedAt: nowIso,
      }));
      pushRemoteMutation('/api/workspace/slice', 'PUT', {
        moduleKey: 'grants',
        payload: nextGrants,
      });
    },
    [appState.grants, pushRemoteMutation]
  );

  const resetDemoData = useCallback(() => {
    setAppState(INITIAL_APP_STATE);
    saveAppState(INITIAL_APP_STATE);
    setSimulatedOffline(false);
    saveSimulatedOffline(false);
    setLastSyncAt(null);
  }, []);

  const pendingSyncItems = useMemo(
    () => appState.syncQueue.filter((item) => item.status === 'in_coda'),
    [appState.syncQueue]
  );

  const value = useMemo<LarContextValue>(
    () => ({
      activeProfile,
      ownedStructures,
      canEditStructure,
      switchProfile,
      registerOwnerAccount,
      appState,
      browserOnline,
      simulatedOffline,
      isOnline,
      toggleSimulatedOffline,
      pendingSyncItems,
      lastSyncAt,
      persistenceNotice,
      syncNow,
      recordAiDecision,
      createBooking,
      updateBookingStatus,
      requestGuestCheckIn,
      generateSmartLockPin,
      createTableOrder,
      createAdoption,
      bookFarmEvent,
      createLuggageTransfer,
      issueGiftCard,
      redeemGiftCardToFidelity,
      addFieldLog,
      toggleFieldLogCompletion,
      createExchange,
      advanceExchangeStatus,
      updateAgriturismoStatus,
      updateAgriturismoRag,
      addAgriturismo,
      saveReviewReply,
      addInstitutionalRecord,
      updateInstitutionalCodeTables,
      addStaffShift,
      toggleStaffShiftStatus,
      recordAcademyCompletion,
      addPrevalenceEntry,
      updateIsoChecklistItem,
      saveIsoAuditRecord,
      addCircularWasteEntry,
      updateCircularEntryStatus,
      addEnergyReading,
      saveGrantDossier,
      addGrantOpportunity,
      toggleGrantPublished,
      addAdoptableProject,
      addFarmEvent,
      addDamagePhotoRecord,
      addSurplusListing,
      updateSurplusStatus,
      saveQuantumRoutePlan,
      addMaintenanceItem,
      completeMaintenanceItem,
      bookSharedEquipment,
      toggleEquipmentBookingStatus,
      updateNis2ChecklistStatus,
      updateIctSupplierStatus,
      addIctSupplier,
      createNis2Incident,
      toggleNis2IncidentStep,
      updateNis2IncidentDraft,
      addEncryptedDocument,
      deleteEncryptedDocument,
      addSecureVaultMessage,
      purgeExpiredVaultMessages,
      toggleEmergencyStep,
      resetEmergencyChecklist,
      addCopilotDoc,
      deleteCopilotDoc,
      upsertLegalSection,
      deleteLegalSection,
      markLegalChecked,
      addNis2ChecklistItem,
      markNis2RuleChecked,
      addAcademyCourse,
      markIsoRuleChecked,
      refreshGrantsCatalog,
      resetDemoData,
    }),
    [
      activeProfile,
      ownedStructures,
      canEditStructure,
      switchProfile,
      registerOwnerAccount,
      appState,
      browserOnline,
      simulatedOffline,
      isOnline,
      toggleSimulatedOffline,
      pendingSyncItems,
      lastSyncAt,
      persistenceNotice,
      syncNow,
      recordAiDecision,
      createBooking,
      updateBookingStatus,
      requestGuestCheckIn,
      generateSmartLockPin,
      createTableOrder,
      createAdoption,
      bookFarmEvent,
      createLuggageTransfer,
      issueGiftCard,
      redeemGiftCardToFidelity,
      addFieldLog,
      toggleFieldLogCompletion,
      createExchange,
      advanceExchangeStatus,
      updateAgriturismoStatus,
      updateAgriturismoRag,
      addAgriturismo,
      saveReviewReply,
      addInstitutionalRecord,
      updateInstitutionalCodeTables,
      addStaffShift,
      toggleStaffShiftStatus,
      recordAcademyCompletion,
      addPrevalenceEntry,
      updateIsoChecklistItem,
      saveIsoAuditRecord,
      addCircularWasteEntry,
      updateCircularEntryStatus,
      addEnergyReading,
      saveGrantDossier,
      addGrantOpportunity,
      toggleGrantPublished,
      addAdoptableProject,
      addFarmEvent,
      addDamagePhotoRecord,
      addSurplusListing,
      updateSurplusStatus,
      saveQuantumRoutePlan,
      addMaintenanceItem,
      completeMaintenanceItem,
      bookSharedEquipment,
      toggleEquipmentBookingStatus,
      updateNis2ChecklistStatus,
      updateIctSupplierStatus,
      addIctSupplier,
      createNis2Incident,
      toggleNis2IncidentStep,
      updateNis2IncidentDraft,
      addEncryptedDocument,
      deleteEncryptedDocument,
      addSecureVaultMessage,
      purgeExpiredVaultMessages,
      toggleEmergencyStep,
      resetEmergencyChecklist,
      addCopilotDoc,
      deleteCopilotDoc,
      upsertLegalSection,
      deleteLegalSection,
      markLegalChecked,
      addNis2ChecklistItem,
      markNis2RuleChecked,
      addAcademyCourse,
      markIsoRuleChecked,
      refreshGrantsCatalog,
      resetDemoData,
    ]
  );

  return <LarContext.Provider value={value}>{children}</LarContext.Provider>;
};

export function useLar(): LarContextValue {
  const ctx = useContext(LarContext);
  if (!ctx) {
    throw new Error('useLar deve essere utilizzato dentro LarProvider');
  }
  return ctx;
}
