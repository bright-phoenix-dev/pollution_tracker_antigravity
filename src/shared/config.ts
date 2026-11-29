/**
 * Single-source-of-truth configuration.
 * Model name, rate limits, timeouts, cache TTLs.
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

/** Maximum output tokens for Gemini requests (kept tight for fast latency). */
export const MAX_OUTPUT_TOKENS = 1200;

/**
 * Resolve the upstream AI request timeout in milliseconds.
 * Defaults to 25,000 ms and is capped at 28,000 ms so it always stays below
 * the Vercel function `maxDuration` of 30s (`vercel.json`).
 */
export function resolveAiTimeoutMs(): number {
  const raw = readPositiveIntEnv('AI_TIMEOUT_MS', 25_000);
  return Math.min(28_000, Math.max(100, raw));
}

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
