import { z } from 'zod';
import {
  AiPlanResponseSchema,
  AiRequestSchema,
  type AiPlanResponse,
  type AiRequest,
} from '../schemas/index.js';
import { TtlCache } from '../data/cache.js';
import { AQ_CACHE_TTL_MS } from '../shared/config.js';
import type { AppError } from '../shared/errors.js';

const AI_ENDPOINT = '/api/generate';
const CLIENT_TIMEOUT_MS = 29_000;

const ErrorEnvelopeSchema = z.object({
  error: z.object({
    status: z.number(),
    code: z.string(),
    message: z.string(),
    retryAfterSeconds: z.number().optional(),
  }),
});

/** Result returned by {@link requestAiPlan}. Never throws for expected AI/network errors. */
export type AiServiceResult =
  | {
      ok: true;
      plan: AiPlanResponse;
      fromCache: boolean;
    }
  | {
      ok: false;
      error: AppError;
      fallbackReason: string;
    };

const aiResponseCache = new TtlCache<AiPlanResponse>(AQ_CACHE_TTL_MS);
const inFlightRequests = new Map<string, Promise<AiServiceResult>>();
let lastCallTimestamp = 0;

/**
 * Build a deterministic cache key for an AI request so identical plans
 * reuse cached results without spending additional Gemini quota.
 */
export function buildAiCacheKey(req: AiRequest): string {
  const whatIfPart =
    req.requestType === 'what_if' && req.whatIfChoices
      ? `${req.whatIfChoices.choiceA.trim()}|${req.whatIfChoices.choiceB.trim()}`
      : 'none';
  return [
    req.requestType,
    req.profile.city.toLowerCase(),
    req.profile.commuteMode,
    req.profile.homeType,
    String(req.profile.hasPurifier),
    req.profile.budget,
    req.profile.members
      .map((m) => `${m.ageGroup}:${m.conditions.join(',')}`)
      .join(';'),
    String(Math.round(req.airQuality.current.us_aqi)),
    String(Math.round(req.airQuality.current.pm2_5)),
    whatIfPart,
  ].join('::');
}

/**
 * Clear the in-memory AI response cache and deduplication state.
 */
export function clearAiCache(): void {
  aiResponseCache.clear();
  inFlightRequests.clear();
  lastCallTimestamp = 0;
}

/**
 * Request an AI-personalised plan from `/api/generate`.
 *
 * - Validates input with {@link AiRequestSchema} before calling the server.
 * - Caches identical requests for 15 minutes and deduplicates concurrent calls.
 * - Validates the server response with {@link AiPlanResponseSchema}.
 * - Returns `{ ok: false, error, fallbackReason }` on any failure so the UI
 *   cleanly falls back to the deterministic rule engine.
 *
 * @param request - Validated profile, air quality, and rule-engine output.
 * @param options - Optional AbortSignal and cache/debounce overrides.
 * @returns {@link AiServiceResult} with personalised plan or safe fallback metadata.
 */
export async function requestAiPlan(
  request: AiRequest,
  options: {
    forceRefresh?: boolean;
    signal?: AbortSignal;
    minCooldownMs?: number;
  } = {},
): Promise<AiServiceResult> {
  const parsedReq = AiRequestSchema.safeParse(request);
  if (!parsedReq.success) {
    return {
      ok: false,
      error: {
        status: 400,
        code: 'VALIDATION_ERROR',
        message:
          'Profile or air quality data is incomplete for AI personalisation.',
      },
      fallbackReason: 'Invalid client request payload',
    };
  }

  const cacheKey = buildAiCacheKey(parsedReq.data);
  if (!options.forceRefresh) {
    const cached = aiResponseCache.get(cacheKey);
    if (cached) {
      return { ok: true, plan: cached, fromCache: true };
    }
  }

  const existing = inFlightRequests.get(cacheKey);
  if (existing) {
    return existing;
  }

  const minCooldown = options.minCooldownMs ?? 500;
  const now = Date.now();
  if (
    !options.forceRefresh &&
    minCooldown > 0 &&
    now - lastCallTimestamp < minCooldown
  ) {
    return {
      ok: false,
      error: {
        status: 429,
        code: 'CLIENT_DEBOUNCED',
        message: 'Please wait a moment before generating another AI plan.',
        retryAfterSeconds: 1,
      },
      fallbackReason: 'Debounced rapid AI request',
    };
  }
  lastCallTimestamp = now;

  const promise = executeAiFetch(
    parsedReq.data,
    cacheKey,
    options.signal,
  ).finally(() => {
    inFlightRequests.delete(cacheKey);
  });
  inFlightRequests.set(cacheKey, promise);
  return promise;
}

async function executeAiFetch(
  payload: AiRequest,
  cacheKey: string,
  externalSignal?: AbortSignal,
): Promise<AiServiceResult> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
  const onAbort = (): void => controller.abort();
  externalSignal?.addEventListener('abort', onAbort, { once: true });

  try {
    const response = await fetch(AI_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const json: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      const parsedErr = ErrorEnvelopeSchema.safeParse(json);
      const err: AppError = parsedErr.success
        ? parsedErr.data.error
        : {
            status: response.status,
            code: 'AI_UNAVAILABLE',
            message:
              'AI personalisation is currently unavailable. Showing rule-based plan.',
          };
      return { ok: false, error: err, fallbackReason: err.message };
    }

    const parsedPlan = AiPlanResponseSchema.safeParse(json);
    if (!parsedPlan.success) {
      return {
        ok: false,
        error: {
          status: 502,
          code: 'INVALID_AI_RESPONSE',
          message:
            'AI response could not be processed. Showing rule-based plan.',
        },
        fallbackReason: 'Schema validation failed on AI response',
      };
    }

    aiResponseCache.set(cacheKey, parsedPlan.data);
    return { ok: true, plan: parsedPlan.data, fromCache: false };
  } catch (err: unknown) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      error: {
        status: isAbort ? 504 : 503,
        code: isAbort ? 'AI_TIMEOUT' : 'NETWORK_ERROR',
        message: isAbort
          ? 'AI took too long. Your rule-based plan is shown below.'
          : 'Unable to reach AI service. Your rule-based plan is shown below.',
      },
      fallbackReason: isAbort ? 'Client timeout' : 'Network error',
    };
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onAbort);
  }
}
