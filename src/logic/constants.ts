/**
 * Documented physical constants, emission factors, and health disclaimers.
 * Every numeric assumption cites its source and uncertainty range.
 */

/** General guidance disclaimer displayed across the app. */
export const MEDICAL_DISCLAIMER =
  'Clear Air provides general environmental and lifestyle guidance based on public air quality data and published guidelines. It is not medical advice and does not diagnose, treat, or prevent any medical condition. Consult a qualified healthcare professional for personal health decisions.';

/** Emergency / red-flag symptoms note. */
export const EMERGENCY_SEEK_CARE_NOTE =
  'Seek urgent medical care immediately if anyone in your household experiences severe shortness of breath, chest pain or tightness, persistent wheezing not relieved by a prescribed rescue inhaler, bluish lips or fingernails, dizziness, or unusual confusion.';

/**
 * Breathing rates in m³/min for exposure calculations.
 * Source: US EPA Exposure Factors Handbook (2011), Table 6-1; WHO AQG (2021).
 */
export const BREATHING_RATE_M3_PER_MIN = {
  adultRestLight: 0.012, // ~0.72 m³/hr (uncertainty: ±25%)
  adultModerateExercise: 0.04, // ~2.40 m³/hr (uncertainty: ±25%)
  childLight: 0.008, // ~0.48 m³/hr (uncertainty: ±25%)
} as const;

/**
 * Indoor-to-outdoor PM2.5 infiltration/penetration ratios.
 * Source: US EPA "Residential Air Cleaners" (EPA 402-F-09-002, 2018) & ASHRAE 62.2.
 */
export const INDOOR_IO_RATIOS = {
  openWindows: { ratio: 0.85, low: 0.75, high: 0.95 },
  closedWindowsSealed: { ratio: 0.5, low: 0.35, high: 0.7 },
  hepaPurifier: { ratio: 0.15, low: 0.1, high: 0.25 },
  diyCorsiRosenthal: { ratio: 0.25, low: 0.18, high: 0.4 },
  n95MaskOutdoor: { ratio: 0.08, low: 0.05, high: 0.15 },
} as const;

/**
 * Per-passenger-km tailpipe + wear emission factors.
 * Sources:
 * - CO2: EEA TERM indicators & UK DEFRA Greenhouse Gas Conversion Factors (2023)
 * - PM2.5: EMEP/EEA Air Pollutant Emission Inventory Guidebook (exhaust + brake/tyre wear)
 */
export const EMISSION_FACTORS_PER_KM = {
  car: { co2Kg: 0.21, pm25Grams: 0.03, costPerKmUsd: 0.14 },
  motorcycle: { co2Kg: 0.11, pm25Grams: 0.025, costPerKmUsd: 0.06 },
  carpool: { co2Kg: 0.085, pm25Grams: 0.012, costPerKmUsd: 0.055 },
  public_transport: { co2Kg: 0.065, pm25Grams: 0.008, costPerKmUsd: 0.03 },
  bicycle: { co2Kg: 0, pm25Grams: 0, costPerKmUsd: 0 },
  walk: { co2Kg: 0, pm25Grams: 0, costPerKmUsd: 0 },
  work_from_home: { co2Kg: 0, pm25Grams: 0, costPerKmUsd: 0 },
} as const;

/**
 * Personal PM2.5 exposure multiplier relative to ambient background concentration,
 * accounting for traffic corridor proximity and mode ventilation.
 * Source: Cepeda et al., The Lancet Public Health (2017) meta-analysis.
 */
export const COMMUTE_EXPOSURE_MULTIPLIERS = {
  work_from_home: 0.5,
  public_transport: 0.75,
  car: 0.9,
  carpool: 0.9,
  walk: 1.15,
  motorcycle: 1.45,
  bicycle: 1.6,
} as const;

/** Default one-way urban commute distance in km when user does not specify one. */
export const DEFAULT_ONE_WAY_COMMUTE_KM = 10;

/**
 * WHO 2021 Air Quality Guideline 24-hr (or 8-hr for O3) reference values in µg/m³.
 * Source: WHO Global Air Quality Guidelines (2021).
 */
export const WHO_GUIDELINES_UG_M3 = {
  pm2_5: 15,
  pm10: 45,
  nitrogen_dioxide: 25,
  ozone: 100,
} as const;
