import type { CommuteAlternative, Profile } from '../schemas/index.js';
import { calculateCommuteImpact } from './impact.js';

/**
 * Generate sustainable commute and daily emission-reduction alternatives
 * tailored to the user's current commute mode and today's AQI.
 *
 * Splits Metro and Bus distinctly. Includes cycling safety gating (recommended
 * only when US EPA AQI <= 100, aligned with Cepeda et al. 2017 health-benefit
 * trade-offs) plus no-idling and no waste/biomass burning guidance.
 *
 * @param profile - Household profile (commuteMode, city, budget).
 * @param currentUsAqi - Current US EPA AQI value.
 * @returns List of actionable alternatives with documented impact ranges.
 */
export function buildCommuteAlternatives(
  profile: Profile,
  currentUsAqi: number,
): CommuteAlternative[] {
  const baseline = profile.commuteMode;
  const alternatives: CommuteAlternative[] = [];

  if (baseline !== 'public_transport' && baseline !== 'work_from_home') {
    const metro = calculateCommuteImpact(baseline, 'metro');
    alternatives.push({
      mode: 'Metro Rail (MRTS)',
      emissionsSaved: metro.emissionsSavedLabel,
      exposureChange:
        currentUsAqi > 150
          ? `${metro.exposureChangeLabel} Wear a fitted N95/FFP2 while walking to stations.`
          : metro.exposureChangeLabel,
      formula: metro.formula,
      assumptions: metro.assumptions,
      costTradeoff: metro.costTradeoffLabel,
    });

    const bus = calculateCommuteImpact(baseline, 'bus');
    alternatives.push({
      mode: 'City Bus',
      emissionsSaved: bus.emissionsSavedLabel,
      exposureChange:
        currentUsAqi > 150
          ? `${bus.exposureChangeLabel} Prefer AC/closed-window buses or wear an N95/FFP2 mask.`
          : bus.exposureChangeLabel,
      formula: bus.formula,
      assumptions: bus.assumptions,
      costTradeoff: bus.costTradeoffLabel,
    });
  }

  if (baseline === 'car' || baseline === 'motorcycle') {
    const carpool = calculateCommuteImpact(baseline, 'carpool');
    alternatives.push({
      mode: 'Neighbourhood / School Carpool (2–3 riders)',
      emissionsSaved: carpool.emissionsSavedLabel,
      exposureChange: carpool.exposureChangeLabel,
      formula: carpool.formula,
      assumptions: carpool.assumptions,
      costTradeoff: carpool.costTradeoffLabel,
    });
  }

  // Cycling is recommended only when US EPA AQI <= 100
  if (
    currentUsAqi <= 100 &&
    baseline !== 'bicycle' &&
    baseline !== 'work_from_home'
  ) {
    const cycle = calculateCommuteImpact(baseline, 'bicycle');
    alternatives.push({
      mode: 'Bicycle or Walk (on low-traffic side streets)',
      emissionsSaved: cycle.emissionsSavedLabel,
      exposureChange: `${cycle.exposureChangeLabel} Safe today (US EPA AQI ≤ 100): physical activity benefits outweigh pollution dose when riding away from main tailpipes.`,
      formula: cycle.formula,
      assumptions: cycle.assumptions,
      costTradeoff: cycle.costTradeoffLabel,
    });
  } else if (currentUsAqi > 100) {
    alternatives.push({
      mode: 'Pause Vigorous Cycling Outdoors Today',
      emissionsSaved:
        'Switch to metro, enclosed bus, or remote work instead of a private car where possible.',
      exposureChange: `Today's US EPA AQI (~${Math.round(currentUsAqi)}) exceeds 100: vigorous cycling increases breathing rate roughly 2–4× above rest (0.030–0.050 vs 0.009–0.015 m³/min), raising total inhaled PM2.5 dose (Cepeda et al. 2017).`,
      formula:
        'inhaled dose = ambient concentration × minute ventilation (0.030–0.050 m³/min cycling vs 0.009–0.015 m³/min at rest)',
      assumptions:
        'Based on US EPA Exposure Factors Handbook breathing rates & Cepeda et al. (2017) inhaled-dose findings.',
      costTradeoff:
        'Protects lung health during smog episodes (no extra fare if shifting to WFH; bus/metro fares vary by city).',
    });
  }

  alternatives.push({
    mode: 'No-Idling Rule & Clean Household Energy',
    emissionsSaved:
      'Estimate: turning off engines after >30 sec idling saves roughly 0.015–0.03 kg CO₂/min; avoiding open leaf/waste burning prevents roughly 10–30 g PM2.5 per kg burned.',
    exposureChange:
      'Estimate: lowers hyperlocal PM2.5 & NO₂ spikes around school gates, driveways, and residential courtyards.',
    formula:
      'idling CO₂ ≈ 0.015–0.03 kg/min (NRCan); open biomass burning PM2.5 ≈ 10–30 g/kg (EMEP/EEA)',
    assumptions:
      'Based on Natural Resources Canada idling fuel range and EMEP/EEA open-burning factors (varies by vehicle & moisture).',
    costTradeoff: 'Zero cost—saves fuel (varies by city and fuel price).',
  });

  return alternatives;
}
