import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  GoogleGenerativeAI,
  SchemaType,
  type GenerationConfig,
  type ResponseSchema,
} from '@google/generative-ai';
import {
  AiPlanResponseSchema,
  AiRequestSchema,
  type AiPlanResponse,
} from '../src/schemas/index.js';
import {
  buildGeminiPrompt,
  checkRateLimit,
  mapUpstreamError,
  MAX_OUTPUT_TOKENS,
  parseBody,
  rateLimitError,
  resolveModel,
  safeLog,
  validationError,
  type AppError,
} from '../src/shared/index.js';

const UPSTREAM_TIMEOUT_MS = 15_000;

const WHAT_IF_CHOICE_SCHEMA: ResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    label: { type: SchemaType.STRING },
    pros: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    cons: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    estimatedExposure: { type: SchemaType.STRING },
  },
  required: ['label', 'pros', 'cons', 'estimatedExposure'],
};

const GEMINI_RESPONSE_SCHEMA: ResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    personalizedPlan: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          hour: { type: SchemaType.INTEGER },
          activity: { type: SchemaType.STRING },
          reasoning: { type: SchemaType.STRING },
          sustainableAlternative: { type: SchemaType.STRING },
          memberSpecific: {
            type: SchemaType.ARRAY,
            items: {
              type: SchemaType.OBJECT,
              properties: {
                memberName: { type: SchemaType.STRING },
                note: { type: SchemaType.STRING },
              },
              required: ['memberName', 'note'],
            },
          },
        },
        required: ['hour', 'activity', 'reasoning'],
      },
    },
    indoorTips: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          tip: { type: SchemaType.STRING },
          effectiveness: { type: SchemaType.STRING },
          budgetLevel: {
            type: SchemaType.STRING,
            format: 'enum',
            enum: ['free', 'low', 'medium', 'high'],
          },
          caveat: { type: SchemaType.STRING },
        },
        required: ['tip', 'effectiveness', 'budgetLevel'],
      },
    },
    whatIfComparison: {
      type: SchemaType.OBJECT,
      properties: {
        choiceA: WHAT_IF_CHOICE_SCHEMA,
        choiceB: WHAT_IF_CHOICE_SCHEMA,
        recommendation: { type: SchemaType.STRING },
      },
      required: ['choiceA', 'choiceB', 'recommendation'],
    },
    communityActions: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    disclaimer: { type: SchemaType.STRING },
  },
  required: [
    'personalizedPlan',
    'indoorTips',
    'communityActions',
    'disclaimer',
  ],
};

type ThinkingGenerationConfig = GenerationConfig & {
  thinkingConfig?: { thinkingLevel: 'minimal' } | { thinkingBudget: number };
};

function buildGenerationConfig(modelName: string): GenerationConfig {
  const base: ThinkingGenerationConfig = {
    responseMimeType: 'application/json',
    responseSchema: GEMINI_RESPONSE_SCHEMA,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    temperature: 0.4,
  };
  if (modelName.includes('gemini-3')) {
    base.thinkingConfig = { thinkingLevel: 'minimal' };
  } else if (modelName.includes('gemini-2.5')) {
    base.thinkingConfig = { thinkingBudget: 0 };
  }
  return base;
}

function getClientIp(req: VercelRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  const first = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  if (first && first.trim().length > 0) {
    return first.split(',')[0]?.trim() ?? 'unknown';
  }
  return req.socket?.remoteAddress ?? 'unknown';
}

function setSecurityHeaders(res: VercelResponse): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Frame-Options', 'DENY');
}

function sendError(res: VercelResponse, err: AppError): void {
  if (err.retryAfterSeconds !== undefined) {
    res.setHeader('Retry-After', String(err.retryAfterSeconds));
  }
  res.status(err.status).json({ error: err });
}

function extractUpstreamStatus(err: unknown): {
  status: number;
  retryAfter?: number;
} {
  if (typeof err === 'object' && err !== null) {
    const rec = err as Record<string, unknown>;
    const rawStatus = rec['status'] ?? rec['statusCode'];
    if (typeof rawStatus === 'number') {
      return { status: rawStatus };
    }
    const msg = typeof rec['message'] === 'string' ? rec['message'] : '';
    if (/\b429\b|quota|rate limit/i.test(msg)) return { status: 429 };
    if (/\b404\b|not found/i.test(msg)) return { status: 404 };
    if (/\b401\b|\b403\b|api key|unauthorized/i.test(msg)) {
      return { status: 401 };
    }
  }
  return { status: 502 };
}

async function generateWithSingleRetry(
  apiKey: string,
  modelName: string,
  prompt: string,
): Promise<AiPlanResponse | null> {
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: modelName,
    generationConfig: buildGenerationConfig(modelName),
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const attemptPrompt =
        attempt === 0
          ? prompt
          : `${prompt}\n\nPrevious output did not match the JSON schema. Return strictly valid JSON matching all required fields.`;

      const result = await model.generateContent(attemptPrompt, {
        signal: controller.signal,
      });
      const text = result.response.text();

      try {
        const parsedJson: unknown = JSON.parse(text);
        const validated = AiPlanResponseSchema.safeParse(parsedJson);
        if (validated.success) {
          return validated.data;
        }
      } catch {
        // Malformed JSON — retry once if this was attempt 0
      }
    }
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Vercel serverless handler for Clear Air AI plan generation.
 * Accepts POST JSON (`object`, `string`, or `Buffer`), enforces rate limits
 * and Zod validation, invokes Gemini once (with 1 schema-repair retry), and
 * maps errors safely without leaking API keys or stack traces.
 */
export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
): Promise<void> {
  setSecurityHeaders(res);

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({
      error: {
        status: 405,
        code: 'METHOD_NOT_ALLOWED',
        message: 'Method not allowed',
      },
    });
    return;
  }

  const rate = checkRateLimit(getClientIp(req));
  if (!rate.allowed) {
    sendError(res, rateLimitError(rate.retryAfterSeconds));
    return;
  }

  const bodyObj = parseBody(req.body);
  if (!bodyObj) {
    sendError(res, validationError(['Request body must be valid JSON']));
    return;
  }

  const reqParsed = AiRequestSchema.safeParse(bodyObj);
  if (!reqParsed.success) {
    const issues = reqParsed.error.issues.map(
      (i) => `${i.path.join('.') || 'body'}: ${i.message}`,
    );
    sendError(res, validationError(issues));
    return;
  }

  const apiKey = process.env['GEMINI_API_KEY']?.trim();
  if (!apiKey) {
    safeLog('GEMINI_API_KEY is missing');
    sendError(res, mapUpstreamError(401));
    return;
  }

  const modelName = resolveModel();
  const prompt = buildGeminiPrompt(reqParsed.data);

  try {
    const plan = await generateWithSingleRetry(apiKey, modelName, prompt);
    if (!plan) {
      safeLog('Gemini returned malformed JSON after retry');
      sendError(res, mapUpstreamError(502));
      return;
    }
    res.status(200).json(plan);
  } catch (err: unknown) {
    const { status, retryAfter } = extractUpstreamStatus(err);
    safeLog(
      'Gemini request failed',
      status,
      err instanceof Error ? err.message : 'unknown',
    );
    sendError(res, mapUpstreamError(status, retryAfter));
  }
}
