import { useCallback, useEffect, useState } from 'react';
import { fetchAirQuality, type AirQualityFetchResult } from '../data/index.js';

/** State and refresh action for Open-Meteo air quality data. */
export interface UseAirQualityResult {
  result: AirQualityFetchResult | null;
  loading: boolean;
  error: string | null;
  refresh: (forceRefresh?: boolean) => void;
}

/**
 * Fetch and cache air quality data for coarse coordinates.
 * Automatically cancels in-flight requests on unmount or coordinate change.
 */
export function useAirQuality(
  latitude: number | undefined,
  longitude: number | undefined,
): UseAirQualityResult {
  const [result, setResult] = useState<AirQualityFetchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const [forceNext, setForceNext] = useState(false);

  useEffect(() => {
    if (latitude === undefined || longitude === undefined) {
      setResult(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchAirQuality(latitude, longitude, {
      forceRefresh: forceNext,
      signal: controller.signal,
    })
      .then((res) => {
        if (!controller.signal.aborted) {
          setResult(res);
          setLoading(false);
          setForceNext(false);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to fetch air quality data right now.';
        setError(msg);
        setLoading(false);
        setForceNext(false);
      });

    return () => controller.abort();
  }, [latitude, longitude, nonce, forceNext]);

  const refresh = useCallback((forceRefresh = true) => {
    setForceNext(forceRefresh);
    setNonce((n) => n + 1);
  }, []);

  return { result, loading, error, refresh };
}
