import { lazy, Suspense } from 'react';
import { Skeleton } from '../components/common/index.js';
import { PollutantGrid } from '../components/dashboard/index.js';
import { RoutinePlan } from '../components/today/RoutinePlan.js';
import type { AirQualityData, RuleEngineOutput } from '../schemas/index.js';

const ForecastChart = lazy(
  () => import('../components/dashboard/ForecastChart.js'),
);

interface TodayPageProps {
  airQuality: AirQualityData;
  ruleOutput: RuleEngineOutput;
}

/** Today tab: pollutant breakdown, 24h forecast chart/table, and hour-by-hour routine. */
export default function TodayPage({ airQuality, ruleOutput }: TodayPageProps) {
  return (
    <div className="section-stack">
      <PollutantGrid current={airQuality.current} />
      <Suspense
        fallback={<Skeleton label="Loading forecast chart…" lines={3} />}
      >
        <ForecastChart hourly={airQuality.hourly} />
      </Suspense>
      <RoutinePlan hourlyPlan={ruleOutput.hourlyPlan} />
    </div>
  );
}
