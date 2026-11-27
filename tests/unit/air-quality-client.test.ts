import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchAirQuality } from '../../src/data/air-quality-client';
import { aqCache } from '../../src/data/cache';
import { resetDbStateForTests, saveSnapshot } from '../../src/data/db';

const sampleOpenMeteoPayload = {
  latitude: 28.61,
  longitude: 77.21,
  current: {
    time: '2026-11-27T09:00',
    us_aqi: 215,
    pm2_5: 140.5,
    pm10: 210.2,
    nitrogen_dioxide: 65.1,
    ozone: 32.0,
  },
  hourly: {
    time: ['2026-11-27T00:00', '2026-11-27T01:00'],
    us_aqi: [190, null],
    pm2_5: [120.0, null],
    pm10: [180.0, 175.0],
    nitrogen_dioxide: [55.0, 50.0],
    ozone: [20.0, 18.0],
  },
};

describe('fetchAirQuality', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    aqCache.clear();
    resetDbStateForTests();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('fetches from network, normalises nulls, and caches for 15 minutes', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify(sampleOpenMeteoPayload), { status: 200 }),
      );
    globalThis.fetch = fetchMock;

    const res1 = await fetchAirQuality(28.6139, 77.209);
    expect(res1.source).toBe('network');
    expect(res1.stale).toBe(false);
    expect(res1.data.current.us_aqi).toBe(215);
    expect(res1.data.hourly.us_aqi[1]).toBe(0);
    expect(res1.data.hourly.pm2_5[1]).toBe(0);

    // Second call hits memory cache
    const res2 = await fetchAirQuality(28.6139, 77.209);
    expect(res2.source).toBe('memory-cache');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('bypasses memory cache when forceRefresh is true', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve(
          new Response(JSON.stringify(sampleOpenMeteoPayload), { status: 200 }),
        ),
      );
    globalThis.fetch = fetchMock;

    await fetchAirQuality(28.61, 77.21);
    const res = await fetchAirQuality(28.61, 77.21, { forceRefresh: true });
    expect(res.source).toBe('network');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('falls back to offline snapshot when network fails', async () => {
    await saveSnapshot({
      latitude: 28.61,
      longitude: 77.21,
      current: {
        time: '2026-11-27T08:00',
        us_aqi: 180,
        pm2_5: 110,
        pm10: 160,
        nitrogen_dioxide: 45,
        ozone: 28,
      },
      hourly: {
        time: ['2026-11-27T08:00'],
        us_aqi: [180],
        pm2_5: [110],
        pm10: [160],
        nitrogen_dioxide: [45],
        ozone: [28],
      },
      fetchedAt: Date.now() - 3_600_000,
    });

    globalThis.fetch = vi.fn().mockRejectedValue(new Error('network down'));

    const res = await fetchAirQuality(28.61, 77.21);
    expect(res.source).toBe('offline-snapshot');
    expect(res.stale).toBe(true);
    expect(res.data.current.us_aqi).toBe(180);
  });

  it('throws when network fails and no snapshot exists', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(new Response('Bad Gateway', { status: 502 }));

    await expect(fetchAirQuality(28.61, 77.21)).rejects.toMatchObject({
      name: 'DataFetchError',
      code: 'HTTP_ERROR',
      statusCode: 502,
    });
  });
});

