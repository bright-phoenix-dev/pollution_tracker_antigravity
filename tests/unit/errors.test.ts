import { describe, it, expect } from 'vitest';
import {
  mapUpstreamError,
  validationError,
  rateLimitError,
} from '../../src/shared/errors';

describe('mapUpstreamError', () => {
  it('maps 429 to RATE_LIMITED with retry', () => {
    const err = mapUpstreamError(429, 30);
    expect(err.status).toBe(429);
    expect(err.code).toBe('RATE_LIMITED');
    expect(err.retryAfterSeconds).toBe(30);
    expect(err.message).toContain('limit');
  });

  it('maps 429 without explicit retry to 60s default', () => {
    const err = mapUpstreamError(429);
    expect(err.retryAfterSeconds).toBe(60);
  });

  it('maps 404 to MODEL_UNAVAILABLE', () => {
    const err = mapUpstreamError(404);
    expect(err.status).toBe(404);
    expect(err.code).toBe('MODEL_UNAVAILABLE');
  });

  it('maps 401 to AUTH_ERROR', () => {
    const err = mapUpstreamError(401);
    expect(err.status).toBe(401);
    expect(err.code).toBe('AUTH_ERROR');
  });

  it('maps 403 to AUTH_ERROR', () => {
    const err = mapUpstreamError(403);
    expect(err.status).toBe(401);
    expect(err.code).toBe('AUTH_ERROR');
  });

  it('maps 504 to AI_TIMEOUT with rule-based fallback guidance', () => {
    const err = mapUpstreamError(504);
    expect(err.status).toBe(504);
    expect(err.code).toBe('AI_TIMEOUT');
    expect(err.message).toBe(
      'AI took too long. Your rule-based plan is shown below.',
    );
  });

  it('maps unknown status to 502 AI_PROCESSING_ERROR', () => {
    const err = mapUpstreamError(500);
    expect(err.status).toBe(502);
    expect(err.code).toBe('AI_PROCESSING_ERROR');
  });

  it('maps 503 to 502', () => {
    const err = mapUpstreamError(503);
    expect(err.status).toBe(502);
  });

  it('never includes raw error details', () => {
    const err = mapUpstreamError(500);
    expect(err.message).not.toContain('stack');
    expect(err.message).not.toContain('Error');
  });
});

describe('validationError', () => {
  it('returns 400 with issue details', () => {
    const err = validationError(['city is required', 'latitude invalid']);
    expect(err.status).toBe(400);
    expect(err.code).toBe('VALIDATION_ERROR');
    expect(err.message).toContain('city is required');
    expect(err.message).toContain('latitude invalid');
  });
});

describe('rateLimitError', () => {
  it('returns 429 with retry seconds', () => {
    const err = rateLimitError(45);
    expect(err.status).toBe(429);
    expect(err.retryAfterSeconds).toBe(45);
  });
});
