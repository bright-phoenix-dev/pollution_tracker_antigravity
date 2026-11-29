import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { resetRateLimits } from '../../src/shared/rate-limiter';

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

const validPayload = {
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
    memberAlerts: [
      { memberName: 'Asha', alert: 'Stay indoors', severity: 'danger' },
    ],
  },
  requestType: 'full_plan',
};

const validAiPlan = {
  personalizedPlan: [
    {
      hour: 13,
      activity: 'Keep windows closed and run indoor filter',
      reasoning: 'US EPA AQI ~200 remains Unhealthy.',
    },
  ],
  indoorTips: [
    {
      tip: 'Seal window gaps with damp towels.',
      effectiveness: 'Roughly 20-60% PM2.5 reduction vs open windows.',
      budgetLevel: 'free',
    },
  ],
  communityActions: ['Avoid burning leaves or waste.'],
  disclaimer: 'General guidance only, not medical advice.',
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

function createMockReq(overrides: Partial<VercelRequest> = {}): VercelRequest {
  return {
    method: 'POST',
    headers: { 'x-forwarded-for': '203.0.113.10' },
    body: validPayload,
    socket: { remoteAddress: '203.0.113.10' },
    ...overrides,
  } as unknown as VercelRequest;
}

describe('POST /api/generate serverless handler (mocked Gemini)', () => {
  const originalKey = process.env['GEMINI_API_KEY'];

  beforeEach(() => {
    resetRateLimits();
    mockGenerateContent.mockReset();
    // Runtime-assembled fake key (avoids literal key pattern in source)
    process.env['GEMINI_API_KEY'] =
      ['AI', 'za', 'Sy'].join('') + 'FakeTestKey12345678901234567890';
  });

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env['GEMINI_API_KEY'];
    } else {
      process.env['GEMINI_API_KEY'] = originalKey;
    }
  });

  it('returns 200 with validated AI plan and security headers', async () => {
    mockGenerateContent.mockResolvedValue({
      response: { text: () => JSON.stringify(validAiPlan) },
    });

    const mock = createMockRes();
    await handler(createMockReq(), mock.res);

    expect(mock.getStatus()).toBe(200);
    expect(mock.getBody()).toEqual(validAiPlan);
    expect(mock.getHeaders()['x-content-type-options']).toBe('nosniff');
    expect(mock.getHeaders()['cache-control']).toBe('no-store');
  });

  it('accepts JSON string and Buffer request bodies', async () => {
    mockGenerateContent.mockResolvedValue({
      response: { text: () => JSON.stringify(validAiPlan) },
    });

    const strMock = createMockRes();
    await handler(
      createMockReq({ body: JSON.stringify(validPayload) }),
      strMock.res,
    );
    expect(strMock.getStatus()).toBe(200);

    const bufMock = createMockRes();
    await handler(
      createMockReq({
        body: Buffer.from(JSON.stringify(validPayload), 'utf-8'),
      }),
      bufMock.res,
    );
    expect(bufMock.getStatus()).toBe(200);
  });

  it('retries once on malformed JSON and succeeds on second attempt', async () => {
    mockGenerateContent
      .mockResolvedValueOnce({ response: { text: () => '{broken json' } })
      .mockResolvedValueOnce({
        response: { text: () => JSON.stringify(validAiPlan) },
      });

    const mock = createMockRes();
    await handler(createMockReq(), mock.res);

    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
    expect(mock.getStatus()).toBe(200);
  });

  it('returns 502 when Gemini returns malformed JSON twice', async () => {
    mockGenerateContent.mockResolvedValue({
      response: { text: () => 'not valid json' },
    });

    const mock = createMockRes();
    await handler(createMockReq(), mock.res);

    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
    expect(mock.getStatus()).toBe(502);
  });

  it('maps upstream 429 to safe rate-limit response with Retry-After', async () => {
    mockGenerateContent.mockRejectedValue({
      status: 429,
      message: 'Quota exceeded',
    });

    const mock = createMockRes();
    await handler(createMockReq(), mock.res);

    expect(mock.getStatus()).toBe(429);
    expect(mock.getHeaders()['retry-after']).toBe('60');
    expect(JSON.stringify(mock.getBody())).toContain('usage limit');
  });

  it('maps upstream 404 to safe model-unavailable response', async () => {
    mockGenerateContent.mockRejectedValue({
      status: 404,
      message: 'Model not found',
    });

    const mock = createMockRes();
    await handler(createMockReq(), mock.res);

    expect(mock.getStatus()).toBe(404);
    expect(JSON.stringify(mock.getBody())).toContain('unavailable');
  });

  it('maps missing API key or upstream 401 to safe generic auth error', async () => {
    delete process.env['GEMINI_API_KEY'];
    const noKeyMock = createMockRes();
    await handler(createMockReq(), noKeyMock.res);
    expect(noKeyMock.getStatus()).toBe(401);

    process.env['GEMINI_API_KEY'] =
      ['AI', 'za', 'Sy'].join('') + 'FakeTestKey12345678901234567890';
    mockGenerateContent.mockRejectedValue({
      status: 401,
      message: 'Invalid API key',
    });
    const errMock = createMockRes();
    await handler(createMockReq(), errMock.res);
    expect(errMock.getStatus()).toBe(401);
    expect(JSON.stringify(errMock.getBody())).not.toContain('AIza');
  });

  it('maps upstream timeout (AbortError) to 504 AI_TIMEOUT, not 502', async () => {
    mockGenerateContent.mockRejectedValue(
      Object.assign(new Error('The operation was aborted'), {
        name: 'AbortError',
      }),
    );

    const mock = createMockRes();
    await handler(createMockReq(), mock.res);

    expect(mock.getStatus()).toBe(504);
    expect(mock.getBody()).toEqual({
      error: {
        status: 504,
        code: 'AI_TIMEOUT',
        message: 'AI took too long. Your rule-based plan is shown below.',
      },
    });
  });

  it('aborts a hanging Gemini call via AI_TIMEOUT_MS and returns 504', async () => {
    const prevTimeout = process.env['AI_TIMEOUT_MS'];
    process.env['AI_TIMEOUT_MS'] = '100';
    mockGenerateContent.mockImplementation(
      () =>
        new Promise(() => {
          // Intentionally never resolves to simulate slow upstream
        }),
    );

    try {
      const mock = createMockRes();
      await handler(createMockReq(), mock.res);

      expect(mock.getStatus()).toBe(504);
      expect(JSON.stringify(mock.getBody())).toContain(
        'AI took too long. Your rule-based plan is shown below.',
      );
    } finally {
      if (prevTimeout === undefined) {
        delete process.env['AI_TIMEOUT_MS'];
      } else {
        process.env['AI_TIMEOUT_MS'] = prevTimeout;
      }
    }
  });

  it('rejects non-POST methods with 405 and invalid JSON with 400', async () => {
    const getMock = createMockRes();
    await handler(createMockReq({ method: 'GET' }), getMock.res);
    expect(getMock.getStatus()).toBe(405);

    const badMock = createMockRes();
    await handler(createMockReq({ body: '' }), badMock.res);
    expect(badMock.getStatus()).toBe(400);
  });
});
