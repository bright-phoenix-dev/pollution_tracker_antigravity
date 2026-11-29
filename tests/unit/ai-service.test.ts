import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  requestAiPlan,
  clearAiCache,
  buildAiCacheKey,
} from '../../src/services/ai-service';
import type { AiRequest } from '../../src/schemas/index';

const sampleRequest: AiRequest = {
  profile: {
    id: '550e8400-e29b-41d4-a716-446655440001',
    city: 'Delhi',
    latitude: 28.61,
    longitude: 77.21,
    members: [
      {
        id: '550e8400-e29b-41d4-a716-446655440000',
        name: 'Asha',
        ageGroup: 'child',
        conditions: ['asthma'],
      },
    ],
    commuteMode: 'car',
    homeType: 'apartment',
    hasPurifier: false,
    budget: 'low',
    createdAt: '2026-11-27T09:00:00Z',
    updatedAt: '2026-11-27T09:00:00Z',
  },
  airQuality: {
    latitude: 28.61,
    longitude: 77.21,
    current: {
      time: '2026-11-27T09:00',
      us_aqi: 200,
      pm2_5: 150,
      pm10: 210,
      nitrogen_dioxide: 60,
      ozone: 20,
    },
    hourly: {
      time: ['2026-11-27T09:00'],
      us_aqi: [200],
      pm2_5: [150],
      pm10: [210],
      nitrogen_dioxide: [60],
      ozone: [20],
    },
    fetchedAt: 1700000000000,
  },
  ruleEngineOutput: {
    category: 'unhealthy',
    hourlyPlan: [],
    indoorHacks: [],
    commuteAlternatives: [],
    memberAlerts: [],
  },
  requestType: 'full_plan',
};

const validPlan = {
  personalizedPlan: [
    {
      hour: 13,
      activity: 'Stay indoors',
      reasoning: 'High winter smog',
    },
  ],
  indoorTips: [
    {
      tip: 'Seal gaps',
      effectiveness: 'Roughly 20-60% lower PM2.5',
      budgetLevel: 'free',
    },
  ],
  communityActions: ['Avoid burning leaves'],
  disclaimer: 'General guidance only.',
};

describe('ai-service', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    clearAiCache();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('builds stable cache keys for identical requests', () => {
    expect(buildAiCacheKey(sampleRequest)).toBe(
      buildAiCacheKey({ ...sampleRequest }),
    );
  });

  it('calls /api/generate once and caches identical requests', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify(validPlan), { status: 200 }),
      );
    globalThis.fetch = fetchMock;

    const first = await requestAiPlan(sampleRequest, { minCooldownMs: 0 });
    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.fromCache).toBe(false);
      expect(first.plan.disclaimer).toContain('General guidance');
    }

    const second = await requestAiPlan(sampleRequest, { minCooldownMs: 0 });
    expect(second.ok).toBe(true);
    if (second.ok) {
      expect(second.fromCache).toBe(true);
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns safe fallback result on 429 error without throwing', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            status: 429,
            code: 'RATE_LIMITED',
            message: 'AI usage limit reached. Please try again later.',
            retryAfterSeconds: 60,
          },
        }),
        { status: 429 },
      ),
    );

    const res = await requestAiPlan(sampleRequest, { minCooldownMs: 0 });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.status).toBe(429);
      expect(res.fallbackReason).toContain('limit');
    }
  });

  it('returns safe fallback result when server sends malformed schema', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ bad: true }), { status: 200 }),
      );

    const res = await requestAiPlan(sampleRequest, { minCooldownMs: 0 });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('INVALID_AI_RESPONSE');
    }
  });

  it('returns 504 timeout message and fallback metadata when server returns 504', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            status: 504,
            code: 'AI_TIMEOUT',
            message: 'AI took too long. Your rule-based plan is shown below.',
          },
        }),
        { status: 504 },
      ),
    );

    const res = await requestAiPlan(sampleRequest, { minCooldownMs: 0 });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.status).toBe(504);
      expect(res.error.code).toBe('AI_TIMEOUT');
      expect(res.error.message).toBe(
        'AI took too long. Your rule-based plan is shown below.',
      );
    }
  });

  it('returns 504 timeout message on client-side abort', async () => {
    globalThis.fetch = vi
      .fn()
      .mockRejectedValue(
        Object.assign(new Error('Aborted'), { name: 'AbortError' }),
      );

    const res = await requestAiPlan(sampleRequest, { minCooldownMs: 0 });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.status).toBe(504);
      expect(res.error.message).toBe(
        'AI took too long. Your rule-based plan is shown below.',
      );
    }
  });

  it('debounces rapid consecutive requests and falls back on non-JSON 500 error', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(new Response('Internal Error', { status: 500 }));

    const first = await requestAiPlan(sampleRequest, { minCooldownMs: 5_000 });
    expect(first.ok).toBe(false);
    if (!first.ok) {
      expect(first.error.code).toBe('AI_UNAVAILABLE');
    }

    const debounced = await requestAiPlan(
      {
        ...sampleRequest,
        requestType: 'what_if',
        whatIfChoices: { choiceA: 'A', choiceB: 'B' },
      },
      { minCooldownMs: 5_000 },
    );
    expect(debounced.ok).toBe(false);
    if (!debounced.ok) {
      expect(debounced.error.code).toBe('CLIENT_DEBOUNCED');
    }
  });

  it('returns safe fallback result on network error', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline'));

    const res = await requestAiPlan(sampleRequest, { minCooldownMs: 0 });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('NETWORK_ERROR');
    }
  });
});
