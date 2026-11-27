import type { Profile } from '../schemas/index.js';
import {
  BREATHING_RATE_M3_PER_MIN,
  CEPEDA_INHALED_DOSE_RATIOS,
  DEFAULT_ONE_WAY_COMMUTE_KM,
  INDOOR_IO_RATIOS,
  TRANSPORT_FACTORS_PER_KM,
  type NumericRange,
} from './constants.js';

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

/** Result of comparing two commute modes using low/central/high ranges. */
export interface CommuteImpactEstimate {
  baselineMode: TransportMode;
  alternativeMode: TransportMode;
  roundTripKm: number;
  co2SavedKg: NumericRange;
  pmEmittedSavedGrams: NumericRange;
  inhaledDoseRatioChangePercent: number | null;
  inhaledDoseNote: string;
  costDeltaInr: NumericRange;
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

function roundRange(r: NumericRange, decimals = 2): NumericRange {
  const factor = 10 ** decimals;
  return {
    low: Math.round(r.low * factor) / factor,
    central: Math.round(r.central * factor) / factor,
    high: Math.round(r.high * factor) / factor,
  };
}

/**
 * Estimate PM2.5 inhalation exposure avoided (µg) by an indoor or mask intervention
 * relative to an open-window or unmasked baseline, using explicit low/central/high bounds.
 *
 * Formula:
 *   avoidedUg = max(0, (R_base - R_int) × C_outdoor × hours × 60 × BR)
 * Source: US EPA "Residential Air Cleaners" (2018); US EPA Exposure Factors Handbook (2011).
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
  // Conservative low: lower baseline infiltration, higher intervention penetration, lower BR
  const avoidedLow = Math.max(
    0,
    (base.low - chosen.high) * pm25 * safeHours * 60 * br.low,
  );
  // Optimistic high: higher baseline infiltration, lower intervention penetration, higher BR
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
 * Formula:
 *   avoidedUg = max(0, C_peak - C_clean) × hours × 60 × BR
 * Source: WHO Air Quality Guidelines (2021) & EPA Exposure Factors Handbook (2011).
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

function buildDoseComparison(
  baselineMode: TransportMode,
  alternativeMode: TransportMode,
): { changePct: number | null; label: string; note: string } {
  const baseDose = CEPEDA_INHALED_DOSE_RATIOS[baselineMode];
  const altDose = CEPEDA_INHALED_DOSE_RATIOS[alternativeMode];

  if (baseDose.ratio === null || altDose.ratio === null) {
    return {
      changePct: null,
      label:
        'Inhaled dose comparison not computed from Cepeda et al. (2017) because indoor/WFH is outside commute mode data; staying indoors lowers ambient infiltration.',
      note: `${baseDose.note}; ${altDose.note}`,
    };
  }

  const changePct = Math.round(
    ((altDose.ratio - baseDose.ratio) / baseDose.ratio) * 100,
  );
  const qualifier =
    baseDose.sourced && altDose.sourced
      ? 'based on Cepeda et al. (2017) median inhaled dose ratios'
      : 'illustrative assumption derived from Cepeda et al. (2017) commute ratios';

  if (changePct <= 0) {
    return {
      changePct,
      label: `About ${Math.abs(changePct)}% lower personal PM2.5 inhaled dose (${qualifier}; accounts for cabin shielding & lower breathing rate).`,
      note: `${altDose.note}`,
    };
  }

  return {
    changePct,
    label: `About ${changePct}% higher personal PM2.5 inhaled dose during trip (${qualifier}) because open-air/active breathing increases inhalation volume even though ambient lane concentration can be lower. Recommended for active health gains when US EPA AQI ≤ 100.`,
    note: `${altDose.note}`,
  };
}

/**
 * Compare CO2 emissions, rough fleet-average PM2.5 emissions, personal inhaled dose,
 * and direct INR cost between a baseline commute mode and an alternative mode.
 *
 * Uses low / central / high ranges throughout. Carpool = car / occupancy (2–3 riders).
 * Bus and Metro are modelled separately using India GHG Program defaults where available.
 *
 * @param baselineMode - User's current transport mode.
 * @param alternativeMode - Proposed lower-emission mode.
 * @param oneWayDistanceKm - One-way trip distance in km (default 10 km).
 * @returns Documented commute impact comparison with ranges.
 */
export function calculateCommuteImpact(
  baselineMode: TransportMode,
  alternativeMode: TransportMode,
  oneWayDistanceKm: number = DEFAULT_ONE_WAY_COMMUTE_KM,
): CommuteImpactEstimate {
  const safeOneWay = Math.min(200, clampNonNegative(oneWayDistanceKm));
  const roundTripKm = Number((safeOneWay * 2).toFixed(1));

  const baseEf = TRANSPORT_FACTORS_PER_KM[baselineMode];
  const altEf = TRANSPORT_FACTORS_PER_KM[alternativeMode];

  const co2SavedKg = roundRange(
    {
      low: (baseEf.co2Kg.low - altEf.co2Kg.high) * roundTripKm,
      central: (baseEf.co2Kg.central - altEf.co2Kg.central) * roundTripKm,
      high: (baseEf.co2Kg.high - altEf.co2Kg.low) * roundTripKm,
    },
    2,
  );

  const pmEmittedSavedGrams = roundRange(
    {
      low: (baseEf.pm25Grams.low - altEf.pm25Grams.high) * roundTripKm,
      central:
        (baseEf.pm25Grams.central - altEf.pm25Grams.central) * roundTripKm,
      high: (baseEf.pm25Grams.high - altEf.pm25Grams.low) * roundTripKm,
    },
    3,
  );

  const costDeltaInr = roundRange(
    {
      low: (altEf.costInr.low - baseEf.costInr.high) * roundTripKm,
      central: (altEf.costInr.central - baseEf.costInr.central) * roundTripKm,
      high: (altEf.costInr.high - baseEf.costInr.low) * roundTripKm,
    },
    0,
  );

  const dose = buildDoseComparison(baselineMode, alternativeMode);

  const co2Low = Math.min(co2SavedKg.low, co2SavedKg.high);
  const co2High = Math.max(co2SavedKg.low, co2SavedKg.high);
  const pmLow = Math.min(pmEmittedSavedGrams.low, pmEmittedSavedGrams.high);
  const pmHigh = Math.max(pmEmittedSavedGrams.low, pmEmittedSavedGrams.high);

  const emissionsSavedLabel =
    co2SavedKg.central >= 0
      ? `About ${co2Low}–${co2High} kg CO₂ (central ~${co2SavedKg.central} kg) and ~${pmLow}–${pmHigh} g PM2.5 saved per ${roundTripKm} km round trip (rough fleet avg).`
      : `About ${Math.abs(co2SavedKg.central)} kg more CO₂ per ${roundTripKm} km round trip.`;

  const costMin = Math.min(costDeltaInr.low, costDeltaInr.high);
  const costMax = Math.max(costDeltaInr.low, costDeltaInr.high);
  const costTradeoffLabel =
    costDeltaInr.central <= 0
      ? `About ₹${Math.abs(costMax)}–₹${Math.abs(costMin)} saved per round trip (central ~₹${Math.abs(costDeltaInr.central)}; varies by city and fuel price).`
      : `About +₹${costMin}–₹${costMax} per round trip (varies by city and fuel price).`;

  return {
    baselineMode,
    alternativeMode,
    roundTripKm,
    co2SavedKg,
    pmEmittedSavedGrams,
    inhaledDoseRatioChangePercent: dose.changePct,
    inhaledDoseNote: dose.note,
    costDeltaInr,
    emissionsSavedLabel,
    exposureChangeLabel: dose.label,
    costTradeoffLabel,
    formula: `CO2 saved = (${baseEf.co2Kg.central} - ${altEf.co2Kg.central}) × ${roundTripKm} km; PM2.5 saved = (${baseEf.pm25Grams.central} - ${altEf.pm25Grams.central}) × ${roundTripKm} km`,
    assumptions: `Assumes ${roundTripKm} km round trip. ${baseEf.co2Source}; ${altEf.co2Source}. ${altEf.pmSource}.`,
    source:
      'India GHG Program (WRI India), EMEP/EEA Guidebook (UK/EU fleet avg, India values differ), Cepeda et al. Lancet Public Health (2017)',
    uncertaintyRange: `CO₂ ${co2Low}–${co2High} kg; PM2.5 ${pmLow}–${pmHigh} g; cost varies by city and fuel price`,
  };
}
