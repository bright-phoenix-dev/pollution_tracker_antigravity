import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  buildGeminiPrompt,
  extractUpstreamStatus,
  mapUpstreamError,
  resolveAiTimeoutMs,
  resolveModel,
  safeLog,
} from '../src/shared/index.js';
import {
  generatePlanWithRetry,
  type GeminiClientFactory,
} from './_lib/gemini-client.js';
import {
  sendError,
  setSecurityHeaders,
  validateGenerateRequest,
} from './_lib/request-validation.js';

/**
 * Execute the Clear Air AI plan generation pipeline with an injectable model factory
 * for plain Node ESM verification alongside Vercel runtime execution.
 *
 * @param req - Incoming Vercel request.
 * @param res - Outgoing Vercel response.
 * @param createModel - Optional Gemini client factory override for Node ESM tests.
 */
export async function runGenerateHandler(
  req: VercelRequest,
  res: VercelResponse,
  createModel?: GeminiClientFactory,
): Promise<void> {
  setSecurityHeaders(res);

  const valid = validateGenerateRequest(req, res);
  if (!valid) {
    return;
  }

  const modelName = resolveModel();
  const prompt = buildGeminiPrompt(valid.payload);
  const includeWhatIf = valid.payload.requestType === 'what_if';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), resolveAiTimeoutMs());

  try {
    const plan = await generatePlanWithRetry({
      apiKey: valid.apiKey,
      modelName,
      prompt,
      includeWhatIf,
      signal: controller.signal,
      createModel,
    });
    if (!plan) {
      safeLog('Gemini returned malformed JSON after retry');
      sendError(res, mapUpstreamError(502));
      return;
    }
    res.status(200).json(plan);
  } catch (err: unknown) {
    const { status, retryAfter } = extractUpstreamStatus(
      err,
      controller.signal.aborted,
    );
    safeLog(
      'Gemini request failed',
      status,
      err instanceof Error ? err.message : 'unknown',
    );
    sendError(res, mapUpstreamError(status, retryAfter));
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Vercel serverless handler for Clear Air AI plan generation.
 * Accepts POST JSON (`object`, `string`, or `Buffer`), enforces rate limits
 * and Zod validation, invokes Gemini with a configurable timeout (default 25s,
 * below the 30s `maxDuration`), maps timeouts to HTTP 504, and maps invalid
 * model output to HTTP 502.
 */
export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
): Promise<void> {
  await runGenerateHandler(req, res);
}
