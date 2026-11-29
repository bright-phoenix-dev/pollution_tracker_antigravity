import { useCallback, useEffect, useState } from 'react';
import {
  clearAllUserData,
  getProfile,
  isUsingMemoryFallback,
  saveProfile,
} from '../data/index.js';
import type { Profile } from '../schemas/index.js';
import { clearAiCache } from '../services/index.js';

const PROFILE_HINT_KEY = 'clear-air-has-profile';

function readProfileHint(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(PROFILE_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

function writeProfileHint(present: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (present) {
      window.localStorage.setItem(PROFILE_HINT_KEY, '1');
    } else {
      window.localStorage.removeItem(PROFILE_HINT_KEY);
    }
  } catch {
    // Ignore storage restriction
  }
}

/** State and actions for managing the on-device household profile. */
export interface UseProfileResult {
  profile: Profile | null;
  loading: boolean;
  hasProfileHint: boolean;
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
  const [hasProfileHint, setHasProfileHint] =
    useState<boolean>(readProfileHint);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getProfile()
      .then((loaded) => {
        if (!cancelled) {
          setProfile(loaded);
          const exists = loaded !== null;
          setHasProfileHint(exists);
          writeProfileHint(exists);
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
    setHasProfileHint(true);
    writeProfileHint(true);
  }, []);

  const clearAllData = useCallback(async (): Promise<void> => {
    setError(null);
    await clearAllUserData();
    clearAiCache();
    setProfile(null);
    setHasProfileHint(false);
    writeProfileHint(false);
  }, []);

  return {
    profile,
    loading,
    hasProfileHint,
    error,
    storageFallback: isUsingMemoryFallback(),
    updateProfile,
    clearAllData,
  };
}
