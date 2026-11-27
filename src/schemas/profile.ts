import { z } from 'zod';

/** Age groups for household members. */
export const AGE_GROUPS = [
  'infant',
  'child',
  'teen',
  'adult',
  'elderly',
] as const;

/** Medical conditions relevant to air quality sensitivity. */
export const HEALTH_CONDITIONS = [
  'asthma',
  'copd',
  'respiratory',
  'cardiac',
  'pregnancy',
  'allergies',
  'none',
] as const;

/** Commute modes with varying emission profiles. */
export const COMMUTE_MODES = [
  'car',
  'motorcycle',
  'public_transport',
  'bicycle',
  'walk',
  'carpool',
  'work_from_home',
] as const;

/** Home types affecting indoor air infiltration rates. */
export const HOME_TYPES = ['apartment', 'house', 'studio', 'other'] as const;

/** Budget tiers for recommendation filtering. */
export const BUDGET_LEVELS = ['low', 'medium', 'high'] as const;

/**
 * Schema for a household member.
 * Validates name length and condition list.
 */
export const FamilyMemberSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(50),
  ageGroup: z.enum(AGE_GROUPS),
  conditions: z
    .array(z.enum(HEALTH_CONDITIONS))
    .min(1, 'Select at least one condition (or "none")'),
});

/** Inferred type for a household member. */
export type FamilyMember = z.infer<typeof FamilyMemberSchema>;

/**
 * Schema for the full household profile stored in IndexedDB.
 * Location is stored as city name + coarse coordinates only (privacy).
 */
export const ProfileSchema = z.object({
  id: z.string().uuid(),
  city: z.string().min(1).max(100),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  members: z
    .array(FamilyMemberSchema)
    .min(1, 'Add at least one family member')
    .max(20),
  commuteMode: z.enum(COMMUTE_MODES),
  homeType: z.enum(HOME_TYPES),
  hasPurifier: z.boolean(),
  budget: z.enum(BUDGET_LEVELS),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

/** Inferred type for the household profile. */
export type Profile = z.infer<typeof ProfileSchema>;
