import { DEMO_PROFILES, INITIAL_APP_STATE } from '../data/seedData';
import type { DemoProfile, LarAppState, SyncQueueAction, SyncQueueItem } from '../types/lar';

const STATE_KEY = 'lar_smart_network_state_v2';
const PROFILE_KEY = 'lar_active_profile_id_v1';
const CUSTOM_PROFILE_KEY = 'lar_custom_owner_profile_v1';
const OFFLINE_SIM_KEY = 'lar_simulated_offline_v1';
const SYNC_TAG = 'lar-sync-queue' as const;

export function loadAppState(): LarAppState {
  try {
    const raw = window.localStorage.getItem(STATE_KEY);
    if (!raw) {
      window.localStorage.setItem(STATE_KEY, JSON.stringify(INITIAL_APP_STATE));
      return INITIAL_APP_STATE;
    }
    const parsed = JSON.parse(raw) as Partial<LarAppState>;
    const cachedNis2 = parsed.nis2Checklist ?? INITIAL_APP_STATE.nis2Checklist;
    const cachedNis2Ids = new Set(cachedNis2.map((item) => item.id));
    const mergedNis2 = [
      ...cachedNis2,
      ...INITIAL_APP_STATE.nis2Checklist.filter((seedItem) => !cachedNis2Ids.has(seedItem.id)),
    ];

    const cachedIso = parsed.isoChecklist ?? INITIAL_APP_STATE.isoChecklist;
    const cachedIsoIds = new Set(cachedIso.map((item) => item.id));
    const mergedIso = [
      ...cachedIso,
      ...INITIAL_APP_STATE.isoChecklist.filter((seedItem) => !cachedIsoIds.has(seedItem.id)),
    ];

    const cachedGrants = parsed.grants ?? INITIAL_APP_STATE.grants;
    const cachedGrantMap = new Map(cachedGrants.map((g) => [g.id, g]));
    const mergedGrants = [
      ...cachedGrants.map((g) => {
        const seedMatch = INITIAL_APP_STATE.grants.find((s) => s.id === g.id);
        return seedMatch ? { ...seedMatch, ...g, region: g.region ?? seedMatch.region, eligibleCities: g.eligibleCities ?? seedMatch.eligibleCities } : g;
      }),
      ...INITIAL_APP_STATE.grants.filter((seedItem) => !cachedGrantMap.has(seedItem.id)),
    ];

    const cachedGiftCards = (parsed.giftCards ?? INITIAL_APP_STATE.giftCards).map((gc) => {
      const seedMatch = INITIAL_APP_STATE.giftCards.find((s) => s.id === gc.id);
      return seedMatch
        ? {
            ...gc,
            agriturismoId: gc.agriturismoId ?? seedMatch.agriturismoId,
            agriturismoName: gc.agriturismoName ?? seedMatch.agriturismoName,
            province: gc.province ?? seedMatch.province,
            region: gc.region ?? seedMatch.region,
          }
        : gc;
    });

    return {
      agriturismi: parsed.agriturismi ?? INITIAL_APP_STATE.agriturismi,
      bookings: parsed.bookings ?? INITIAL_APP_STATE.bookings,
      fieldLogs: parsed.fieldLogs ?? INITIAL_APP_STATE.fieldLogs,
      exchanges: parsed.exchanges ?? INITIAL_APP_STATE.exchanges,
      syncQueue: parsed.syncQueue ?? [],
      tableOrders: parsed.tableOrders ?? [],
      adoptions: parsed.adoptions ?? INITIAL_APP_STATE.adoptions,
      luggageTransfers: parsed.luggageTransfers ?? INITIAL_APP_STATE.luggageTransfers,
      giftCards: cachedGiftCards,
      fidelity: parsed.fidelity ?? INITIAL_APP_STATE.fidelity,
      bookedEventIds: parsed.bookedEventIds ?? [],
      reviews: parsed.reviews ?? INITIAL_APP_STATE.reviews,
      institutionalRecords:
        parsed.institutionalRecords ?? INITIAL_APP_STATE.institutionalRecords,
      staffShifts: parsed.staffShifts ?? INITIAL_APP_STATE.staffShifts,
      academyCompletions: parsed.academyCompletions ?? [],
      prevalenceEntries: parsed.prevalenceEntries ?? INITIAL_APP_STATE.prevalenceEntries,
      isoChecklist: mergedIso,
      isoAudits: parsed.isoAudits ?? [],
      circularEntries: parsed.circularEntries ?? INITIAL_APP_STATE.circularEntries,
      energyReadings: parsed.energyReadings ?? INITIAL_APP_STATE.energyReadings,
      grantDossiers: parsed.grantDossiers ?? [],
      damagePhotos: parsed.damagePhotos ?? INITIAL_APP_STATE.damagePhotos,
      surplusListings: parsed.surplusListings ?? INITIAL_APP_STATE.surplusListings,
      quantumRoutes: parsed.quantumRoutes ?? [],
      maintenanceItems: parsed.maintenanceItems ?? INITIAL_APP_STATE.maintenanceItems,
      equipmentBookings: parsed.equipmentBookings ?? INITIAL_APP_STATE.equipmentBookings,
      nis2Checklist: mergedNis2,
      ictSuppliers: parsed.ictSuppliers ?? INITIAL_APP_STATE.ictSuppliers,
      nis2Incidents: parsed.nis2Incidents ?? INITIAL_APP_STATE.nis2Incidents,
      encryptedDocs: parsed.encryptedDocs ?? [],
      secureVaultMessages: parsed.secureVaultMessages ?? [],
      emergencyCheckedIds: parsed.emergencyCheckedIds ?? [],
      aiDecisionAudits: parsed.aiDecisionAudits ?? [],
      copilotDocs: parsed.copilotDocs ?? INITIAL_APP_STATE.copilotDocs,
      legalSections: parsed.legalSections ?? INITIAL_APP_STATE.legalSections,
      grants: mergedGrants,
      adoptableProjects: parsed.adoptableProjects ?? INITIAL_APP_STATE.adoptableProjects,
      farmEvents: parsed.farmEvents ?? INITIAL_APP_STATE.farmEvents,
      customAcademyCourses: parsed.customAcademyCourses ?? [],
      institutionalCodeTables: parsed.institutionalCodeTables,
      legalLastCheckedAt: parsed.legalLastCheckedAt ?? INITIAL_APP_STATE.legalLastCheckedAt,
      nis2LastRuleCheckAt: parsed.nis2LastRuleCheckAt ?? INITIAL_APP_STATE.nis2LastRuleCheckAt,
      nis2RuleCheckSummary: parsed.nis2RuleCheckSummary ?? INITIAL_APP_STATE.nis2RuleCheckSummary,
      isoLastRuleCheckAt: parsed.isoLastRuleCheckAt ?? INITIAL_APP_STATE.isoLastRuleCheckAt,
      isoRuleCheckSummary: parsed.isoRuleCheckSummary ?? INITIAL_APP_STATE.isoRuleCheckSummary,
      grantsLastRefreshedAt: parsed.grantsLastRefreshedAt ?? INITIAL_APP_STATE.grantsLastRefreshedAt,
    };
  } catch {
    return INITIAL_APP_STATE;
  }
}

export function saveAppState(state: LarAppState): void {
  try {
    window.localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignora errori di quota localStorage
  }
}

export function loadActiveProfile(): DemoProfile {
  try {
    const customRaw = window.localStorage.getItem(CUSTOM_PROFILE_KEY);
    const savedId = window.localStorage.getItem(PROFILE_KEY);
    if (customRaw) {
      const custom = JSON.parse(customRaw) as DemoProfile;
      if (custom && custom.id && (!savedId || savedId === custom.id)) {
        return custom;
      }
    }
    if (savedId) {
      const found = DEMO_PROFILES.find((p) => p.id === savedId);
      if (found) return found;
    }
  } catch {
    // Fallback al profilo ospite
  }
  return DEMO_PROFILES[3];
}

export function saveActiveProfile(profileId: string): void {
  try {
    window.localStorage.setItem(PROFILE_KEY, profileId);
  } catch {
    // Ignora errori storage
  }
}

export function saveCustomOwnerProfile(profile: DemoProfile | null): void {
  try {
    if (!profile) {
      window.localStorage.removeItem(CUSTOM_PROFILE_KEY);
    } else {
      window.localStorage.setItem(CUSTOM_PROFILE_KEY, JSON.stringify(profile));
      window.localStorage.setItem(PROFILE_KEY, profile.id);
    }
  } catch {
    // Ignora errori storage
  }
}

export function loadSimulatedOffline(): boolean {
  try {
    return window.localStorage.getItem(OFFLINE_SIM_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveSimulatedOffline(value: boolean): void {
  try {
    window.localStorage.setItem(OFFLINE_SIM_KEY, value ? 'true' : 'false');
  } catch {
    // Ignora errori storage
  }
}

export function createSyncQueueItem(
  action: SyncQueueAction,
  summary: string,
  actorName: string
): SyncQueueItem {
  return {
    id: `SYNC-${Date.now().toString(36).toUpperCase()}`,
    tag: SYNC_TAG,
    action,
    summary,
    actorName,
    createdAt: new Date().toISOString(),
    status: 'in_coda',
  };
}

export async function registerBackgroundSyncTag(): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    if ('sync' in registration && registration.sync) {
      await registration.sync.register(SYNC_TAG);
    }
  } catch {
    // Alcuni browser desktop (es. Safari/Firefox) non espongono BackgroundSync API
  }
}

export async function persistQueueMirrorToIndexedDB(queue: SyncQueueItem[]): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const request = indexedDB.open('lar-smart-network-db', 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('syncQueue')) {
        db.createObjectStore('syncQueue', { keyPath: 'id' });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('syncQueue', 'readwrite');
      const store = tx.objectStore('syncQueue');
      store.clear();
      for (const item of queue) {
        store.put(item);
      }
    };
  } catch {
    // IndexedDB non disponibile in contesti privati ristretti
  }
}
