export {
  MEDICAL_DISCLAIMER,
  EMERGENCY_SEEK_CARE_NOTE,
  BREATHING_RATE_M3_PER_MIN,
  INDOOR_IO_RATIOS,
  CARPOOL_OCCUPANCY,
  TRANSPORT_FACTORS_PER_KM,
  CEPEDA_INHALED_DOSE_RATIOS,
  DEFAULT_ONE_WAY_COMMUTE_KM,
  WHO_GUIDELINES_UG_M3,
} from './constants.js';
export type { NumericRange } from './constants.js';
export {
  categorizeUsAqi,
  categorizeCpcbAqi,
  computeCpcbSubIndex,
  computeCpcbAqi,
  assessPollutantAgainstWho,
} from './aqi.js';
export type {
  UsAqiLevel,
  CpcbAqiLevel,
  AqiScaleName,
  AqiCategoryInfo,
  PollutantKey,
  CpcbAqiResult,
  PollutantAssessment,
} from './aqi.js';
export {
  calculateIndoorExposureReduction,
  calculateTimingExposureAvoided,
  calculateCommuteImpact,
} from './impact.js';
export type {
  IndoorIntervention,
  TransportMode,
  ExposureEstimate,
  CommuteImpactEstimate,
} from './impact.js';
export { compareWhatIfPreset } from './what-if.js';
export type { WhatIfResult } from './what-if.js';
export { buildIndoorHacks } from './indoor.js';
export { buildCommuteAlternatives } from './commute.js';
export { buildMemberAlerts, hasVulnerableMember } from './member-alerts.js';
export { buildHourlyRoutine, generateRuleEngineOutput } from './routine.js';
