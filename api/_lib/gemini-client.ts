import { GoogleGenerativeAI } from '@google/generative-ai';
import {
  AiPlanResponseSchema,
  type AiPlanResponse,
} from '../../src/schemas/index.js';
import { raceWithAbort } from '../../src/shared/index.js';
import { buildGenerationConfig } from './response-schema.js';

/** Minimal Gemini generative model interface used by the AI handler. */
export interface GeminiModelClient {
  generateContent(
    prompt: string,
    options: { signal: AbortSignal },
  ): Promise<{ response: { text(): string } }>;
}

/** Factory signature for constructing a configured Gemini model client. */
export type GeminiClientFactory = (
  apiKey: string,
  modelName: string,
  includeWhatIf: boolean,
) => GeminiModelClient;

/**
 * Instantiate the official `@google/generative-ai` model client for structured JSON output.
 *
 * @param apiKey - Server-side Gemini API key.
 * @param modelName - Target Gemini model identifier.
 * @param includeWhatIf - Whether to include `whatIfComparison` in the schema.
 * @returns Configured model client instance.
 */
function createGeminiModel(
  apiKey: string,
  modelName: string,
  includeWhatIf: boolean,
): GeminiModelClient {
  const genAI = new GoogleGenerativeAI(apiKey);
  return genAI.getGenerativeModel({
    model: modelName,
    generationConfig: buildGenerationConfig(modelName, includeWhatIf),
  });
}

/**
 * Invoke Gemini with abort-race timeout protection and one retry on malformed JSON output.
 *
 * @param params - Prompt, model settings, abort signal, and optional client factory.
 * @returns Validated `AiPlanResponse`, or `null` if both attempts return invalid JSON.
 */
export async function generatePlanWithRetry(params: {
  apiKey: string;
  modelName: string;
  prompt: string;
  includeWhatIf: boolean;
  signal: AbortSignal;
  createModel?: GeminiClientFactory;
}): Promise<AiPlanResponse | null> {
  const factory = params.createModel ?? createGeminiModel;
  const model = factory(params.apiKey, params.modelName, params.includeWhatIf);

  for (let attempt = 0; attempt < 2; attempt++) {
    const attemptPrompt =
      attempt === 0
        ? params.prompt
        : `${params.prompt}\n\nPrevious output did not match the JSON schema. Return strictly valid JSON matching all required fields.`;

    const result = await raceWithAbort(
      model.generateContent(attemptPrompt, { signal: params.signal }),
      params.signal,
    );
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
}
