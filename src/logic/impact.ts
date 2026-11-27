import type { Profile } from '../schemas/index.js';
import { BREATHING_RATE_M3_PER_MIN, INDOOR_IO_RATIOS } from './constants.js';

export { calculateCommuteImpact } from './commute-impact.js';
export type { CommuteImpactEstimate } from './commute-impact.js';

/** Indoor intervention options supported by the exposure model. */
export type IndoorIntervention =
  'closed_windows' | 'hepa_purifier' | 'diy_corsi_rosenthal' | 'n95_mask';

/** Transport modes supported by commute impact calculations (splits bus & metro). */
export type TransportMode = Profile['commuteMode'] | 'bus' | 'metro';

/** Result of an indoor or timing PM2.5 exposure calculation. */
export interface ExposureEstimate {
  avoidedUg: number;
  lowUg: number;
  highUg: number;
  reductionPercent: number;
  reductionPercentLow: number;
  reductionPercentHigh: number;
  summary: string;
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
 * relative to an open-window or unmasked baseline, using explicit low/central/high bounds.
 *
 * @param outdoorPm25 - Outdoor PM2.5 concentration (µg/m³).
 * @param hours - Duration of exposure/intervention in hours.
 * @param intervention - Intervention type.
 * @param isChild - Use child breathing rate when true.
 * @returns Estimated PM2.5 avoided range with documented formula and bounds.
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

  const base =
    intervention === 'n95_mask'
      ? { low: 1.0, central: 1.0, high: 1.0 }
      : INDOOR_IO_RATIOS.openWindows;

  const chosen = {
    closed_windows: INDOOR_IO_RATIOS.closedWindowsSealed,
    hepa_purifier: INDOOR_IO_RATIOS.hepaPurifier,
    diy_corsi_rosenthal: INDOOR_IO_RATIOS.diyCorsiRosenthal,
    n95_mask: INDOOR_IO_RATIOS.n95MaskOutdoor,
  }[intervention];

  const avoidedCentral = Math.max(
    0,
    (base.central - chosen.central) * pm25 * safeHours * 60 * br.central,
  );
  const avoidedLow = Math.max(
    0,
    (base.low - chosen.high) * pm25 * safeHours * 60 * br.low,
  );
  const avoidedHigh = Math.max(
    0,
    (base.high - chosen.low) * pm25 * safeHours * 60 * br.high,
  );

  const pctMid = Math.round(
    ((base.central - chosen.central) / base.central) * 100,
  );
  const pctLow = Math.max(
    0,
    Math.round(((base.low - chosen.high) / base.low) * 100),
  );
  const pctHigh = Math.min(
    99,
    Math.round(((base.high - chosen.low) / base.high) * 100),
  );

  return {
    avoidedUg: Math.round(avoidedCentral),
    lowUg: Math.round(avoidedLow),
    highUg: Math.round(avoidedHigh),
    reductionPercent: pctMid,
    reductionPercentLow: pctLow,
    reductionPercentHigh: pctHigh,
    summary: `About ${Math.round(avoidedLow)}–${Math.round(avoidedHigh)} µg PM2.5 exposure avoided (central ~${Math.round(avoidedCentral)} µg, roughly ${pctLow}–${pctHigh}% reduction over ${safeHours}h).`,
    formula: `avoided = (${base.central} - ${chosen.central}) × ${pm25.toFixed(1)} µg/m³ × ${safeHours}h × 60 × ${br.central} m³/min`,
    assumptions: `${isChild ? 'Child' : 'Adult'} light breathing (${br.low}–${br.high} m³/min), baseline ratio ${base.low}–${base.high}, intervention ratio ${chosen.low}–${chosen.high}.`,
    source:
      'US EPA Residential Air Cleaners (2018) & Exposure Factors Handbook (2011)',
    uncertaintyRange: `${Math.round(avoidedLow)}–${Math.round(avoidedHigh)} µg (${pctLow}–${pctHigh}% reduction range)`,
  };
}

/**
 * Estimate PM2.5 inhalation avoided by shifting outdoor activity from a peak-smog
 * hour to a cleaner hour, using low/central/high breathing rate bounds.
 *
 * @param peakPm25 - Peak-hour PM2.5 (µg/m³).
 * @param cleanerPm25 - Cleaner-hour PM2.5 (µg/m³).
 * @param outdoorHours - Hours spent outdoors.
 * @param mode - `'rest'`, `'exercise'`, or `'child'`.
 * @returns Estimated PM2.5 avoided range.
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

  const avoidedCentral = delta * safeHours * 60 * br.central;
  const avoidedLow = delta * safeHours * 60 * br.low;
  const avoidedHigh = delta * safeHours * 60 * br.high;
  const pct = safePeak > 0 ? Math.round((delta / safePeak) * 100) : 0;

  return {
    avoidedUg: Math.round(avoidedCentral),
    lowUg: Math.round(avoidedLow),
    highUg: Math.round(avoidedHigh),
    reductionPercent: pct,
    reductionPercentLow: pct,
    reductionPercentHigh: pct,
    summary: `About ${Math.round(avoidedLow)}–${Math.round(avoidedHigh)} µg PM2.5 exposure avoided (central ~${Math.round(avoidedCentral)} µg, roughly ${pct}% lower) by shifting ${safeHours}h outdoors.`,
    formula: `avoided = max(0, ${safePeak.toFixed(1)} - ${safeClean.toFixed(1)}) × ${safeHours}h × 60 × ${br.central} m³/min`,
    assumptions: `Breathing rate ${br.low}–${br.high} m³/min (${mode}); assumes ambient grid reading reflects street-level exposure.`,
    source:
      'WHO Air Quality Guidelines (2021) & US EPA Exposure Factors Handbook',
    uncertaintyRange: `${Math.round(avoidedLow)}–${Math.round(avoidedHigh)} µg (breathing rate variation ${br.low}–${br.high} m³/min)`,
  };
}
