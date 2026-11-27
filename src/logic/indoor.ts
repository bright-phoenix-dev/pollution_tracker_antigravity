import type { IndoorHack, Profile } from '../schemas/index.js';
import { calculateIndoorExposureReduction } from './impact.js';

/**
 * Generate budget-aware, practical indoor air quality hacks tailored to the
 * household profile and current outdoor PM2.5 concentration.
 *
 * Includes required guidance: sealing gaps, purifier placement/care, DIY box fan
 * with honest caveats, plants are NOT a substitute, cooking ventilation, avoiding
 * incense/candles, and N95/FFP2 masks.
 *
 * @param profile - Household profile (budget, homeType, hasPurifier).
 * @param outdoorPm25 - Current outdoor PM2.5 (µg/m³).
 * @returns Ordered list of indoor hacks with documented impact estimates.
 */
export function buildIndoorHacks(
  profile: Profile,
  outdoorPm25: number,
): IndoorHack[] {
  const closedWinEst = calculateIndoorExposureReduction(
    outdoorPm25,
    8,
    'closed_windows',
  );
  const hepaEst = calculateIndoorExposureReduction(
    outdoorPm25,
    8,
    'hepa_purifier',
  );
  const diyEst = calculateIndoorExposureReduction(
    outdoorPm25,
    8,
    'diy_corsi_rosenthal',
  );
  const maskEst = calculateIndoorExposureReduction(outdoorPm25, 1, 'n95_mask');

  const hacks: IndoorHack[] = [
    {
      action:
        'Seal door/window gaps with rolled damp towels or foam weather-stripping during high-AQI hours, especially at night.',
      impact: `Estimate: ~${closedWinEst.reductionPercent}% indoor PM2.5 reduction vs open windows (~${closedWinEst.avoidedUg} µg avoided over 8h, range ${closedWinEst.uncertaintyRange}).`,
      source: closedWinEst.source,
      budgetLevel: 'free',
    },
    {
      action:
        'Use kitchen exhaust fan or crack a kitchen window briefly while frying/tadka; keep bedroom doors closed while cooking.',
      impact:
        'Estimate: cooking fumes can spike indoor PM2.5 above 200 µg/m³; local exhaust cuts peak kitchen PM2.5 by ~50–75% (based on LBNL residential cooking studies).',
      source:
        'Lawrence Berkeley National Laboratory (LBNL) Indoor Air Quality studies',
      budgetLevel: 'free',
    },
    {
      action:
        'Avoid burning incense (agarbatti), dhoop, scented candles, mosquito coils, or tobacco indoors.',
      impact:
        'Estimate: eliminates a major indoor PM2.5 and VOC source (a single stick of incense emits ~10–45 mg PM2.5; avoiding it keeps indoor baseline cleaner).',
      source: 'WHO Guidelines for Indoor Air Quality (2010)',
      budgetLevel: 'free',
    },
    {
      action:
        'Important myth check: houseplants are NOT a substitute for air filtration or ventilation.',
      impact:
        'Estimate: typical rooms would require hundreds of potted plants per m² to noticeably reduce PM2.5 or VOCs; focus on source control and filtration instead.',
      source:
        'Cummings & Waring, Journal of Exposure Science & Environmental Epidemiology (2019)',
      budgetLevel: 'free',
    },
    {
      action:
        'Wear a well-fitted N95 / FFP2 respirator for unavoidable outdoor trips when US EPA AQI > 100 (or > 150 for healthy adults). Cloth and surgical masks do not block PM2.5; never mask infants under 2.',
      impact: `Estimate: ~${maskEst.reductionPercent}% PM2.5 filtration when properly sealed around nose and chin (~${maskEst.avoidedUg} µg/hr avoided at current PM2.5).`,
      source: 'NIOSH / CDC Respiratory Protection Guidance',
      budgetLevel: 'low',
    },
  ];

  if (profile.hasPurifier) {
    hacks.unshift({
      action:
        'Run your HEPA purifier continuously in the main sleeping room with doors shut, placed at least 30 cm from walls/curtains. Vacuum the outer pre-filter weekly and replace the HEPA cartridge per schedule.',
      impact: `Estimate: ~${hepaEst.reductionPercent}% indoor PM2.5 reduction (~${hepaEst.avoidedUg} µg avoided over 8h, range ${hepaEst.uncertaintyRange}).`,
      source: hepaEst.source,
      budgetLevel: 'medium',
    });
  } else {
    hacks.push({
      action:
        'DIY Corsi-Rosenthal box (box fan + 4 taped MERV-13 filters). Honest caveat: effectiveness drops sharply if cardboard seams leak air, fan noise is noticeable, and it does NOT filter gases like NO₂ or CO.',
      impact: `Estimate: ~${diyEst.reductionPercent}% indoor PM2.5 reduction in a closed room (~${diyEst.avoidedUg} µg avoided over 8h, range ${diyEst.uncertaintyRange}).`,
      source: 'UC Davis & US EPA DIY Air Cleaner Evaluations (2022)',
      budgetLevel: 'low',
    });
    if (profile.budget !== 'low') {
      hacks.push({
        action: `Consider a true-HEPA purifier (H13) sized for your ${profile.homeType === 'studio' ? 'studio room' : 'primary bedroom'} (check CADR matches room area; avoid ionizers that emit ozone).`,
        impact: `Estimate: ~${hepaEst.reductionPercent}% indoor PM2.5 reduction (~${hepaEst.avoidedUg} µg avoided over 8h, range ${hepaEst.uncertaintyRange}).`,
        source: hepaEst.source,
        budgetLevel: 'high',
      });
    }
  }

  return hacks;
}
