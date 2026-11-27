import { z } from 'zod';
import { AirQualityDataSchema, type AirQualityData } from '../schemas/index.js';
import { aqCache, buildLocationKey, roundCoordinate } from './cache.js';
import { getLatestSnapshot, saveSnapshot } from './db.js';
import { DataFetchError } from './geocoding-client.js';

const AIR_QUALITY_API_URL =
  'https://air-quality-api.open-meteo.com/v1/air-quality';
const REQUEST_TIMEOUT_MS = 10_000;

const NullableNumber = z
  .number()
  .nullable()
  .optional()
  .transform((val) =>
    val === null || val === undefined ? 0 : Math.max(0, val),
  );

const NullableAqi = z
  .number()
  .nullable()
  .optional()
  .transform((val) =>
    val === null || val === undefined ? 0 : Math.min(500, Math.max(0, val)),
  );

const RawOpenMeteoAqSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  current: z.object({
    time: z.string(),
    us_aqi: NullableAqi,
    pm2_5: NullableNumber,
    pm10: NullableNumber,
    nitrogen_dioxide: NullableNumber,
    ozone: NullableNumber,
  }),
  hourly: z.object({
    time: z.array(z.string()),
    us_aqi: z.array(NullableAqi),
    pm2_5: z.array(NullableNumber),
    pm10: z.array(NullableNumber),
    nitrogen_dioxide: z.array(NullableNumber),
    ozone: z.array(NullableNumber),
  }),
});

/** Result returned by {@link fetchAirQuality}, indicating data freshness. */
export interface AirQualityFetchResult {
  data: AirQualityData;
  source: 'network' | 'memory-cache' | 'offline-snapshot';
  stale: boolean;
}

/** Options controlling air quality fetch behaviour. */
export interface FetchAirQualityOptions {
  forceRefresh?: boolean;
  signal?: AbortSignal;
}

/**
 * Fetch current and hourly forecast air quality data from Open-Meteo.
 * Uses coarse coordinates (2 decimal places), a 15-minute memory cache,
 * and falls back to the last-known IndexedDB snapshot if offline.
 *
 * @param latitude - Target latitude in decimal degrees.
 * @param longitude - Target longitude in decimal degrees.
 * @param options - Optional cache bypass and abort signal.
 * @returns Validated air quality data with freshness metadata.
 */
export async function fetchAirQuality(
  latitude: number,
  longitude: number,
  options: FetchAirQualityOptions = {},
): Promise<AirQualityFetchResult> {
  const coarseLat = roundCoordinate(latitude);
  const coarseLon = roundCoordinate(longitude);
  const cacheKey = buildLocationKey(coarseLat, coarseLon);

  if (!options.forceRefresh) {
    const cached = aqCache.get(cacheKey);
    if (cached) {
      return { data: cached, source: 'memory-cache', stale: false };
    }
  }

  try {
    const data = await fetchFromNetwork(coarseLat, coarseLon, options.signal);
    aqCache.set(cacheKey, data);
    await saveSnapshot(data);
    return { data, source: 'network', stale: false };
  } catch (err: unknown) {
    // Do not mask intentional caller cancellation as offline fallback
    if (options.signal?.aborted) {
      throw err;
    }

    const snapshot = await getLatestSnapshot(coarseLat, coarseLon);
    if (snapshot) {
      return { data: snapshot, source: 'offline-snapshot', stale: true };
    }

    throw err;
  }
}

async function fetchFromNetwork(
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
): Promise<AirQualityData> {
  const url = new URL(AIR_QUALITY_API_URL);
  url.searchParams.set('latitude', String(latitude));
  url.searchParams.set('longitude', String(longitude));
  url.searchParams.set('current', 'us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone');
  url.searchParams.set('hourly', 'pm2_5,pm10,nitrogen_dioxide,ozone,us_aqi');
  url.searchParams.set('forecast_days', '2');
  url.searchParams.set('timezone', 'auto');

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const onExternalAbort = (): void => controller.abort();
  signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const response = await fetch(url.toString(), {
      method: 'GET',
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new DataFetchError(
        `Air quality request failed (${response.status})`,
        'HTTP_ERROR',
        response.status,
      );
    }

    const raw: unknown = await response.json();
    const rawParsed = RawOpenMeteoAqSchema.safeParse(raw);
    if (!rawParsed.success) {
      throw new DataFetchError(
        'Unexpected air quality response format',
        'INVALID_RESPONSE',
      );
    }

    return AirQualityDataSchema.parse({
      latitude,
      longitude,
      current: rawParsed.data.current,
      hourly: rawParsed.data.hourly,
      fetchedAt: Date.now(),
    });
  } catch (err: unknown) {
    if (err instanceof DataFetchError) {
      throw err;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new DataFetchError('Air quality request timed out', 'TIMEOUT');
    }
    throw new DataFetchError(
      'Unable to reach air quality service',
      'NETWORK_ERROR',
    );
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}
