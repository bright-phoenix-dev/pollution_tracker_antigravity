import { useCallback, useEffect, useState } from 'react';
import {
  clearAllUserData,
  getProfile,
  isUsingMemoryFallback,
  saveProfile,
} from '../data/index.js';
import type { Profile } from '../schemas/index.js';
import { clearAiCache } from '../services/index.js';

/** State and actions for managing the on-device household profile. */
export interface UseProfileResult {
  profile: Profile | null;
  loading: boolean;
  error: string | null;
  storageFallback: boolean;
  updateProfile: (next: Profile) => Promise<void>;
  clearAllData: () => Promise<void>;
}

/**
 * Load and persist the household profile in IndexedDB (with memory fallback).
 */
export function useProfile(): UseProfileResult {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getProfile()
      .then((loaded) => {
        if (!cancelled) {
          setProfile(loaded);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Could not load saved profile from local storage.');
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const updateProfile = useCallback(async (next: Profile): Promise<void> => {
    setError(null);
    await saveProfile(next);
    setProfile(next);
  }, []);

  const clearAllData = useCallback(async (): Promise<void> => {
    setError(null);
    await clearAllUserData();
    clearAiCache();
    setProfile(null);
  }, []);

  return {
    profile,
    loading,
    error,
    storageFallback: isUsingMemoryFallback(),
    updateProfile,
    clearAllData,
  };
}
