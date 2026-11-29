import type { VercelRequest, VercelResponse } from '@vercel/node';
import { AiRequestSchema, type AiRequest } from '../../src/schemas/index.js';
import {
  checkRateLimit,
  mapUpstreamError,
  parseBody,
  rateLimitError,
  safeLog,
  validationError,
  type AppError,
} from '../../src/shared/index.js';

/** Result returned when a generate request passes method, rate-limit, schema, and auth checks. */
interface ValidatedGenerateRequest {
  apiKey: string;
  payload: AiRequest;
}

/**
 * Extract the best-effort client IP address from Vercel headers or socket info.
 *
 * @param req - Incoming Vercel request.
 * @returns Client IP string or `'unknown'`.
 */
export function getClientIp(req: VercelRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  const first = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  if (first && first.trim().length > 0) {
    return first.split(',')[0]?.trim() ?? 'unknown';
  }
  return req.socket?.remoteAddress ?? 'unknown';
}

/**
 * Apply baseline API security and no-store cache headers to a response.
 *
 * @param res - Outgoing Vercel response.
 */
export function setSecurityHeaders(res: VercelResponse): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Frame-Options', 'DENY');
}

/**
 * Write a structured `AppError` JSON response, setting `Retry-After` if provided.
 *
 * @param res - Outgoing Vercel response.
 * @param err - Safe public error object.
 */
export function sendError(res: VercelResponse, err: AppError): void {
  if (err.retryAfterSeconds !== undefined) {
    res.setHeader('Retry-After', String(err.retryAfterSeconds));
  }
  res.status(err.status).json({ error: err });
}

/**
 * Validate HTTP method, rate limits, request JSON body, schema, and `GEMINI_API_KEY`.
 * Sends the appropriate HTTP error response and returns `null` if any check fails.
 *
 * @param req - Incoming Vercel request.
 * @param res - Outgoing Vercel response.
 * @returns Validated API key and request payload, or `null` when rejected.
 */
export function validateGenerateRequest(
  req: VercelRequest,
  res: VercelResponse,
): ValidatedGenerateRequest | null {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({
      error: {
        status: 405,
        code: 'METHOD_NOT_ALLOWED',
        message: 'Method not allowed',
      },
    });
    return null;
  }

  const rate = checkRateLimit(getClientIp(req));
  if (!rate.allowed) {
    sendError(res, rateLimitError(rate.retryAfterSeconds));
    return null;
  }

  const bodyObj = parseBody(req.body);
  if (!bodyObj) {
    sendError(res, validationError(['Request body must be valid JSON']));
    return null;
  }

  const reqParsed = AiRequestSchema.safeParse(bodyObj);
  if (!reqParsed.success) {
    const issues = reqParsed.error.issues.map(
      (i) => `${i.path.join('.') || 'body'}: ${i.message}`,
    );
    sendError(res, validationError(issues));
    return null;
  }

  const apiKey = process.env['GEMINI_API_KEY']?.trim();
  if (!apiKey) {
    safeLog('GEMINI_API_KEY is missing');
    sendError(res, mapUpstreamError(401));
    return null;
  }

  return { apiKey, payload: reqParsed.data };
}
