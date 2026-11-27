import {
  CEPEDA_INHALED_DOSE_RATIOS,
  DEFAULT_ONE_WAY_COMMUTE_KM,
  TRANSPORT_FACTORS_PER_KM,
  type NumericRange,
} from './constants.js';
import type { TransportMode } from './impact.js';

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
