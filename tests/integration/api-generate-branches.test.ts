import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { resetRateLimits } from '../../src/shared/rate-limiter';
import { buildGenerationConfig } from '../../api/_lib/response-schema';
import { getClientIp } from '../../api/_lib/request-validation';

const mockGenerateContent = vi.fn();

vi.mock('@google/generative-ai', () => ({
  SchemaType: {
    OBJECT: 'OBJECT',
    ARRAY: 'ARRAY',
    STRING: 'STRING',
    INTEGER: 'INTEGER',
  },
  GoogleGenerativeAI: class MockGoogleGenerativeAI {
    getGenerativeModel() {
      return {
        generateContent: mockGenerateContent,
      };
    }
  },
}));

import handler from '../../api/generate';

const basePayload = {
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

function createMockRes(): {
  res: VercelResponse;
  getStatus: () => number;
  getBody: () => unknown;
  getHeaders: () => Record<string, string>;
} {
  let statusCode = 200;
  let body: unknown = null;
  const headers: Record<string, string> = {};

  const res = {
    setHeader: vi.fn((k: string, v: string) => {
      headers[k.toLowerCase()] = v;
      return res;
    }),
    status: vi.fn((code: number) => {
      statusCode = code;
      return res;
    }),
    json: vi.fn((data: unknown) => {
      body = data;
      return res;
    }),
  } as unknown as VercelResponse;

  return {
    res,
    getStatus: () => statusCode,
    getBody: () => body,
    getHeaders: () => headers,
  };
}

function createReq(overrides: Partial<VercelRequest> = {}): VercelRequest {
  return {
    method: 'POST',
    headers: { 'x-forwarded-for': '203.0.113.22' },
    body: basePayload,
    socket: { remoteAddress: '203.0.113.22' },
    ...overrides,
  } as unknown as VercelRequest;
}

describe('api/ modular helper and handler branch coverage', () => {
  const originalKey = process.env['GEMINI_API_KEY'];
  const originalModel = process.env['GEMINI_MODEL'];

  beforeEach(() => {
    resetRateLimits();
    mockGenerateContent.mockReset();
    process.env['GEMINI_API_KEY'] =
      ['AI', 'za', 'Sy'].join('') + 'FakeTestKey12345678901234567890';
  });

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env['GEMINI_API_KEY'];
    } else {
      process.env['GEMINI_API_KEY'] = originalKey;
    }
    if (originalModel === undefined) {
      delete process.env['GEMINI_MODEL'];
    } else {
      process.env['GEMINI_MODEL'] = originalModel;
    }
  });

  it('builds schemas for what_if and sets thinkingConfig by model family', () => {
    const g3 = buildGenerationConfig('gemini-3.1-flash-lite', true) as {
      thinkingConfig?: unknown;
      responseSchema?: { properties?: Record<string, unknown> };
    };
    expect(g3.thinkingConfig).toEqual({ thinkingLevel: 'minimal' });
    expect(g3.responseSchema?.properties?.['whatIfComparison']).toBeDefined();

    const g25 = buildGenerationConfig('gemini-2.5-flash', false) as {
      thinkingConfig?: unknown;
      responseSchema?: { properties?: Record<string, unknown> };
    };
    expect(g25.thinkingConfig).toEqual({ thinkingBudget: 0 });
    expect(
      g25.responseSchema?.properties?.['whatIfComparison'],
    ).toBeUndefined();
  });

  it('extracts client IP across string, array, socket, and missing headers', () => {
    expect(
      getClientIp(
        createReq({ headers: { 'x-forwarded-for': ['10.0.0.1, 10.0.0.2'] } }),
      ),
    ).toBe('10.0.0.1');
    expect(
      getClientIp(
        createReq({
          headers: {},
          socket: { remoteAddress: '127.0.0.1' } as never,
        }),
      ),
    ).toBe('127.0.0.1');
    expect(
      getClientIp(createReq({ headers: {}, socket: undefined as never })),
    ).toBe('unknown');
  });

  it('returns 400 when payload fails AiRequestSchema validation', async () => {
    const mock = createMockRes();
    await handler(createReq({ body: { invalid: true } }), mock.res);
    expect(mock.getStatus()).toBe(400);
    expect(JSON.stringify(mock.getBody())).toContain('VALIDATION_ERROR');
  });

  it('enforces per-IP rate limiting with HTTP 429 and Retry-After', async () => {
    mockGenerateContent.mockResolvedValue({
      response: {
        text: () =>
          JSON.stringify({
            personalizedPlan: [
              {
                hour: 13,
                activity: 'Short errand',
                reasoning: 'Lower PM2.5.',
              },
            ],
            indoorTips: [
              {
                tip: 'Seal windows',
                effectiveness: '20-60% lower PM2.5.',
                budgetLevel: 'free',
              },
            ],
            communityActions: ['Do not burn waste.'],
            disclaimer: 'General info only.',
          }),
      },
    });

    for (let i = 0; i < 10; i++) {
      const ok = createMockRes();
      await handler(createReq(), ok.res);
      expect(ok.getStatus()).toBe(200);
    }

    const limited = createMockRes();
    await handler(createReq(), limited.res);
    expect(limited.getStatus()).toBe(429);
    expect(limited.getHeaders()['retry-after']).toBeDefined();
  });

  it('handles non-Error upstream rejections and what_if requests cleanly', async () => {
    process.env['GEMINI_MODEL'] = 'gemini-2.5-flash';
    mockGenerateContent.mockRejectedValueOnce('raw string failure');

    const failMock = createMockRes();
    await handler(
      createReq({
        body: {
          ...basePayload,
          requestType: 'what_if',
          whatIfChoices: { choiceA: 'Car', choiceB: 'Metro' },
        },
      }),
      failMock.res,
    );
    expect(failMock.getStatus()).toBe(502);
  });
});
