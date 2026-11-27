import { describe, it, expect, beforeEach } from 'vitest';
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
import type { Profile, AirQualityData } from '../../src/schemas/index';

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

describe('db storage layer (with fallback)', () => {
  beforeEach(() => {
    resetDbStateForTests();
  });

  it('saves and loads the latest household profile', async () => {
    expect(await getProfile()).toBeNull();
    await saveProfile(sampleProfile);
    const loaded = await getProfile();
    expect(loaded).toEqual(sampleProfile);
    expect(isUsingMemoryFallback()).toBe(true);
  });

  it('saves and retrieves air quality snapshots by coarse location', async () => {
    await saveSnapshot(sampleAq);
    const snap = await getLatestSnapshot(28.614, 77.209);
    expect(snap?.current.us_aqi).toBe(205);
  });

  it('saves and orders plan history newest-first', async () => {
    await savePlanHistory({
      id: 'p1',
      createdAt: '2026-11-27T08:00:00Z',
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
    await savePlanHistory({
      id: 'p2',
      createdAt: '2026-11-27T09:00:00Z',
      city: 'Delhi',
      usAqi: 205,
      category: 'very_unhealthy',
      ruleOutput: {
        category: 'very_unhealthy',
        hourlyPlan: [],
        indoorHacks: [],
        commuteAlternatives: [],
        memberAlerts: [],
      },
    });

    const history = await getPlanHistory();
    expect(history.map((h) => h.id)).toEqual(['p2', 'p1']);
  });

  it('clears all stored data on clearAllUserData', async () => {
    await saveProfile(sampleProfile);
    await saveSnapshot(sampleAq);
    await clearAllUserData();

    expect(await getProfile()).toBeNull();
    expect(await getLatestSnapshot(28.61, 77.21)).toBeNull();
    expect(await getPlanHistory()).toEqual([]);
  });
});

