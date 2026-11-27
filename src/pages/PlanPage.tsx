import { useEffect, useState } from 'react';
import { AiPlan } from '../components/plan/AiPlan.js';
import { ExportView } from '../components/plan/ExportView.js';
import { getPlanHistory, type PlanHistoryEntry } from '../data/index.js';
import type { UseAiPlanResult } from '../hooks/index.js';
import type {
  AirQualityData,
  Profile,
  RuleEngineOutput,
} from '../schemas/index.js';

interface PlanPageProps {
  profile: Profile;
  airQuality: AirQualityData;
  ruleOutput: RuleEngineOutput;
  ai: UseAiPlanResult;
}

/** Plan tab: AI-personalised plan, fallback summary, export/print, and local history. */
export default function PlanPage({
  profile,
  airQuality,
  ruleOutput,
  ai,
}: PlanPageProps) {
  const [history, setHistory] = useState<PlanHistoryEntry[]>([]);

  useEffect(() => {
    getPlanHistory(5)
      .then(setHistory)
      .catch(() => setHistory([]));
  }, [ai.aiPlan]);

  return (
    <div className="section-stack">
      <AiPlan
        ruleOutput={ruleOutput}
        aiPlan={ai.aiPlan}
        fromCache={ai.fromCache}
        loading={ai.loading}
        error={ai.error}
        onGenerate={ai.generate}
      />
      <ExportView
        profile={profile}
        airQuality={airQuality}
        ruleOutput={ruleOutput}
        aiPlan={ai.aiPlan}
      />

      {history.length > 0 ? (
        <section className="card no-print" aria-labelledby="history-heading">
          <h2 id="history-heading">Saved plans on this device</h2>
          <ul className="pill-list">
            {history.map((entry) => (
              <li key={entry.id} className="alert-box alert-info">
                <span>
                  <strong>{entry.city}</strong> — US EPA AQI {entry.usAqi} (
                  {new Date(entry.createdAt).toLocaleString()})
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
