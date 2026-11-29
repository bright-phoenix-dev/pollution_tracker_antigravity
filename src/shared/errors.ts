/**
 * Error codes and safe error mapping.
 * Never exposes raw upstream errors or stack traces to the client.
 */

/** Application error codes returned to the client. */
export interface AppError {
  status: number;
  code: string;
  message: string;
  retryAfterSeconds?: number;
}

/**
 * Map an HTTP status (or upstream error code) to a safe client-facing error.
 *
 * @param upstreamStatus - HTTP status from Gemini or other upstream.
 * @param retryAfter - Optional Retry-After header value (seconds).
 * @returns A sanitised {@link AppError} safe to send to the browser.
 */
export function mapUpstreamError(
  upstreamStatus: number,
  retryAfter?: number,
): AppError {
  switch (upstreamStatus) {
    case 429:
      return {
        status: 429,
        code: 'RATE_LIMITED',
        message: 'AI usage limit reached. Please try again later.',
        retryAfterSeconds: retryAfter ?? 60,
      };
    case 404:
      return {
        status: 404,
        code: 'MODEL_UNAVAILABLE',
        message:
          'The AI model is currently unavailable. The app still works without AI.',
      };
    case 401:
    case 403:
      return {
        status: 401,
        code: 'AUTH_ERROR',
        message:
          'AI service configuration error. Please check the server setup.',
      };
    case 504:
      return {
        status: 504,
        code: 'AI_TIMEOUT',
        message: 'AI took too long. Your rule-based plan is shown below.',
      };
    default:
      return {
        status: 502,
        code: 'AI_PROCESSING_ERROR',
        message: 'AI response could not be processed. Try again shortly.',
      };
  }
}

/**
 * Map a Zod validation error to a client-safe 400.
 *
 * @param issues - Zod issue descriptions.
 */
export function validationError(issues: string[]): AppError {
  return {
    status: 400,
    code: 'VALIDATION_ERROR',
    message: `Invalid request: ${issues.join('; ')}`,
  };
}

/**
 * Map a rate-limit hit to a client-safe 429.
 *
 * @param retryAfterSeconds - Seconds until the client can retry.
 */
export function rateLimitError(retryAfterSeconds: number): AppError {
  return {
    status: 429,
    code: 'RATE_LIMITED',
    message: 'Too many requests. Please wait before trying again.',
    retryAfterSeconds,
  };
}

/**
 * Extract a safe HTTP status code from an upstream Gemini error.
 * Distinguishes aborts/timeouts (504) from quota (429), missing model (404),
 * auth errors (401), and generic failures (502).
 */
export function extractUpstreamStatus(
  err: unknown,
  timedOut: boolean,
): { status: number; retryAfter?: number } {
  if (timedOut) {
    return { status: 504 };
  }
  if (typeof err === 'object' && err !== null) {
    const rec = err as Record<string, unknown>;
    const name = typeof rec['name'] === 'string' ? rec['name'] : '';
    const msg = typeof rec['message'] === 'string' ? rec['message'] : '';
    if (name === 'AbortError' || /abort|timed?\s*out/i.test(msg)) {
      return { status: 504 };
    }
    const rawStatus = rec['status'] ?? rec['statusCode'];
    if (typeof rawStatus === 'number') {
      return { status: rawStatus };
    }
    if (/\b429\b|quota|rate limit/i.test(msg)) return { status: 429 };
    if (/\b404\b|not found/i.test(msg)) return { status: 404 };
    if (/\b401\b|\b403\b|api key|unauthorized/i.test(msg)) {
      return { status: 401 };
    }
  }
  return { status: 502 };
}

/**
 * Race a promise against an AbortSignal so hung upstream SDK calls settle
 * promptly with an `AbortError` when the server deadline fires.
 */
export function raceWithAbort<T>(
  promise: Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  if (signal.aborted) {
    return Promise.reject(
      Object.assign(new Error('Upstream AI request timed out'), {
        name: 'AbortError',
      }),
    );
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => {
      reject(
        Object.assign(new Error('Upstream AI request timed out'), {
          name: 'AbortError',
        }),
      );
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (val) => {
        signal.removeEventListener('abort', onAbort);
        resolve(val);
      },
      (err: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      },
    );
  });
}
