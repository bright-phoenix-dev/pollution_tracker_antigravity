/**
 * In-memory sliding-window rate limiter.
 *
 * **Limitation**: resets when the serverless instance is recycled.
 * This is documented in the README.
 */

import {
  RATE_LIMIT_PER_IP,
  RATE_LIMIT_GLOBAL_PER_MIN,
  RATE_LIMIT_WINDOW_MS,
} from './config.js';

interface WindowEntry {
  timestamps: number[];
}

const ipWindows = new Map<string, WindowEntry>();
let globalTimestamps: number[] = [];

/**
 * Remove expired timestamps from an array (mutates in place).
 */
function pruneExpired(arr: number[], now: number): number[] {
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  return arr.filter((ts) => ts > cutoff);
}

/**
 * Check whether a request from the given IP is allowed.
 *
 * @param ip - Client IP address.
 * @returns `{ allowed: true }` or `{ allowed: false, retryAfterSeconds }`.
 */
export function checkRateLimit(ip: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();

  /* --- Global limit --- */
  globalTimestamps = pruneExpired(globalTimestamps, now);
  if (globalTimestamps.length >= RATE_LIMIT_GLOBAL_PER_MIN) {
    const oldest = globalTimestamps[0] ?? now;
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(
        (oldest + RATE_LIMIT_WINDOW_MS - now) / 1_000,
      ),
    };
  }

  /* --- Per-IP limit --- */
  let entry = ipWindows.get(ip);
  if (!entry) {
    entry = { timestamps: [] };
    ipWindows.set(ip, entry);
  }
  entry.timestamps = pruneExpired(entry.timestamps, now);
  if (entry.timestamps.length >= RATE_LIMIT_PER_IP) {
    const oldest = entry.timestamps[0] ?? now;
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(
        (oldest + RATE_LIMIT_WINDOW_MS - now) / 1_000,
      ),
    };
  }

  /* Record this request */
  globalTimestamps.push(now);
  entry.timestamps.push(now);

  return { allowed: true, retryAfterSeconds: 0 };
}

/**
 * Reset all rate-limit state.
 * Primarily used in tests.
 */
export function resetRateLimits(): void {
  ipWindows.clear();
  globalTimestamps = [];
}
