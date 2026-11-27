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
