import type {
  AqiCategoryInfo,
  CpcbAqiLevel,
  PollutantKey,
  UsAqiLevel,
} from './aqi.js';

/** Single linear interpolation breakpoint row (`[bpLo..bpHi]` -> `[iLo..iHi]`). */
export interface BreakpointRow {
  bpLo: number;
  bpHi: number;
  iLo: number;
  iHi: number;
}

/** US EPA AQI category thresholds, accessible patterns, and health guidance. */
export const US_EPA_CATEGORIES: readonly Omit<
  AqiCategoryInfo<UsAqiLevel>,
  'exceedsScale'
>[] = [
  {
    scale: 'US EPA AQI',
    level: 'good',
    range: [0, 50],
    label: 'Good',
    color: '#22c55e',
    icon: 'check-circle',
    pattern: 'solid',
    generalGuidance: 'Air quality is satisfactory and poses little or no risk.',
    vulnerableGuidance:
      'Normal outdoor activities are safe for children, older adults, and people with asthma.',
  },
  {
    scale: 'US EPA AQI',
    level: 'moderate',
    range: [51, 100],
    label: 'Moderate',
    color: '#eab308',
    icon: 'minus-circle',
    pattern: 'dots',
    generalGuidance:
      'Air quality is acceptable for most people, though slight risk exists for unusually sensitive individuals.',
    vulnerableGuidance:
      'People with severe asthma or respiratory conditions should keep rescue medication handy during long outdoor exertion.',
  },
  {
    scale: 'US EPA AQI',
    level: 'unhealthy_sensitive',
    range: [101, 150],
    label: 'Unhealthy for Sensitive Groups',
    color: '#f97316',
    icon: 'alert-triangle',
    pattern: 'stripes-diagonal',
    generalGuidance:
      'The general public is less likely to be affected, but sensitive groups may experience symptoms.',
    vulnerableGuidance:
      'Children, older adults, pregnant people, and those with asthma or heart/lung disease should reduce prolonged or heavy outdoor exertion.',
  },
  {
    scale: 'US EPA AQI',
    level: 'unhealthy',
    range: [151, 200],
    label: 'Unhealthy',
    color: '#ef4444',
    icon: 'alert-octagon',
    pattern: 'stripes-horizontal',
    generalGuidance:
      'Everyone may begin to experience health effects; keep windows shut and limit outdoor exertion.',
    vulnerableGuidance:
      'Sensitive groups should avoid prolonged outdoor activity, stay indoors with filtered air, and wear a well-fitted N95/FFP2 mask if going out.',
  },
  {
    scale: 'US EPA AQI',
    level: 'very_unhealthy',
    range: [201, 300],
    label: 'Very Unhealthy',
    color: '#8b5cf6',
    icon: 'shield-alert',
    pattern: 'crosshatch',
    generalGuidance:
      'Health alert: the risk of health effects is increased for everyone. Avoid outdoor exercise.',
    vulnerableGuidance:
      'Children, elderly, and anyone with respiratory or cardiac conditions should remain indoors with air filtration and avoid exertion.',
  },
  {
    scale: 'US EPA AQI',
    level: 'hazardous',
    range: [301, 500],
    label: 'Hazardous',
    color: '#881337',
    icon: 'skull',
    pattern: 'checker',
    generalGuidance:
      'Health warning of emergency conditions: everyone is likely to be affected. Stay indoors.',
    vulnerableGuidance:
      'All household members—especially infants, children, elderly, pregnant people, and respiratory patients—must remain indoors in a sealed, filtered room.',
  },
] as const;

const CPCB_SCALE_LABEL =
  'Indian CPCB NAQI (approximate, based on PM2.5, PM10, NO2, O3 only)' as const;

/** Approximate Indian CPCB NAQI categories and health guidance. */
export const CPCB_CATEGORIES: readonly Omit<
  AqiCategoryInfo<CpcbAqiLevel>,
  'exceedsScale'
>[] = [
  {
    scale: CPCB_SCALE_LABEL,
    level: 'good',
    range: [0, 50],
    label: 'Good',
    color: '#22c55e',
    icon: 'check-circle',
    pattern: 'solid',
    generalGuidance: 'Minimal impact on health.',
    vulnerableGuidance: 'Safe for outdoor play and exercise.',
  },
  {
    scale: CPCB_SCALE_LABEL,
    level: 'satisfactory',
    range: [51, 100],
    label: 'Satisfactory',
    color: '#84cc16',
    icon: 'minus-circle',
    pattern: 'dots',
    generalGuidance:
      'May cause minor breathing discomfort to sensitive people.',
    vulnerableGuidance:
      'People with asthma should monitor symptoms during heavy outdoor activity.',
  },
  {
    scale: CPCB_SCALE_LABEL,
    level: 'moderately_polluted',
    range: [101, 200],
    label: 'Moderately Polluted',
    color: '#f97316',
    icon: 'alert-triangle',
    pattern: 'stripes-diagonal',
    generalGuidance:
      'May cause breathing discomfort to people with lung disease, asthma, and heart disease.',
    vulnerableGuidance:
      'Reduce prolonged outdoor exertion for children, elderly, and respiratory patients.',
  },
  {
    scale: CPCB_SCALE_LABEL,
    level: 'poor',
    range: [201, 300],
    label: 'Poor',
    color: '#ef4444',
    icon: 'alert-octagon',
    pattern: 'stripes-horizontal',
    generalGuidance:
      'May cause breathing discomfort to most people on prolonged exposure.',
    vulnerableGuidance:
      'Keep children and vulnerable members indoors; use N95/FFP2 masks outdoors.',
  },
  {
    scale: CPCB_SCALE_LABEL,
    level: 'very_poor',
    range: [301, 400],
    label: 'Very Poor',
    color: '#8b5cf6',
    icon: 'shield-alert',
    pattern: 'crosshatch',
    generalGuidance:
      'May cause respiratory illness on prolonged exposure. Effects are more pronounced in people with lung and heart diseases.',
    vulnerableGuidance:
      'Avoid all outdoor physical activity; seal rooms and run HEPA filtration if available.',
  },
  {
    scale: CPCB_SCALE_LABEL,
    level: 'severe',
    range: [401, 500],
    label: 'Severe',
    color: '#881337',
    icon: 'skull',
    pattern: 'checker',
    generalGuidance:
      'Affects healthy people and seriously impacts those with existing respiratory or cardiac conditions.',
    vulnerableGuidance:
      'Strict indoor stay recommended for all family members; monitor for emergency symptoms.',
  },
] as const;

/**
 * Official Indian CPCB NAQI breakpoint tables (µg/m³).
 * Upper Severe cap (380/510/520/900) maps extreme readings >= those values to 500.
 * Source: CPCB National Air Quality Index (2014).
 */
export const CPCB_BREAKPOINTS: Record<PollutantKey, readonly BreakpointRow[]> =
  {
    pm2_5: [
      { bpLo: 0, bpHi: 30, iLo: 0, iHi: 50 },
      { bpLo: 30, bpHi: 60, iLo: 51, iHi: 100 },
      { bpLo: 60, bpHi: 90, iLo: 101, iHi: 200 },
      { bpLo: 90, bpHi: 120, iLo: 201, iHi: 300 },
      { bpLo: 120, bpHi: 250, iLo: 301, iHi: 400 },
      { bpLo: 250, bpHi: 380, iLo: 401, iHi: 500 },
    ],
    pm10: [
      { bpLo: 0, bpHi: 50, iLo: 0, iHi: 50 },
      { bpLo: 50, bpHi: 100, iLo: 51, iHi: 100 },
      { bpLo: 100, bpHi: 250, iLo: 101, iHi: 200 },
      { bpLo: 250, bpHi: 350, iLo: 201, iHi: 300 },
      { bpLo: 350, bpHi: 430, iLo: 301, iHi: 400 },
      { bpLo: 430, bpHi: 510, iLo: 401, iHi: 500 },
    ],
    nitrogen_dioxide: [
      { bpLo: 0, bpHi: 40, iLo: 0, iHi: 50 },
      { bpLo: 40, bpHi: 80, iLo: 51, iHi: 100 },
      { bpLo: 80, bpHi: 180, iLo: 101, iHi: 200 },
      { bpLo: 180, bpHi: 280, iLo: 201, iHi: 300 },
      { bpLo: 280, bpHi: 400, iLo: 301, iHi: 400 },
      { bpLo: 400, bpHi: 520, iLo: 401, iHi: 500 },
    ],
    ozone: [
      { bpLo: 0, bpHi: 50, iLo: 0, iHi: 50 },
      { bpLo: 50, bpHi: 100, iLo: 51, iHi: 100 },
      { bpLo: 100, bpHi: 168, iLo: 101, iHi: 200 },
      { bpLo: 168, bpHi: 208, iLo: 201, iHi: 300 },
      { bpLo: 208, bpHi: 748, iLo: 301, iHi: 400 },
      { bpLo: 748, bpHi: 900, iLo: 401, iHi: 500 },
    ],
  };

/** Human-readable display labels for tracked air pollutants. */
export const POLLUTANT_LABELS: Record<PollutantKey, string> = {
  pm2_5: 'PM2.5',
  pm10: 'PM10',
  nitrogen_dioxide: 'NO₂',
  ozone: 'O₃',
};
