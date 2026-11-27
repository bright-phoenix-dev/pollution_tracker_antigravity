import type { CommuteAlternative, Profile } from '../schemas/index.js';
import { calculateCommuteImpact } from './impact.js';

/**
 * Generate sustainable commute and daily emission-reduction alternatives
 * tailored to the user's current commute mode and today's AQI.
 *
 * Includes cycling safety gating (only safe when US EPA AQI <= 100) plus
 * avoiding vehicle idling, no waste/biomass burning, and clean cooking habits.
 *
 * @param profile - Household profile (commuteMode, city, budget).
 * @param currentUsAqi - Current US EPA AQI value.
 * @returns List of actionable alternatives with documented impact formulas.
 */
export function buildCommuteAlternatives(
  profile: Profile,
  currentUsAqi: number,
): CommuteAlternative[] {
  const baseline = profile.commuteMode;
  const alternatives: CommuteAlternative[] = [];

  if (baseline !== 'public_transport' && baseline !== 'work_from_home') {
    const transit = calculateCommuteImpact(baseline, 'public_transport');
    alternatives.push({
      mode: 'Metro / Public Bus',
      emissionsSaved: transit.emissionsSavedLabel,
      exposureChange:
        currentUsAqi > 150
          ? `${transit.exposureChangeLabel}; wear a fitted N95/FFP2 while walking to stops.`
          : transit.exposureChangeLabel,
      formula: transit.formula,
      assumptions: transit.assumptions,
      costTradeoff: transit.costTradeoffLabel,
    });
  }

  if (baseline === 'car' || baseline === 'motorcycle') {
    const carpool = calculateCommuteImpact(baseline, 'carpool');
    alternatives.push({
      mode: 'Neighbourhood / School Carpool (2–3+ riders)',
      emissionsSaved: carpool.emissionsSavedLabel,
      exposureChange: carpool.exposureChangeLabel,
      formula: carpool.formula,
      assumptions: carpool.assumptions,
      costTradeoff: carpool.costTradeoffLabel,
    });
  }

  // Cycling is only safe as an active commute when AQI <= 100
  if (
    currentUsAqi <= 100 &&
    baseline !== 'bicycle' &&
    baseline !== 'work_from_home'
  ) {
    const cycle = calculateCommuteImpact(baseline, 'bicycle');
    alternatives.push({
      mode: 'Bicycle or Walk (on low-traffic side streets)',
      emissionsSaved: cycle.emissionsSavedLabel,
      exposureChange: `${cycle.exposureChangeLabel} (safe today since US EPA AQI ≤ 100; choose green/side lanes away from main tailpipes).`,
      formula: cycle.formula,
      assumptions: cycle.assumptions,
      costTradeoff: cycle.costTradeoffLabel,
    });
  } else if (currentUsAqi > 100) {
    alternatives.push({
      mode: 'Pause Vigorous Cycling Outdoors Today',
      emissionsSaved:
        'Switch to enclosed transit or remote work instead of a private car where possible.',
      exposureChange: `Estimate: cycling raises breathing rate ~2–3× vs resting (US EPA AQI is ${Math.round(currentUsAqi)}, exceeding the 100 safety threshold for vigorous outdoor cardio).`,
      formula:
        'inhalation = ambient PM2.5 × cycling breathing rate (~0.040 m³/min vs ~0.012 m³/min at rest)',
      assumptions:
        'Based on US EPA Exposure Factors Handbook breathing rates during moderate/vigorous cycling.',
      costTradeoff:
        'Protects lung health; saves acute respiratory symptom burden.',
    });
  }

  // Always include practical zero-idling + clean cooking/no-burning community practices
  alternatives.push({
    mode: 'No-Idling Rule & Clean Household Energy',
    emissionsSaved:
      'Estimate: turning off engines after >30 sec idling saves ~0.02 kg CO2/min; avoiding open waste/leaf burning prevents ~10–30 g PM2.5 per kg burned.',
    exposureChange:
      'Estimate: cuts hyperlocal PM2.5 & NO₂ spikes around school gates, driveways, and residential courtyards.',
    formula:
      'idling CO2 = ~0.02 kg/min (NRCan); open biomass burning PM2.5 = ~10–30 g/kg (EMEP/EEA)',
    assumptions:
      'Based on Natural Resources Canada idling fuel study and EMEP/EEA open-burning emission factors.',
    costTradeoff: 'Zero cost—saves fuel and protects immediate neighbours.',
  });

  return alternatives;
}
