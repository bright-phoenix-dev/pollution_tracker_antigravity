/**
 * Single-source-of-truth configuration.
 * Model name, rate limits, cache TTLs.
 */

function readPositiveIntEnv(key: string, fallback: number): number {
  if (typeof process === 'undefined') return fallback;
  const raw = process.env[key]?.trim();
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** Default Gemini model. Overridden by GEMINI_MODEL env var. */
export const DEFAULT_MODEL = 'gemini-3.1-flash-lite';

/**
 * Resolve the Gemini model name from the environment.
 * Falls back to {@link DEFAULT_MODEL}.
 */
export function resolveModel(): string {
  const raw =
    typeof process !== 'undefined' ? process.env['GEMINI_MODEL'] : undefined;
  const trimmed = raw?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : DEFAULT_MODEL;
}

/** Maximum output tokens for Gemini requests. */
export const MAX_OUTPUT_TOKENS = 4096;

/** Cache TTL for air quality data, in milliseconds (15 min). */
export const AQ_CACHE_TTL_MS = 15 * 60 * 1_000;

/** Per-IP request limit for the AI endpoint (overridable via RATE_LIMIT_PER_IP). */
export const RATE_LIMIT_PER_IP = readPositiveIntEnv('RATE_LIMIT_PER_IP', 10);

/** Global request limit per minute for the AI endpoint (overridable via RATE_LIMIT_GLOBAL_PER_MIN). */
export const RATE_LIMIT_GLOBAL_PER_MIN = readPositiveIntEnv(
  'RATE_LIMIT_GLOBAL_PER_MIN',
  30,
);

/** Rate limit window in milliseconds (overridable via RATE_LIMIT_WINDOW_MS). */
export const RATE_LIMIT_WINDOW_MS = readPositiveIntEnv(
  'RATE_LIMIT_WINDOW_MS',
  60 * 1_000,
);

/**
 * Note: in-memory rate limits reset per serverless instance.
 * This is documented in the README as a known limitation.
 */
