import { z } from 'zod';
import { ProfileSchema } from './profile.js';
import { AirQualityDataSchema } from './air-quality.js';

/** AQI category levels used by the rule engine. */
export const AQI_LEVELS = [
  'good',
  'moderate',
  'unhealthy_sensitive',
  'unhealthy',
  'very_unhealthy',
  'hazardous',
] as const;

/** Severity tiers for member-specific alerts. */
export const ALERT_SEVERITIES = ['info', 'warning', 'danger'] as const;

/**
 * Schema for an hourly slot in the deterministic routine plan.
 */
export const HourlySlotSchema = z.object({
  hour: z.number().min(0).max(23),
  recommendation: z.string(),
  reason: z.string(),
  safeForOutdoor: z.boolean(),
  ventilationOk: z.boolean(),
});

/** Inferred type for a single hourly slot. */
export type HourlySlot = z.infer<typeof HourlySlotSchema>;

/**
 * Schema for an indoor air quality hack from the rule engine.
 */
export const IndoorHackSchema = z.object({
  action: z.string(),
  impact: z.string(),
  source: z.string(),
  budgetLevel: z.enum(['free', 'low', 'medium', 'high']),
});

/** Inferred type for an indoor hack recommendation. */
export type IndoorHack = z.infer<typeof IndoorHackSchema>;

/**
 * Schema for a commute alternative with impact estimates.
 * Every number comes from a documented formula.
 */
export const CommuteAlternativeSchema = z.object({
  mode: z.string(),
  emissionsSaved: z.string(),
  exposureChange: z.string(),
  formula: z.string(),
  assumptions: z.string(),
  costTradeoff: z.string(),
});

/** Inferred type for a commute alternative. */
export type CommuteAlternative = z.infer<typeof CommuteAlternativeSchema>;

/**
 * Schema for a member-specific alert.
 */
export const MemberAlertSchema = z.object({
  memberName: z.string(),
  alert: z.string(),
  severity: z.enum(ALERT_SEVERITIES),
});

/** Inferred type for a member alert. */
export type MemberAlert = z.infer<typeof MemberAlertSchema>;

/**
 * Schema for the full rule engine output.
 * This is the deterministic core that works without AI.
 */
export const RuleEngineOutputSchema = z.object({
  category: z.enum(AQI_LEVELS),
  hourlyPlan: z.array(HourlySlotSchema),
  indoorHacks: z.array(IndoorHackSchema),
  commuteAlternatives: z.array(CommuteAlternativeSchema),
  memberAlerts: z.array(MemberAlertSchema),
  emergencyNote: z.string().optional(),
});

/** Inferred type for the full rule engine output. */
export type RuleEngineOutput = z.infer<typeof RuleEngineOutputSchema>;

/** Request body sent to the serverless AI function. */
export const AiRequestSchema = z.object({
  profile: ProfileSchema,
  airQuality: AirQualityDataSchema,
  ruleEngineOutput: RuleEngineOutputSchema,
  requestType: z.enum(['full_plan', 'what_if']),
  whatIfChoices: z
    .object({
      choiceA: z.string().max(200),
      choiceB: z.string().max(200),
    })
    .optional(),
});

/** Inferred type for the AI request. */
export type AiRequest = z.infer<typeof AiRequestSchema>;
