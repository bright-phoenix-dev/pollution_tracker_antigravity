import type { Profile } from '../schemas/index.js';
import {
  BREATHING_RATE_M3_PER_MIN,
  COMMUTE_EXPOSURE_MULTIPLIERS,
  DEFAULT_ONE_WAY_COMMUTE_KM,
  EMISSION_FACTORS_PER_KM,
  INDOOR_IO_RATIOS,
} from './constants.js';

/** Indoor intervention options supported by the exposure model. */
export type IndoorIntervention =
  'closed_windows' | 'hepa_purifier' | 'diy_corsi_rosenthal' | 'n95_mask';

/** Result of an indoor or timing PM2.5 exposure calculation. */
export interface ExposureEstimate {
  avoidedUg: number;
  lowUg: number;
  highUg: number;
  reductionPercent: number;
  summary: string;
  formula: string;
  assumptions: string;
  source: string;
  uncertaintyRange: string;
}

/** Result of comparing two commute modes. */
export interface CommuteImpactEstimate {
  baselineMode: Profile['commuteMode'];
  alternativeMode: Profile['commuteMode'];
  roundTripKm: number;
  co2SavedKg: number;
  pmEmittedSavedGrams: number;
  personalPm25DeltaPercent: number;
  costDeltaUsd: number;
  emissionsSavedLabel: string;
  exposureChangeLabel: string;
  costTradeoffLabel: string;
  formula: string;
  assumptions: string;
  source: string;
  uncertaintyRange: string;
}

function clampNonNegative(val: number): number {
  return Number.isFinite(val) && val > 0 ? val : 0;
}

/**
 * Estimate PM2.5 inhalation exposure avoided (µg) by an indoor or mask intervention
 * relative to an open-window or unmasked baseline.
 *
 * Formula:
 *   avoidedUg = max(0, (R_base - R_int) × C_outdoor × hours × 60 × BR)
 * Source: US EPA "Residential Air Cleaners" (2018); US EPA Exposure Factors Handbook (2011).
 *
 * @param outdoorPm25 - Outdoor PM2.5 concentration (µg/m³).
 * @param hours - Duration of exposure/intervention in hours.
 * @param intervention - Intervention type.
 * @param isChild - Use child breathing rate when true.
 * @returns Estimated PM2.5 avoided with uncertainty bounds and documented formula.
 */
export function calculateIndoorExposureReduction(
  outdoorPm25: number,
  hours: number,
  intervention: IndoorIntervention,
  isChild = false,
): ExposureEstimate {
  const pm25 = clampNonNegative(outdoorPm25);
  const safeHours = Math.min(24, clampNonNegative(hours));
  const br = isChild
    ? BREATHING_RATE_M3_PER_MIN.childLight
    : BREATHING_RATE_M3_PER_MIN.adultRestLight;

  const baselineRatio =
    intervention === 'n95_mask' ? 1.0 : INDOOR_IO_RATIOS.openWindows.ratio;
  const ratioMap: Record<
    IndoorIntervention,
    { ratio: number; low: number; high: number }
  > = {
    closed_windows: INDOOR_IO_RATIOS.closedWindowsSealed,
    hepa_purifier: INDOOR_IO_RATIOS.hepaPurifier,
    diy_corsi_rosenthal: INDOOR_IO_RATIOS.diyCorsiRosenthal,
    n95_mask: INDOOR_IO_RATIOS.n95MaskOutdoor,
  };
  const chosen = ratioMap[intervention];

  const volumeM3 = safeHours * 60 * br;
  const avoidedMid = Math.max(
    0,
    (baselineRatio - chosen.ratio) * pm25 * volumeM3,
  );
  const avoidedLow = Math.max(
    0,
    (baselineRatio - chosen.high) * pm25 * volumeM3,
  );
  const avoidedHigh = Math.max(
    0,
    (baselineRatio - chosen.low) * pm25 * volumeM3,
  );
  const reductionPct = Math.round(
    ((baselineRatio - chosen.ratio) / baselineRatio) * 100,
  );

  return {
    avoidedUg: Math.round(avoidedMid),
    lowUg: Math.round(avoidedLow),
    highUg: Math.round(avoidedHigh),
    reductionPercent: reductionPct,
    summary: `Estimate: ~${Math.round(avoidedMid)} µg PM2.5 inhaled exposure avoided (~${reductionPct}% reduction over ${safeHours}h), based on EPA I/O ratios.`,
    formula: `avoided = (${baselineRatio} - ${chosen.ratio}) × ${pm25.toFixed(1)} µg/m³ × ${safeHours}h × 60 × ${br} m³/min`,
    assumptions: `Assumes ${isChild ? 'child' : 'adult'} light breathing (${br} m³/min), baseline ratio ${baselineRatio}, intervention ratio ${chosen.ratio}.`,
    source:
      'US EPA Residential Air Cleaners (2018) & Exposure Factors Handbook (2011)',
    uncertaintyRange: `${Math.round(avoidedLow)}–${Math.round(avoidedHigh)} µg (±30% from room leakage / fit)`,
  };
}

/**
 * Estimate PM2.5 inhalation avoided by shifting outdoor activity from a peak-smog
 * hour to a cleaner hour.
 *
 * Formula:
 *   avoidedUg = max(0, C_peak - C_clean) × hours × 60 × BR
 * Source: WHO Air Quality Guidelines (2021) & EPA Exposure Factors Handbook (2011).
 *
 * @param peakPm25 - Peak-hour PM2.5 (µg/m³).
 * @param cleanerPm25 - Cleaner-hour PM2.5 (µg/m³).
 * @param outdoorHours - Hours spent outdoors.
 * @param mode - `'rest'`, `'exercise'`, or `'child'`.
 * @returns Estimated PM2.5 avoided with uncertainty range.
 */
export function calculateTimingExposureAvoided(
  peakPm25: number,
  cleanerPm25: number,
  outdoorHours: number,
  mode: 'rest' | 'exercise' | 'child' = 'rest',
): ExposureEstimate {
  const safePeak = clampNonNegative(peakPm25);
  const safeClean = clampNonNegative(cleanerPm25);
  const safeHours = Math.min(24, clampNonNegative(outdoorHours));
  const delta = Math.max(0, safePeak - safeClean);

  const br =
    mode === 'exercise'
      ? BREATHING_RATE_M3_PER_MIN.adultModerateExercise
      : mode === 'child'
        ? BREATHING_RATE_M3_PER_MIN.childLight
        : BREATHING_RATE_M3_PER_MIN.adultRestLight;

  const avoidedMid = delta * safeHours * 60 * br;
  const avoidedLow = avoidedMid * 0.75;
  const avoidedHigh = avoidedMid * 1.25;
  const pct = safePeak > 0 ? Math.round((delta / safePeak) * 100) : 0;

  return {
    avoidedUg: Math.round(avoidedMid),
    lowUg: Math.round(avoidedLow),
    highUg: Math.round(avoidedHigh),
    reductionPercent: pct,
    summary: `Estimate: ~${Math.round(avoidedMid)} µg PM2.5 exposure avoided (~${pct}% lower) by shifting ${safeHours}h outdoors to cleaner air.`,
    formula: `avoided = max(0, ${safePeak.toFixed(1)} - ${safeClean.toFixed(1)}) × ${safeHours}h × 60 × ${br} m³/min`,
    assumptions: `Breathing rate ${br} m³/min (${mode}); assumes ambient concentration reflects street-level exposure.`,
    source:
      'WHO Air Quality Guidelines (2021) & US EPA Exposure Factors Handbook',
    uncertaintyRange: `${Math.round(avoidedLow)}–${Math.round(avoidedHigh)} µg (±25%)`,
  };
}

/**
 * Compare CO2 emissions, PM2.5 emissions, personal exposure, and direct cost
 * between a baseline commute mode and an alternative mode.
 *
 * Sources:
 * - EEA TERM indicators & UK DEFRA conversion factors (CO2)
 * - EMEP/EEA Guidebook (PM2.5)
 * - Cepeda et al., Lancet Public Health 2017 (commuter exposure multipliers)
 *
 * @param baselineMode - User's current commute mode.
 * @param alternativeMode - Proposed lower-emission mode.
 * @param oneWayDistanceKm - One-way trip distance in km (default 10 km).
 * @returns Documented commute impact comparison.
 */
export function calculateCommuteImpact(
  baselineMode: Profile['commuteMode'],
  alternativeMode: Profile['commuteMode'],
  oneWayDistanceKm: number = DEFAULT_ONE_WAY_COMMUTE_KM,
): CommuteImpactEstimate {
  const safeOneWay = Math.min(200, clampNonNegative(oneWayDistanceKm));
  const roundTripKm = Number((safeOneWay * 2).toFixed(1));

  const baseEf = EMISSION_FACTORS_PER_KM[baselineMode];
  const altEf = EMISSION_FACTORS_PER_KM[alternativeMode];

  const co2SavedKg = Number(
    ((baseEf.co2Kg - altEf.co2Kg) * roundTripKm).toFixed(2),
  );
  const pmEmittedSavedGrams = Number(
    ((baseEf.pm25Grams - altEf.pm25Grams) * roundTripKm).toFixed(3),
  );
  const costDeltaUsd = Number(
    ((altEf.costPerKmUsd - baseEf.costPerKmUsd) * roundTripKm).toFixed(2),
  );

  const baseExp = COMMUTE_EXPOSURE_MULTIPLIERS[baselineMode];
  const altExp = COMMUTE_EXPOSURE_MULTIPLIERS[alternativeMode];
  const personalPm25DeltaPercent = Math.round(
    ((altExp - baseExp) / baseExp) * 100,
  );

  const emissionsSavedLabel =
    co2SavedKg >= 0
      ? `~${co2SavedKg} kg CO₂ and ~${pmEmittedSavedGrams} g tailpipe/wear PM2.5 saved per round trip (${roundTripKm} km)`
      : `~${Math.abs(co2SavedKg)} kg more CO₂ per round trip (${roundTripKm} km)`;

  const exposureChangeLabel =
    personalPm25DeltaPercent <= 0
      ? `~${Math.abs(personalPm25DeltaPercent)}% lower personal PM2.5 inhalation multiplier (estimate)`
      : `~${personalPm25DeltaPercent}% higher personal PM2.5 inhalation multiplier due to open air / breathing rate (estimate)`;

  const costTradeoffLabel =
    costDeltaUsd <= 0
      ? `Estimated ~$${Math.abs(costDeltaUsd).toFixed(2)} saved per round trip (varies by city fuel & fare)`
      : `Estimated +$${costDeltaUsd.toFixed(2)} per round trip`;

  return {
    baselineMode,
    alternativeMode,
    roundTripKm,
    co2SavedKg,
    pmEmittedSavedGrams,
    personalPm25DeltaPercent,
    costDeltaUsd,
    emissionsSavedLabel,
    exposureChangeLabel,
    costTradeoffLabel,
    formula: `CO2 saved = (${baseEf.co2Kg} - ${altEf.co2Kg}) × ${roundTripKm} km; PM2.5 saved = (${baseEf.pm25Grams} - ${altEf.pm25Grams}) × ${roundTripKm} km`,
    assumptions: `Assumes ${roundTripKm} km round trip, mid-size petrol car baseline (0.21 kg CO2/km), transit average (0.065 kg CO2/km).`,
    source:
      'EEA TERM / UK DEFRA (2023), EMEP/EEA Guidebook, Cepeda et al. Lancet Public Health (2017)',
    uncertaintyRange:
      '±30% on emissions (occupancy/fuel); ±35% on personal exposure',
  };
}
