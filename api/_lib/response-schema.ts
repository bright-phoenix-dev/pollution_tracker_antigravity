import {
  SchemaType,
  type GenerationConfig,
  type ResponseSchema,
} from '@google/generative-ai';
import { MAX_OUTPUT_TOKENS } from '../../src/shared/index.js';

/** Schema object supporting optional array cardinality bounds. */
type BoundedSchema = ResponseSchema & {
  maxItems?: number;
  minItems?: number;
};

type ThinkingGenerationConfig = GenerationConfig & {
  thinkingConfig?: { thinkingLevel: 'minimal' } | { thinkingBudget: number };
};

const WHAT_IF_CHOICE_SCHEMA: BoundedSchema = {
  type: SchemaType.OBJECT,
  properties: {
    label: { type: SchemaType.STRING },
    pros: {
      type: SchemaType.ARRAY,
      maxItems: 2,
      items: { type: SchemaType.STRING },
    } as BoundedSchema,
    cons: {
      type: SchemaType.ARRAY,
      maxItems: 2,
      items: { type: SchemaType.STRING },
    } as BoundedSchema,
    estimatedExposure: { type: SchemaType.STRING },
  },
  required: ['label', 'pros', 'cons', 'estimatedExposure'],
};

/**
 * Build the constrained JSON response schema passed to Gemini.
 *
 * @param includeWhatIf - Whether to require the optional `whatIfComparison` object.
 * @returns Bounded Gemini `ResponseSchema`.
 */
function buildResponseSchema(includeWhatIf: boolean): BoundedSchema {
  const properties: Record<string, BoundedSchema> = {
    personalizedPlan: {
      type: SchemaType.ARRAY,
      maxItems: 4,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          hour: { type: SchemaType.INTEGER },
          activity: { type: SchemaType.STRING },
          reasoning: { type: SchemaType.STRING },
          sustainableAlternative: { type: SchemaType.STRING },
          memberSpecific: {
            type: SchemaType.ARRAY,
            maxItems: 2,
            items: {
              type: SchemaType.OBJECT,
              properties: {
                memberName: { type: SchemaType.STRING },
                note: { type: SchemaType.STRING },
              },
              required: ['memberName', 'note'],
            },
          } as BoundedSchema,
        },
        required: ['hour', 'activity', 'reasoning'],
      },
    },
    indoorTips: {
      type: SchemaType.ARRAY,
      maxItems: 3,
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
    communityActions: {
      type: SchemaType.ARRAY,
      maxItems: 3,
      items: { type: SchemaType.STRING },
    },
    disclaimer: { type: SchemaType.STRING },
  };

  if (includeWhatIf) {
    properties['whatIfComparison'] = {
      type: SchemaType.OBJECT,
      properties: {
        choiceA: WHAT_IF_CHOICE_SCHEMA,
        choiceB: WHAT_IF_CHOICE_SCHEMA,
        recommendation: { type: SchemaType.STRING },
      },
      required: ['choiceA', 'choiceB', 'recommendation'],
    };
  }

  return {
    type: SchemaType.OBJECT,
    properties,
    required: [
      'personalizedPlan',
      'indoorTips',
      'communityActions',
      'disclaimer',
    ],
  };
}

/**
 * Build the Gemini `GenerationConfig` for structured JSON output with minimal thinking.
 *
 * @param modelName - Target Gemini model identifier.
 * @param includeWhatIf - Whether to include `whatIfComparison` in the schema.
 * @returns Configured `GenerationConfig`.
 */
export function buildGenerationConfig(
  modelName: string,
  includeWhatIf: boolean,
): GenerationConfig {
  const base: ThinkingGenerationConfig = {
    responseMimeType: 'application/json',
    responseSchema: buildResponseSchema(includeWhatIf),
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    temperature: 0.3,
  };
  // gemini-3.1-flash-lite supports thinkingLevel: 'minimal' (not thinkingBudget);
  // gemini-2.5 models use thinkingBudget: 0.
  if (modelName.includes('gemini-3')) {
    base.thinkingConfig = { thinkingLevel: 'minimal' };
  } else if (modelName.includes('gemini-2.5')) {
    base.thinkingConfig = { thinkingBudget: 0 };
  }
  return base;
}
