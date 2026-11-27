import { describe, it, expect, beforeEach, vi } from 'vitest';
import { checkRateLimit, resetRateLimits } from '../../src/shared/rate-limiter';

describe('checkRateLimit', () => {
  beforeEach(() => {
    resetRateLimits();
  });

  it('allows the first request', () => {
    const result = checkRateLimit('1.2.3.4');
    expect(result.allowed).toBe(true);
  });

  it('allows up to per-IP limit', () => {
    // Default per-IP limit is 10
    for (let i = 0; i < 10; i++) {
      expect(checkRateLimit('1.2.3.4').allowed).toBe(true);
    }
  });

  it('blocks after per-IP limit exceeded', () => {
    for (let i = 0; i < 10; i++) {
      checkRateLimit('1.2.3.4');
    }
    const result = checkRateLimit('1.2.3.4');
    expect(result.allowed).toBe(false);
    expect(result.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('allows different IPs independently', () => {
    for (let i = 0; i < 10; i++) {
      checkRateLimit('1.2.3.4');
    }
    expect(checkRateLimit('1.2.3.4').allowed).toBe(false);
    expect(checkRateLimit('5.6.7.8').allowed).toBe(true);
  });

  it('blocks after global limit exceeded', () => {
    // Default global limit is 30 per minute
    for (let i = 0; i < 30; i++) {
      checkRateLimit(`10.0.0.${i}`);
    }
    const result = checkRateLimit('10.0.0.99');
    expect(result.allowed).toBe(false);
  });

  it('allows requests after window expires', () => {
    for (let i = 0; i < 10; i++) {
      checkRateLimit('1.2.3.4');
    }
    expect(checkRateLimit('1.2.3.4').allowed).toBe(false);

    // Advance time past the window (60 seconds)
    vi.useFakeTimers();
    vi.advanceTimersByTime(61_000);
    expect(checkRateLimit('1.2.3.4').allowed).toBe(true);
    vi.useRealTimers();
  });

  it('resetRateLimits clears all state', () => {
    for (let i = 0; i < 10; i++) {
      checkRateLimit('1.2.3.4');
    }
    expect(checkRateLimit('1.2.3.4').allowed).toBe(false);
    resetRateLimits();
    expect(checkRateLimit('1.2.3.4').allowed).toBe(true);
  });
});
