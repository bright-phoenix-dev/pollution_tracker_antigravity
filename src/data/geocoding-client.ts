import { z } from 'zod';
import {
  GeocodingResultSchema,
  type GeocodingResult,
} from '../schemas/index.js';
import { geocodeCache, roundCoordinate } from './cache.js';

const GEOCODING_API_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const REQUEST_TIMEOUT_MS = 10_000;

const RawGeocodingResponseSchema = z.object({
  results: z.array(GeocodingResultSchema).optional(),
});

/** Error thrown when an external data source fails. */
export class DataFetchError extends Error {
  readonly code:
    'NETWORK_ERROR' | 'TIMEOUT' | 'INVALID_RESPONSE' | 'HTTP_ERROR';
  readonly statusCode?: number;

  constructor(
    message: string,
    code: 'NETWORK_ERROR' | 'TIMEOUT' | 'INVALID_RESPONSE' | 'HTTP_ERROR',
    statusCode?: number,
  ) {
    super(message);
    this.name = 'DataFetchError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

/**
 * Search for cities using the Open-Meteo Geocoding API.
 * Coordinates are rounded to 2 decimal places for location privacy.
 *
 * @param query - City name or postal query (minimum 2 characters).
 * @param signal - Optional external AbortSignal for cancellation.
 * @returns Up to 5 matching cities with coarse coordinates.
 */
export async function searchCities(
  query: string,
  signal?: AbortSignal,
): Promise<GeocodingResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2 || trimmed.length > 100) {
    return [];
  }

  const cacheKey = trimmed.toLowerCase();
  const cached = geocodeCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const url = new URL(GEOCODING_API_URL);
  url.searchParams.set('name', trimmed);
  url.searchParams.set('count', '5');
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');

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
        `Geocoding request failed (${response.status})`,
        'HTTP_ERROR',
        response.status,
      );
    }

    const raw: unknown = await response.json();
    const parsed = RawGeocodingResponseSchema.safeParse(raw);
    if (!parsed.success) {
      throw new DataFetchError(
        'Unexpected geocoding response format',
        'INVALID_RESPONSE',
      );
    }

    const results = (parsed.data.results ?? []).map((item) => ({
      ...item,
      latitude: roundCoordinate(item.latitude),
      longitude: roundCoordinate(item.longitude),
    }));

    geocodeCache.set(cacheKey, results);
    return results;
  } catch (err: unknown) {
    if (err instanceof DataFetchError) {
      throw err;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new DataFetchError('City lookup timed out', 'TIMEOUT');
    }
    throw new DataFetchError(
      'Unable to reach city lookup service',
      'NETWORK_ERROR',
    );
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}
