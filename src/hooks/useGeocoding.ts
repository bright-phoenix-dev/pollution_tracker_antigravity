import { useEffect, useState } from 'react';
import { searchCities } from '../data/index.js';
import type { GeocodingResult } from '../schemas/index.js';

/** State returned by {@link useGeocoding}. */
export interface UseGeocodingResult {
  results: GeocodingResult[];
  loading: boolean;
  error: string | null;
}

/**
 * Debounced city search against the Open-Meteo Geocoding API.
 *
 * @param query - User city input string.
 * @param delayMs - Debounce delay in milliseconds (default 350 ms).
 */
export function useGeocoding(query: string, delayMs = 350): UseGeocodingResult {
  const [results, setResults] = useState<GeocodingResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const timer = setTimeout(() => {
      searchCities(trimmed, controller.signal)
        .then((items) => {
          if (!controller.signal.aborted) {
            setResults(items);
            setLoading(false);
          }
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          setError(err instanceof Error ? err.message : 'City lookup failed.');
          setLoading(false);
        });
    }, delayMs);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, delayMs]);

  return { results, loading, error };
}
