import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Profile, AirQualityData } from '../../src/schemas/index';

const mockState = {
  shouldThrow: false,
  profiles: new Map<string, Profile>(),
  snapshots: new Map<
    string,
    { locationKey: string; data: AirQualityData; savedAt: number }
  >(),
  history: new Map<
    string,
    {
      id: string;
      createdAt: string;
      city: string;
      usAqi: number;
      category: 'unhealthy';
      ruleOutput: {
        category: 'unhealthy';
        hourlyPlan: [];
        indoorHacks: [];
        commuteAlternatives: [];
        memberAlerts: [];
      };
    }
  >(),
};

vi.mock('dexie', () => {
  class MockDexie {
    declare profiles: unknown;
    declare aqSnapshots: unknown;
    declare planHistory: unknown;
    version() {
      return {
        stores: () => {
          this.profiles = {
            orderBy: () => ({
              reverse: () => ({
                limit: () => ({
                  toArray: async () => {
                    if (mockState.shouldThrow) throw new Error('IDB blocked');
                    return Array.from(mockState.profiles.values()).sort(
                      (a, b) => b.updatedAt.localeCompare(a.updatedAt),
                    );
                  },
                }),
              }),
            }),
            put: async (p: Profile) => {
              if (mockState.shouldThrow) throw new Error('IDB blocked');
              mockState.profiles.set(p.id, p);
            },
            clear: async () => {
              if (mockState.shouldThrow) throw new Error('IDB blocked');
              mockState.profiles.clear();
            },
          };
          this.aqSnapshots = {
            get: async (key: string) => {
              if (mockState.shouldThrow) throw new Error('IDB blocked');
              return mockState.snapshots.get(key);
            },
            put: async (record: {
              locationKey: string;
              data: AirQualityData;
              savedAt: number;
            }) => {
              if (mockState.shouldThrow) throw new Error('IDB blocked');
              mockState.snapshots.set(record.locationKey, record);
            },
            clear: async () => {
              if (mockState.shouldThrow) throw new Error('IDB blocked');
              mockState.snapshots.clear();
            },
          };
          this.planHistory = {
            put: async (
              entry: typeof mockState.history extends Map<string, infer V>
                ? V
                : never,
            ) => {
              if (mockState.shouldThrow) throw new Error('IDB blocked');
              mockState.history.set(entry.id, entry);
            },
            orderBy: () => ({
              reverse: () => ({
                limit: (n: number) => ({
                  toArray: async () => {
                    if (mockState.shouldThrow) throw new Error('IDB blocked');
                    return Array.from(mockState.history.values())
                      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                      .slice(0, n);
                  },
                }),
              }),
            }),
            clear: async () => {
              if (mockState.shouldThrow) throw new Error('IDB blocked');
              mockState.history.clear();
            },
          };
        },
      };
    }
    async transaction(
      _mode: string,
      _t1: unknown,
      _t2: unknown,
      _t3: unknown,
      fn: () => Promise<void>,
    ) {
      await fn();
    }
  }
  return { default: MockDexie };
});

import {
  getProfile,
  saveProfile,
  getLatestSnapshot,
  saveSnapshot,
  savePlanHistory,
  getPlanHistory,
  clearAllUserData,
  isUsingMemoryFallback,
  resetDbStateForTests,
} from '../../src/data/db';

const sampleProfile: Profile = {
  id: '550e8400-e29b-41d4-a716-446655440001',
  city: 'Delhi',
  latitude: 28.61,
  longitude: 77.21,
  members: [
    {
      id: '550e8400-e29b-41d4-a716-446655440000',
      name: 'Asha',
      ageGroup: 'child',
      conditions: ['asthma'],
    },
  ],
  commuteMode: 'public_transport',
  homeType: 'apartment',
  hasPurifier: true,
  budget: 'medium',
  createdAt: '2026-11-27T09:00:00Z',
  updatedAt: '2026-11-27T09:00:00Z',
};

const sampleAq: AirQualityData = {
  latitude: 28.61,
  longitude: 77.21,
  current: {
    time: '2026-11-27T09:00',
    us_aqi: 205,
    pm2_5: 130,
    pm10: 195,
    nitrogen_dioxide: 58,
    ozone: 25,
  },
  hourly: {
    time: ['2026-11-27T09:00'],
    us_aqi: [205],
    pm2_5: [130],
    pm10: [195],
    nitrogen_dioxide: [58],
    ozone: [25],
  },
  fetchedAt: Date.now(),
};

describe('db IndexedDB and error-fallback paths', () => {
  const originalIdb = (globalThis as { indexedDB?: unknown }).indexedDB;

  beforeEach(() => {
    (globalThis as { indexedDB?: unknown }).indexedDB = {};
    mockState.shouldThrow = false;
    mockState.profiles.clear();
    mockState.snapshots.clear();
    mockState.history.clear();
    resetDbStateForTests();
  });

  afterEach(() => {
    if (originalIdb === undefined) {
      delete (globalThis as { indexedDB?: unknown }).indexedDB;
    } else {
      (globalThis as { indexedDB?: unknown }).indexedDB = originalIdb;
    }
  });

  it('persists profile, snapshot, plan history and clears them when IndexedDB succeeds', async () => {
    expect(await getProfile()).toBeNull();
    await saveProfile(sampleProfile);
    expect(await getProfile()).toEqual(sampleProfile);
    expect(isUsingMemoryFallback()).toBe(false);

    await saveSnapshot(sampleAq);
    expect((await getLatestSnapshot(28.61, 77.21))?.current.us_aqi).toBe(205);

    await savePlanHistory({
      id: 'h1',
      createdAt: '2026-11-29T09:00:00Z',
      city: 'Delhi',
      usAqi: 205,
      category: 'unhealthy',
      ruleOutput: {
        category: 'unhealthy',
        hourlyPlan: [],
        indoorHacks: [],
        commuteAlternatives: [],
        memberAlerts: [],
      },
    });
    expect(await getPlanHistory()).toHaveLength(1);

    await clearAllUserData();
    expect(await getProfile()).toBeNull();
    expect(await getPlanHistory()).toHaveLength(0);
  });

  it('activates memory fallback when IndexedDB throws during reads or writes', async () => {
    mockState.shouldThrow = true;

    await saveProfile(sampleProfile);
    expect(isUsingMemoryFallback()).toBe(true);
    expect(await getProfile()).toEqual(sampleProfile);

    resetDbStateForTests();
    await saveSnapshot(sampleAq);
    expect(isUsingMemoryFallback()).toBe(true);
    expect((await getLatestSnapshot(28.61, 77.21))?.current.us_aqi).toBe(205);

    resetDbStateForTests();
    await savePlanHistory({
      id: 'h2',
      createdAt: '2026-11-29T10:00:00Z',
      city: 'Delhi',
      usAqi: 180,
      category: 'unhealthy',
      ruleOutput: {
        category: 'unhealthy',
        hourlyPlan: [],
        indoorHacks: [],
        commuteAlternatives: [],
        memberAlerts: [],
      },
    });
    expect(isUsingMemoryFallback()).toBe(true);
    expect(await getPlanHistory()).toHaveLength(1);

    resetDbStateForTests();
    expect(await getLatestSnapshot(28.61, 77.21)).toBeNull();
    resetDbStateForTests();
    expect(await getProfile()).toBeNull();
    resetDbStateForTests();
    expect(await getPlanHistory()).toEqual([]);
    resetDbStateForTests();
    await clearAllUserData();
    expect(isUsingMemoryFallback()).toBe(true);
  });
});
