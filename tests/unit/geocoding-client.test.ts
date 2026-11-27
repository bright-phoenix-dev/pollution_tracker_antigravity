import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { searchCities, DataFetchError } from '../../src/data/geocoding-client';
import { geocodeCache } from '../../src/data/cache';

describe('searchCities', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    geocodeCache.clear();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('returns empty array for short queries without calling fetch', async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock;
    expect(await searchCities('a')).toEqual([]);
    expect(await searchCities('   ')).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns coarse-rounded city results and caches them', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          results: [
            {
              id: 1273294,
              name: 'Delhi',
              latitude: 28.65195,
              longitude: 77.23149,
              country: 'India',
              admin1: 'Delhi',
            },
          ],
        }),
        { status: 200 },
      ),
    );
    globalThis.fetch = fetchMock;

    const first = await searchCities('Delhi');
    expect(first).toHaveLength(1);
    expect(first[0]?.latitude).toBe(28.65);
    expect(first[0]?.longitude).toBe(77.23);

    // Second call uses cache
    const second = await searchCities('delhi');
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns empty array when Open-Meteo returns no results field', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({}), { status: 200 }));
    const results = await searchCities('xyznonexistent');
    expect(results).toEqual([]);
  });

  it('throws HTTP_ERROR on non-200 response', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(new Response('Server Error', { status: 503 }));
    await expect(searchCities('Delhi')).rejects.toMatchObject({
      name: 'DataFetchError',
      code: 'HTTP_ERROR',
      statusCode: 503,
    });
  });

  it('throws INVALID_RESPONSE on malformed JSON shape', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ results: 'not-an-array' }), {
        status: 200,
      }),
    );
    await expect(searchCities('Delhi')).rejects.toBeInstanceOf(DataFetchError);
  });

  it('throws NETWORK_ERROR on fetch rejection', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline'));
    await expect(searchCities('Delhi')).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });
});

