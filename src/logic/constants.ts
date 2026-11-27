/**
 * Documented physical constants, emission factors, and health disclaimers.
 * All numeric ranges report explicit low / central / high bounds rather than
 * single-point estimates.
 */

/** Low / central / high numeric range. */
export interface NumericRange {
  low: number;
  central: number;
  high: number;
}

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
export const BREATHING_RATE_M3_PER_MIN: Record<
  'adultRestLight' | 'adultModerateExercise' | 'childLight',
  NumericRange
> = {
  adultRestLight: { low: 0.009, central: 0.012, high: 0.015 },
  adultModerateExercise: { low: 0.03, central: 0.04, high: 0.05 },
  childLight: { low: 0.006, central: 0.008, high: 0.01 },
} as const;

/**
 * Indoor-to-outdoor PM2.5 infiltration/penetration ratios (low / central / high).
 * Source: US EPA "Residential Air Cleaners" (EPA 402-F-09-002, 2018) & ASHRAE 62.2;
 * N95 range reflects NIOSH/CDC real-world fit variation.
 */
export const INDOOR_IO_RATIOS = {
  openWindows: { low: 0.75, central: 0.85, high: 0.95 },
  closedWindowsSealed: { low: 0.35, central: 0.5, high: 0.7 },
  hepaPurifier: { low: 0.1, central: 0.15, high: 0.25 },
  diyCorsiRosenthal: { low: 0.18, central: 0.25, high: 0.4 },
  n95MaskOutdoor: { low: 0.05, central: 0.08, high: 0.15 },
} as const;

/**
 * Assumed average carpool occupancy (riders per vehicle).
 * Carpool factors are computed strictly as car factor / occupancy.
 */
export const CARPOOL_OCCUPANCY: NumericRange = {
  low: 2.0,
  central: 2.5,
  high: 3.0,
};

const CAR_CO2_KG_PER_KM: NumericRange = {
  low: 0.11,
  central: 0.145,
  high: 0.18,
};
const CAR_PM25_G_PER_KM: NumericRange = {
  low: 0.01,
  central: 0.025,
  high: 0.045,
};
const CAR_COST_INR_PER_KM: NumericRange = {
  low: 7.0,
  central: 9.0,
  high: 11.0,
};

function divideRangeByOccupancy(
  base: NumericRange,
  occ: NumericRange,
): NumericRange {
  return {
    low: Number((base.low / occ.high).toFixed(4)),
    central: Number((base.central / occ.central).toFixed(4)),
    high: Number((base.high / occ.low).toFixed(4)),
  };
}

/**
 * Per-passenger-km emission and running cost factors (INR).
 *
 * Sources:
 * - CO2 (India defaults): India GHG Program (WRI India / CII / TERI) for petrol cars
 *   (0.11–0.18 kg/km), two-wheelers <150cc (0.035–0.041 kg/km), intra-city buses
 *   (~0.015–0.050 kg/pkm), and MRTS/metro (~0.015–0.040 kg/pkm lifecycle grid estimate).
 *   UK/EU DEFRA 2023 values differ (e.g. average car ~0.167, local bus ~0.079–0.103).
 * - PM2.5: Rough fleet-average total (exhaust + brake/tyre wear combined) adapted from
 *   EMEP/EEA Guidebook (UK/EU factor; India BS-IV/VI fleet values differ).
 * - Cost: Illustrative urban India fuel/fare estimates in INR/km; varies by city and fuel price.
 */
export const TRANSPORT_FACTORS_PER_KM = {
  car: {
    co2Kg: CAR_CO2_KG_PER_KM,
    pm25Grams: CAR_PM25_G_PER_KM,
    costInr: CAR_COST_INR_PER_KM,
    co2Source:
      'India GHG Program (WRI India) car range (UK/EU DEFRA avg: ~0.167 kg/km)',
    pmSource:
      'Rough fleet average (exhaust + brake/tyre combined, EMEP/EEA; India values differ)',
  },
  carpool: {
    co2Kg: divideRangeByOccupancy(CAR_CO2_KG_PER_KM, CARPOOL_OCCUPANCY),
    pm25Grams: divideRangeByOccupancy(CAR_PM25_G_PER_KM, CARPOOL_OCCUPANCY),
    costInr: divideRangeByOccupancy(CAR_COST_INR_PER_KM, CARPOOL_OCCUPANCY),
    co2Source:
      'Derived strictly as Car / occupancy (2.0–3.0 riders, central 2.5)',
    pmSource: 'Derived strictly as Car PM2.5 / occupancy (rough fleet average)',
  },
  motorcycle: {
    co2Kg: { low: 0.035, central: 0.038, high: 0.041 },
    pm25Grams: { low: 0.008, central: 0.02, high: 0.035 },
    costInr: { low: 2.0, central: 2.5, high: 3.0 },
    co2Source: 'India GHG Program (WRI India) two-wheeler (<150 cc) fleet',
    pmSource:
      'Rough fleet average (exhaust + wear, EMEP/EEA; India values differ)',
  },
  bus: {
    co2Kg: { low: 0.015, central: 0.025, high: 0.05 },
    pm25Grams: { low: 0.003, central: 0.008, high: 0.018 },
    costInr: { low: 1.0, central: 2.0, high: 3.5 },
    co2Source:
      'India GHG Program intra-city bus (~0.015 kg/pkm; UK/EU DEFRA bus ~0.079–0.103 differs)',
    pmSource:
      'Rough fleet average per passenger-km (varies by diesel vs CNG/EV bus)',
  },
  metro: {
    co2Kg: { low: 0.015, central: 0.025, high: 0.04 },
    pm25Grams: { low: 0, central: 0, high: 0 },
    costInr: { low: 2.0, central: 3.0, high: 4.5 },
    co2Source:
      'India MRTS lifecycle grid estimate (~0.025 kg CO2e/pkm; London Underground ~0.028)',
    pmSource: 'Zero tailpipe emissions (electric rail)',
  },
  public_transport: {
    // 50/50 urban bus + metro blend when profile specifies generic public_transport
    co2Kg: { low: 0.015, central: 0.025, high: 0.045 },
    pm25Grams: { low: 0.0015, central: 0.004, high: 0.009 },
    costInr: { low: 1.5, central: 2.5, high: 4.0 },
    co2Source:
      'India GHG Program bus & MRTS midpoint (UK/EU transit values differ)',
    pmSource:
      'Rough bus/metro midpoint (bus exhaust+wear; metro zero tailpipe)',
  },
  bicycle: {
    co2Kg: { low: 0, central: 0, high: 0 },
    pm25Grams: { low: 0, central: 0, high: 0 },
    costInr: { low: 0, central: 0, high: 0 },
    co2Source: 'Zero operational tailpipe emissions',
    pmSource: 'Zero tailpipe emissions',
  },
  walk: {
    co2Kg: { low: 0, central: 0, high: 0 },
    pm25Grams: { low: 0, central: 0, high: 0 },
    costInr: { low: 0, central: 0, high: 0 },
    co2Source: 'Zero operational tailpipe emissions',
    pmSource: 'Zero tailpipe emissions',
  },
  work_from_home: {
    co2Kg: { low: 0, central: 0, high: 0 },
    pm25Grams: { low: 0, central: 0, high: 0 },
    costInr: { low: 0, central: 0, high: 0 },
    co2Source: 'Zero commute tailpipe emissions',
    pmSource: 'Zero commute tailpipe emissions',
  },
} as const;

/**
 * Median personal INHALED DOSE ratios relative to active commuters (= 1.00).
 * Note: This is INHALED DOSE (concentration × minute ventilation × trip time), NOT
 * ambient concentration. Cepeda et al. (2017) found motorized modes often face
 * higher ambient concentrations in traffic, yet active commuters inhale a higher
 * total dose due to elevated breathing rates.
 *
 * Source: Cepeda et al., The Lancet Public Health (2017), systematic review median
 * inhaled dose ratios (car 0.16–0.22, motorcycle 0.38, MMT/metro 0.49, bus 0.72,
 * active commuters 1.00). `work_from_home` is NOT from Cepeda et al. and is
 * therefore null here (handled via indoor I/O infiltration instead).
 */
export const CEPEDA_INHALED_DOSE_RATIOS = {
  bicycle: {
    ratio: 1.0,
    sourced: true,
    note: 'Cepeda et al. (2017) active commute reference (1.00)',
  },
  walk: {
    ratio: 1.0,
    sourced: true,
    note: 'Cepeda et al. (2017) active commute reference (1.00)',
  },
  bus: {
    ratio: 0.72,
    sourced: true,
    note: 'Cepeda et al. (2017) median bus inhaled dose ratio (~0.72)',
  },
  metro: {
    ratio: 0.49,
    sourced: true,
    note: 'Cepeda et al. (2017) median MMT/subway inhaled dose ratio (~0.49)',
  },
  public_transport: {
    ratio: 0.61,
    sourced: false,
    note: 'Illustrative assumption: midpoint of Cepeda bus (0.72) and MMT/metro (0.49)',
  },
  motorcycle: {
    ratio: 0.38,
    sourced: true,
    note: 'Cepeda et al. (2017) median motorcycle inhaled dose ratio (~0.38)',
  },
  car: {
    ratio: 0.19,
    sourced: true,
    note: 'Cepeda et al. (2017) median car inhaled dose ratio (0.16–0.22)',
  },
  carpool: {
    ratio: 0.19,
    sourced: false,
    note: 'Illustrative assumption: uses Cepeda car cabin inhaled dose ratio (0.16–0.22)',
  },
  work_from_home: {
    ratio: null,
    sourced: false,
    note: 'Not a commute mode in Cepeda et al. (2017); evaluated via indoor I/O ratio instead',
  },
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
