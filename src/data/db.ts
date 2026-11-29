import Dexie, { type Table } from 'dexie';
import {
  ProfileSchema,
  AirQualityDataSchema,
  type Profile,
  type AirQualityData,
  type AiPlanResponse,
  type RuleEngineOutput,
} from '../schemas/index.js';
import { aqCache, buildLocationKey, geocodeCache } from './cache.js';

/** Stored snapshot of the latest air quality data per coarse location. */
export interface AqSnapshotRecord {
  locationKey: string;
  data: AirQualityData;
  savedAt: number;
}

/** Stored history entry for generated plans. */
export interface PlanHistoryEntry {
  id: string;
  createdAt: string;
  city: string;
  usAqi: number;
  category: RuleEngineOutput['category'];
  ruleOutput: RuleEngineOutput;
  aiPlan?: AiPlanResponse;
}

class ClearAirDatabase extends Dexie {
  profiles!: Table<Profile, string>;
  aqSnapshots!: Table<AqSnapshotRecord, string>;
  planHistory!: Table<PlanHistoryEntry, string>;

  constructor() {
    super('ClearAirDB');
    this.version(1).stores({
      profiles: 'id, updatedAt',
      aqSnapshots: 'locationKey, savedAt',
      planHistory: 'id, createdAt',
    });
  }
}

let dbInstance: ClearAirDatabase | null = null;
let memoryFallbackActive = false;

const memoryProfiles = new Map<string, Profile>();
const memorySnapshots = new Map<string, AqSnapshotRecord>();
const memoryHistory = new Map<string, PlanHistoryEntry>();

function getDb(): ClearAirDatabase | null {
  if (memoryFallbackActive) return null;
  if (typeof indexedDB === 'undefined') {
    memoryFallbackActive = true;
    return null;
  }
  if (!dbInstance) {
    dbInstance = new ClearAirDatabase();
  }
  return dbInstance;
}

function activateFallback(): void {
  memoryFallbackActive = true;
}

/**
 * Report whether IndexedDB failed and the in-memory fallback is active.
 */
export function isUsingMemoryFallback(): boolean {
  return memoryFallbackActive;
}

/**
 * Reset internal DB state for unit testing.
 */
export function resetDbStateForTests(): void {
  dbInstance = null;
  memoryFallbackActive = false;
  memoryProfiles.clear();
  memorySnapshots.clear();
  memoryHistory.clear();
}

/**
 * Load the most recently updated household profile from on-device storage.
 *
 * @returns The validated profile or `null` if none is saved.
 */
export async function getProfile(): Promise<Profile | null> {
  const db = getDb();
  if (db) {
    try {
      const all = await db.profiles
        .orderBy('updatedAt')
        .reverse()
        .limit(1)
        .toArray();
      const first = all[0];
      if (!first) return null;
      const parsed = ProfileSchema.safeParse(first);
      return parsed.success ? parsed.data : null;
    } catch {
      activateFallback();
    }
  }

  const entries = Array.from(memoryProfiles.values()).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
  return entries[0] ?? null;
}

/**
 * Persist a validated household profile to on-device storage.
 *
 * @param profile - Household profile to store.
 */
export async function saveProfile(profile: Profile): Promise<void> {
  const validated = ProfileSchema.parse(profile);
  memoryProfiles.set(validated.id, validated);

  const db = getDb();
  if (db) {
    try {
      await db.profiles.put(validated);
    } catch {
      activateFallback();
    }
  }
}

/**
 * Retrieve the last-known air quality snapshot for a location.
 * Used as an offline fallback when Open-Meteo is unreachable.
 *
 * @param latitude - Location latitude.
 * @param longitude - Location longitude.
 * @returns Validated snapshot or `null` if unavailable.
 */
export async function getLatestSnapshot(
  latitude: number,
  longitude: number,
): Promise<AirQualityData | null> {
  const key = buildLocationKey(latitude, longitude);
  const db = getDb();
  if (db) {
    try {
      const record = await db.aqSnapshots.get(key);
      if (record) {
        const parsed = AirQualityDataSchema.safeParse(record.data);
        if (parsed.success) return parsed.data;
      }
    } catch {
      activateFallback();
    }
  }

  const mem = memorySnapshots.get(key);
  return mem ? mem.data : null;
}

/**
 * Save an air quality snapshot for offline fallback.
 *
 * @param data - Air quality payload to store.
 */
export async function saveSnapshot(data: AirQualityData): Promise<void> {
  const key = buildLocationKey(data.latitude, data.longitude);
  const record: AqSnapshotRecord = {
    locationKey: key,
    data,
    savedAt: Date.now(),
  };
  memorySnapshots.set(key, record);

  const db = getDb();
  if (db) {
    try {
      await db.aqSnapshots.put(record);
    } catch {
      activateFallback();
    }
  }
}

/**
 * Save a generated daily plan entry to history.
 *
 * @param entry - Plan history entry to persist.
 */
export async function savePlanHistory(entry: PlanHistoryEntry): Promise<void> {
  memoryHistory.set(entry.id, entry);

  const db = getDb();
  if (db) {
    try {
      await db.planHistory.put(entry);
    } catch {
      activateFallback();
    }
  }
}

/**
 * Retrieve recent plan history entries sorted newest-first.
 *
 * @param limit - Maximum number of entries to return (default 10).
 * @returns List of saved plan history entries.
 */
export async function getPlanHistory(limit = 10): Promise<PlanHistoryEntry[]> {
  const db = getDb();
  if (db) {
    try {
      return await db.planHistory
        .orderBy('createdAt')
        .reverse()
        .limit(limit)
        .toArray();
    } catch {
      activateFallback();
    }
  }

  return Array.from(memoryHistory.values())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

/**
 * Erase all user data from IndexedDB, in-memory fallbacks, and API caches.
 * Implements the privacy "clear all my data" control.
 */
export async function clearAllUserData(): Promise<void> {
  aqCache.clear();
  geocodeCache.clear();
  memoryProfiles.clear();
  memorySnapshots.clear();
  memoryHistory.clear();

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem('clear-air-has-profile');
    } catch {
      // Ignore storage restriction
    }
  }

  const db = getDb();
  if (db) {
    try {
      await db.transaction(
        'rw',
        db.profiles,
        db.aqSnapshots,
        db.planHistory,
        async () => {
          await db.profiles.clear();
          await db.aqSnapshots.clear();
          await db.planHistory.clear();
        },
      );
    } catch {
      activateFallback();
    }
  }
}
