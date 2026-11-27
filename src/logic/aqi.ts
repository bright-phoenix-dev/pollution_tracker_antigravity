import type { AQI_LEVELS } from '../schemas/index.js';
import {
  CPCB_BREAKPOINTS,
  CPCB_CATEGORIES,
  POLLUTANT_LABELS,
  US_EPA_CATEGORIES,
} from './aqi-tables.js';
import { WHO_GUIDELINES_UG_M3 } from './constants.js';

/** US EPA AQI level identifier. */
export type UsAqiLevel = (typeof AQI_LEVELS)[number];

/** Indian CPCB NAQI level identifier. */
export type CpcbAqiLevel =
  | 'good'
  | 'satisfactory'
  | 'moderately_polluted'
  | 'poor'
  | 'very_poor'
  | 'severe';

/** Supported AQI scale names — always labelled in the UI. */
export type AqiScaleName =
  | 'US EPA AQI'
  | 'Indian CPCB NAQI (approximate, based on PM2.5, PM10, NO2, O3 only)';

/** Accessible category metadata (never relies on colour alone). */
export interface AqiCategoryInfo<TLevel extends string = string> {
  scale: AqiScaleName;
  level: TLevel;
  range: [number, number];
  label: string;
  color: string;
  icon:
    | 'check-circle'
    | 'minus-circle'
    | 'alert-triangle'
    | 'alert-octagon'
    | 'shield-alert'
    | 'skull';
  pattern:
    | 'solid'
    | 'dots'
    | 'stripes-diagonal'
    | 'stripes-horizontal'
    | 'crosshatch'
    | 'checker';
  generalGuidance: string;
  vulnerableGuidance: string;
  exceedsScale: boolean;
}

/** Supported pollutant keys from Open-Meteo. */
export type PollutantKey = 'pm2_5' | 'pm10' | 'nitrogen_dioxide' | 'ozone';

/**
 * Result of computing Indian CPCB NAQI from raw pollutant concentrations.
 *
 * **Hourly vs 24-hour caveat**: Official CPCB NAQI requires 24-hour rolling averages
 * for PM2.5, PM10, and NO2 (and 8-hour for O3), plus at least 3 pollutants including
 * PM2.5 or PM10 (across 8 total regulated pollutants). This calculation applies CPCB
 * breakpoints to Open-Meteo's current/hourly concentrations for PM2.5, PM10, NO2, and O3
 * only, so it is always labelled `"Indian CPCB NAQI (approximate, based on PM2.5, PM10, NO2, O3 only)"`.
 */
export interface CpcbAqiResult {
  scale: 'Indian CPCB NAQI (approximate, based on PM2.5, PM10, NO2, O3 only)';
  value: number;
  rawUncapped: number;
  dominantPollutant: PollutantKey;
  subIndices: Record<PollutantKey, number>;
  category: AqiCategoryInfo<CpcbAqiLevel>;
  caveat: string;
}

/** Result of assessing an individual pollutant against WHO 2021 guidelines. */
export interface PollutantAssessment {
  pollutant: PollutantKey;
  label: string;
  valueUgM3: number;
  whoGuidelineUgM3: number;
  ratioToWho: number;
  status: 'within_who' | 'elevated' | 'high' | 'very_high';
}

function normaliseAqiInput(raw: number): {
  clamped: number;
  exceedsScale: boolean;
} {
  if (!Number.isFinite(raw) || raw < 0) {
    return { clamped: 0, exceedsScale: false };
  }
  const rounded = Math.round(raw);
  if (rounded > 500) {
    return { clamped: 500, exceedsScale: true };
  }
  return { clamped: rounded, exceedsScale: false };
}

/**
 * Categorise a US EPA AQI reading (0–500 scale).
 * Negative or non-finite values clamp to 0 (Good); values > 500 map to
 * Hazardous with `exceedsScale: true`.
 *
 * @param aqi - US EPA AQI numeric value.
 * @returns Full accessible category metadata labelled as `US EPA AQI`.
 */
export function categorizeUsAqi(aqi: number): AqiCategoryInfo<UsAqiLevel> {
  const { clamped, exceedsScale } = normaliseAqiInput(aqi);
  const match =
    US_EPA_CATEGORIES.find(
      (c) => clamped >= c.range[0] && clamped <= c.range[1],
    ) ?? US_EPA_CATEGORIES[US_EPA_CATEGORIES.length - 1];

  if (!match) {
    throw new Error('US EPA AQI category table is empty');
  }

  return { ...match, exceedsScale };
}

/**
 * Categorise an Indian CPCB National AQI reading (0–500 scale).
 * Negative or non-finite values clamp to 0 (Good); values > 500 map to
 * Severe with `exceedsScale: true`.
 *
 * @param aqi - Indian CPCB NAQI numeric value.
 * @returns Full accessible category metadata labelled as
 * `Indian CPCB NAQI (approximate, based on PM2.5, PM10, NO2, O3 only)`.
 */
export function categorizeCpcbAqi(aqi: number): AqiCategoryInfo<CpcbAqiLevel> {
  const { clamped, exceedsScale } = normaliseAqiInput(aqi);
  const match =
    CPCB_CATEGORIES.find(
      (c) => clamped >= c.range[0] && clamped <= c.range[1],
    ) ?? CPCB_CATEGORIES[CPCB_CATEGORIES.length - 1];

  if (!match) {
    throw new Error('CPCB NAQI category table is empty');
  }

  return { ...match, exceedsScale };
}

/**
 * Compute a single pollutant's Indian CPCB NAQI sub-index via linear interpolation.
 * Source: CPCB National Air Quality Index (2014).
 *
 * @param pollutant - Pollutant key (`pm2_5`, `pm10`, `nitrogen_dioxide`, `ozone`).
 * @param concentrationUgM3 - Concentration in µg/m³.
 * @returns Integer sub-index capped at 500 (0 for non-positive/non-finite inputs).
 */
export function computeCpcbSubIndex(
  pollutant: PollutantKey,
  concentrationUgM3: number,
): number {
  if (!Number.isFinite(concentrationUgM3) || concentrationUgM3 <= 0) {
    return 0;
  }

  const rows = CPCB_BREAKPOINTS[pollutant];
  const first = rows[0];
  if (first && concentrationUgM3 <= first.bpHi) {
    const val =
      first.iLo +
      ((first.iHi - first.iLo) / (first.bpHi - first.bpLo)) *
        (concentrationUgM3 - first.bpLo);
    return Math.round(val);
  }

  for (let idx = 1; idx < rows.length; idx++) {
    const row = rows[idx];
    if (!row) continue;
    if (concentrationUgM3 <= row.bpHi) {
      const val =
        row.iLo +
        ((row.iHi - row.iLo) / (row.bpHi - row.bpLo)) *
          (concentrationUgM3 - row.bpLo);
      return Math.min(500, Math.max(row.iLo, Math.round(val)));
    }
  }

  return 500;
}

/**
 * Compute an approximate Indian CPCB NAQI from raw pollutant concentrations.
 * Uses the maximum sub-index across PM2.5, PM10, NO2, and O3.
 *
 * **Hourly vs 24-hour caveat**: Official CPCB NAQI requires 24-hour averages for
 * PM2.5/PM10/NO2 and 8-hour averages for O3. Because Open-Meteo returns hourly
 * snapshots, this function reports an approximate hourly equivalent and omits
 * SO2, CO, NH3, and Pb.
 *
 * @param concentrations - Current or hourly concentrations in µg/m³.
 * @returns Computed approximate CPCB AQI value, dominant pollutant, sub-indices, and category.
 */
export function computeCpcbAqi(concentrations: {
  pm2_5?: number;
  pm10?: number;
  nitrogen_dioxide?: number;
  ozone?: number;
}): CpcbAqiResult {
  const subIndices: Record<PollutantKey, number> = {
    pm2_5: computeCpcbSubIndex('pm2_5', concentrations.pm2_5 ?? 0),
    pm10: computeCpcbSubIndex('pm10', concentrations.pm10 ?? 0),
    nitrogen_dioxide: computeCpcbSubIndex(
      'nitrogen_dioxide',
      concentrations.nitrogen_dioxide ?? 0,
    ),
    ozone: computeCpcbSubIndex('ozone', concentrations.ozone ?? 0),
  };

  let dominantPollutant: PollutantKey = 'pm2_5';
  let maxVal = -1;
  (Object.keys(subIndices) as PollutantKey[]).forEach((key) => {
    const val = subIndices[key];
    if (val > maxVal) {
      maxVal = val;
      dominantPollutant = key;
    }
  });

  const value = Math.max(0, Math.min(500, maxVal));

  return {
    scale: 'Indian CPCB NAQI (approximate, based on PM2.5, PM10, NO2, O3 only)',
    value,
    rawUncapped: Math.max(0, maxVal),
    dominantPollutant,
    subIndices,
    category: categorizeCpcbAqi(value),
    caveat:
      'Approximate hourly estimate based on PM2.5, PM10, NO2, and O3 only; official CPCB NAQI uses 24-hour averages (8-hour for O3).',
  };
}

/**
 * Assess an individual pollutant concentration against WHO 2021 guidelines.
 *
 * @param pollutant - Pollutant key.
 * @param valueUgM3 - Concentration in µg/m³.
 * @returns Ratio to WHO guideline and qualitative status.
 */
export function assessPollutantAgainstWho(
  pollutant: PollutantKey,
  valueUgM3: number,
): PollutantAssessment {
  const safeVal = Number.isFinite(valueUgM3) && valueUgM3 > 0 ? valueUgM3 : 0;
  const guideline = WHO_GUIDELINES_UG_M3[pollutant];
  const ratio = Number((safeVal / guideline).toFixed(2));

  let status: PollutantAssessment['status'] = 'within_who';
  if (ratio > 5) {
    status = 'very_high';
  } else if (ratio > 2) {
    status = 'high';
  } else if (ratio > 1) {
    status = 'elevated';
  }

  return {
    pollutant,
    label: POLLUTANT_LABELS[pollutant],
    valueUgM3: Number(safeVal.toFixed(1)),
    whoGuidelineUgM3: guideline,
    ratioToWho: ratio,
    status,
  };
}
