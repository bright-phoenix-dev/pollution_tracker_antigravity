import { useMemo } from 'react';
import { ImpactCard } from '../components/impact/ImpactCard.js';
import { WhatIfComparison } from '../components/impact/WhatIfComparison.js';
import {
  calculateCommuteImpact,
  calculateIndoorExposureReduction,
  calculateTimingExposureAvoided,
} from '../logic/index.js';
import type { AirQualityData, Profile } from '../schemas/index.js';

interface ImpactPageProps {
  profile: Profile;
  airQuality: AirQualityData;
}

/** Impact tab: side-by-side What-If comparison and documented impact cards. */
export default function ImpactPage({ profile, airQuality }: ImpactPageProps) {
  const estimates = useMemo(() => {
    const pm = airQuality.current.pm2_5;
    const hourlyPms = airQuality.hourly.pm2_5.slice(0, 24);
    const maxPm = hourlyPms.length > 0 ? Math.max(...hourlyPms) : pm;
    const minPm = hourlyPms.length > 0 ? Math.min(...hourlyPms) : pm;

    const indoorEst = calculateIndoorExposureReduction(
      pm,
      8,
      profile.hasPurifier ? 'hepa_purifier' : 'closed_windows',
    );
    const timingEst = calculateTimingExposureAvoided(maxPm, minPm, 1, 'rest');
    const baselineCommute =
      profile.commuteMode === 'public_transport' ? 'car' : profile.commuteMode;
    const commuteEst = calculateCommuteImpact(baselineCommute, 'metro', 10);

    return { indoorEst, timingEst, commuteEst };
  }, [airQuality, profile]);

  return (
    <div className="section-stack">
      <WhatIfComparison
        airQuality={airQuality}
        hasPurifier={profile.hasPurifier}
      />

      <section className="section-stack" aria-labelledby="impact-cards-heading">
        <h2 id="impact-cards-heading">Direct impact of your choices</h2>
        <div className="grid-2">
          <ImpactCard
            title={
              profile.hasPurifier
                ? 'Sealing room + HEPA purifier (8 hrs)'
                : 'Sealing windows during smog peaks (8 hrs)'
            }
            estimateSummary={estimates.indoorEst.summary}
            formula={estimates.indoorEst.formula}
            assumptions={estimates.indoorEst.assumptions}
            source={estimates.indoorEst.source}
            uncertaintyRange={estimates.indoorEst.uncertaintyRange}
          />
          <ImpactCard
            title="Shifting 1 hr outdoors to cleanest window"
            estimateSummary={estimates.timingEst.summary}
            formula={estimates.timingEst.formula}
            assumptions={estimates.timingEst.assumptions}
            source={estimates.timingEst.source}
            uncertaintyRange={estimates.timingEst.uncertaintyRange}
          />
          <ImpactCard
            title="Commute switch to Metro (20 km round trip)"
            estimateSummary={estimates.commuteEst.emissionsSavedLabel}
            formula={estimates.commuteEst.formula}
            assumptions={`${estimates.commuteEst.assumptions} ${estimates.commuteEst.costTradeoffLabel}`}
            source={estimates.commuteEst.source}
            uncertaintyRange={estimates.commuteEst.uncertaintyRange}
          />
        </div>
      </section>
    </div>
  );
}
