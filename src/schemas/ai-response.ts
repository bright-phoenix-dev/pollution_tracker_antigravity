import { z } from 'zod';

const AiHourSchema = z.object({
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

const AiIndoorTipSchema = z.object({
  tip: z.string(),
  effectiveness: z.string(),
  budgetLevel: z.enum(['free', 'low', 'medium', 'high']),
  caveat: z.string().optional(),
});

const WhatIfChoiceSchema = z.object({
  label: z.string(),
  pros: z.array(z.string()),
  cons: z.array(z.string()),
  estimatedExposure: z.string(),
});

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
