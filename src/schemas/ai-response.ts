import { z } from 'zod';

/**
 * Schema for a single hour in the AI-personalised plan.
 */
export const AiHourSchema = z.object({
  hour: z.number().min(0).max(23),
  activity: z.string(),
  reasoning: z.string(),
  sustainableAlternative: z.string().optional(),
  memberSpecific: z
    .array(
      z.object({
        memberName: z.string(),
        note: z.string(),
      }),
    )
    .optional(),
});

/** Inferred type for an AI plan hour. */
export type AiHour = z.infer<typeof AiHourSchema>;

/**
 * Schema for an AI-generated indoor tip.
 */
export const AiIndoorTipSchema = z.object({
  tip: z.string(),
  effectiveness: z.string(),
  budgetLevel: z.enum(['free', 'low', 'medium', 'high']),
  caveat: z.string().optional(),
});

/** Inferred type for an AI indoor tip. */
export type AiIndoorTip = z.infer<typeof AiIndoorTipSchema>;

/**
 * Schema for one side of a what-if comparison.
 */
export const WhatIfChoiceSchema = z.object({
  label: z.string(),
  pros: z.array(z.string()),
  cons: z.array(z.string()),
  estimatedExposure: z.string(),
});

/** Inferred type for a what-if choice. */
export type WhatIfChoice = z.infer<typeof WhatIfChoiceSchema>;

/**
 * Schema for the full AI response.
 * This is used as both the Gemini responseSchema and the
 * client-side validation schema.
 */
export const AiPlanResponseSchema = z.object({
  personalizedPlan: z.array(AiHourSchema),
  indoorTips: z.array(AiIndoorTipSchema),
  whatIfComparison: z
    .object({
      choiceA: WhatIfChoiceSchema,
      choiceB: WhatIfChoiceSchema,
      recommendation: z.string(),
    })
    .optional(),
  communityActions: z.array(z.string()),
  disclaimer: z.string(),
});

/** Inferred type for the AI plan response. */
export type AiPlanResponse = z.infer<typeof AiPlanResponseSchema>;
