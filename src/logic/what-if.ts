import type { AirQualityData } from '../schemas/index.js';
import {
  CEPEDA_INHALED_DOSE_RATIOS,
  TRANSPORT_FACTORS_PER_KM,
} from './constants.js';
import {
  calculateCommuteImpact,
  calculateIndoorExposureReduction,
  calculateTimingExposureAvoided,
} from './impact.js';

/** Side-by-side "What-if" comparison result. */
export interface WhatIfResult {
  choiceA: {
    label: string;
    estimatedExposureLabel: string;
    emissionsLabel: string;
    pros: string[];
    cons: string[];
  };
  choiceB: {
    label: string;
    estimatedExposureLabel: string;
    emissionsLabel: string;
    pros: string[];
    cons: string[];
  };
  recommendation: string;
  formulaNote: string;
}

function buildDriveVsMetro(): WhatIfResult {
  const impact = calculateCommuteImpact('car', 'metro', 10);
  const carCo2 = TRANSPORT_FACTORS_PER_KM.car.co2Kg;
  const carPm = TRANSPORT_FACTORS_PER_KM.car.pm25Grams;
  return {
    choiceA: {
      label: 'Drive alone by car (about 20 km round trip)',
      estimatedExposureLabel: `Lower personal inhaled dose while inside closed cabin (Cepeda et al. 2017 median car inhaled dose ratio ~${CEPEDA_INHALED_DOSE_RATIOS.car.ratio} vs active commute = 1.0)`,
      emissionsLabel: `About ${(carCo2.low * 20).toFixed(1)}–${(carCo2.high * 20).toFixed(1)} kg CO₂, ~${(carPm.low * 20).toFixed(2)}–${(carPm.high * 20).toFixed(2)} g PM2.5 emitted (rough fleet avg)`,
      pros: [
        'Door-to-door shelter',
        'Lower in-cabin inhaled dose with A/C recirculation',
      ],
      cons: [
        'Highest per-person CO₂ & road PM emissions',
        'Fuel & parking cost (varies by city and fuel price)',
      ],
    },
    choiceB: {
      label: 'Take metro rail (about 20 km round trip)',
      estimatedExposureLabel: impact.exposureChangeLabel,
      emissionsLabel: impact.emissionsSavedLabel,
      pros: [impact.emissionsSavedLabel, impact.costTradeoffLabel],
      cons: [
        'Higher personal inhaled dose than closed car on station walks/platforms (wear fitted N95 if US EPA AQI > 150)',
      ],
    },
    recommendation:
      'Metro cuts per-trip CO₂ by roughly 75–85% (India MRTS grid estimate) and removes tailpipe emissions from streets. Wear a fitted N95/FFP2 while walking to stations when US EPA AQI > 150.',
    formulaNote: `Estimate, based on ${impact.source}. Range: ${impact.uncertaintyRange}.`,
  };
}

function buildVentilateComparison(airQuality: AirQualityData): WhatIfResult {
  const pm7 = airQuality.hourly.pm2_5[7] ?? airQuality.current.pm2_5;
  const pm13 = airQuality.hourly.pm2_5[13] ?? airQuality.current.pm2_5;
  const timing = calculateTimingExposureAvoided(
    Math.max(pm7, pm13),
    Math.min(pm7, pm13),
    1,
    'rest',
  );
  const cleanerIs1pm = pm13 <= pm7;

  return {
    choiceA: {
      label: `Open windows at 07:00 (forecast PM2.5 ~${pm7.toFixed(0)} µg/m³)`,
      estimatedExposureLabel: `Indoor PM2.5 drifts toward ~${Math.round(pm7 * 0.75)}–${Math.round(pm7 * 0.95)} µg/m³`,
      emissionsLabel: '0 kg CO₂ (passive ventilation)',
      pros: ['Clears overnight indoor CO₂ buildup'],
      cons: [
        pm7 > pm13
          ? 'Morning temperature inversion traps winter smog near ground level'
          : 'Higher outdoor PM2.5 than afternoon in this forecast',
      ],
    },
    choiceB: {
      label: `Open windows at 13:00 (forecast PM2.5 ~${pm13.toFixed(0)} µg/m³)`,
      estimatedExposureLabel: `Indoor PM2.5 drifts toward ~${Math.round(pm13 * 0.75)}–${Math.round(pm13 * 0.95)} µg/m³`,
      emissionsLabel: '0 kg CO₂ (passive ventilation)',
      pros: [
        cleanerIs1pm
          ? `Afternoon sun disperses smog (about ${timing.lowUg}–${timing.highUg} µg/hr less PM2.5 inhaled)`
          : 'Brief fresh-air exchange',
      ],
      cons: [
        pm13 > 55
          ? 'Outdoor PM2.5 is still elevated—keep ventilation brief (10–15 min) or use HEPA'
          : 'Minor daytime warming/cooling loss',
      ],
    },
    recommendation: cleanerIs1pm
      ? `Ventilate around 13:00 instead of 07:00: ${timing.summary}`
      : `Today's 07:00 reading (~${pm7.toFixed(0)} µg/m³) is cleaner than 13:00 (~${pm13.toFixed(0)} µg/m³)—use the morning window briefly.`,
    formulaNote: `Estimate, based on ${timing.source}. Range: ${timing.uncertaintyRange}.`,
  };
}

function buildIndoorPurifierComparison(
  airQuality: AirQualityData,
  hasPurifier: boolean,
): WhatIfResult {
  const currentPm = airQuality.current.pm2_5;
  const intervention = hasPurifier ? 'hepa_purifier' : 'diy_corsi_rosenthal';
  const est = calculateIndoorExposureReduction(currentPm, 8, intervention);

  return {
    choiceA: {
      label: 'Keep windows open all day',
      estimatedExposureLabel: `Indoor PM2.5 tracks ~${Math.round(currentPm * 0.75)}–${Math.round(currentPm * 0.95)} µg/m³ (about 75–95% of outdoor)`,
      emissionsLabel: '0 kg CO₂',
      pros: ['Continuous fresh air exchange', 'Zero equipment cost'],
      cons: ['Lets outdoor winter PM2.5 & NO₂ indoors continuously'],
    },
    choiceB: {
      label: hasPurifier
        ? 'Seal windows + run HEPA purifier (8 hrs)'
        : 'Seal windows + DIY MERV-13 box fan filter (8 hrs)',
      estimatedExposureLabel: est.summary,
      emissionsLabel: 'Negligible electricity (about 0.05–0.2 kg CO₂ per 8h)',
      pros: [
        `About ${est.reductionPercentLow}–${est.reductionPercentHigh}% PM2.5 reduction (${est.uncertaintyRange})`,
        'Protects children, elderly, and asthma patients during smog episodes',
      ],
      cons: [
        hasPurifier
          ? 'Requires periodic filter replacement; does not lower indoor CO₂ (ventilate briefly during cleanest afternoon hour)'
          : 'DIY build needs airtight taping; louder than commercial HEPA; does not remove gases',
      ],
    },
    recommendation:
      currentPm > 35
        ? `With current PM2.5 around ${currentPm.toFixed(0)} µg/m³, sealing gaps and filtering indoor air avoids about ${est.lowUg}–${est.highUg} µg PM2.5 exposure over 8 hours.`
        : 'Outdoor PM2.5 is currently low—natural ventilation during cleaner hours is safe and keeps indoor CO₂ low.',
    formulaNote: `Estimate, based on ${est.source}. Range: ${est.uncertaintyRange}.`,
  };
}

/**
 * Compute a deterministic side-by-side What-If comparison for common household choices
 * using today's live forecast and profile.
 *
 * @param scenario - Preset scenario key (`'drive_vs_metro' | 'ventilate_7am_vs_1pm' | 'open_vs_hepa'`).
 * @param airQuality - Current + hourly air quality data.
 * @param hasPurifier - Whether the household owns a HEPA purifier.
 * @returns Side-by-side comparison with documented estimate ranges.
 */
export function compareWhatIfPreset(
  scenario: 'drive_vs_metro' | 'ventilate_7am_vs_1pm' | 'open_vs_hepa',
  airQuality: AirQualityData,
  hasPurifier = false,
): WhatIfResult {
  if (scenario === 'drive_vs_metro') {
    return buildDriveVsMetro();
  }
  if (scenario === 'ventilate_7am_vs_1pm') {
    return buildVentilateComparison(airQuality);
  }
  return buildIndoorPurifierComparison(airQuality, hasPurifier);
}
