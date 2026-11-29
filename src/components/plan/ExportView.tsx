import { useEffect, useRef, useState } from 'react';
import { categorizeUsAqi } from '../../logic/index.js';
import type {
  AiPlanResponse,
  AirQualityData,
  Profile,
  RuleEngineOutput,
} from '../../schemas/index.js';

interface ExportViewProps {
  profile: Profile;
  airQuality: AirQualityData;
  ruleOutput: RuleEngineOutput;
  aiPlan: AiPlanResponse | null;
}

/**
 * Print-friendly and copyable text summary of today's household air quality plan.
 */
export function ExportView({
  profile,
  airQuality,
  ruleOutput,
  aiPlan,
}: ExportViewProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cat = categorizeUsAqi(airQuality.current.us_aqi);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const buildPlainSummary = (): string => {
    const lines = [
      `Clear Air Daily Summary — ${profile.city}`,
      `US EPA AQI: ${Math.round(airQuality.current.us_aqi)} (${cat.label}), PM2.5: ${airQuality.current.pm2_5.toFixed(1)} µg/m³`,
      '',
      'Household alerts:',
      ...ruleOutput.memberAlerts.map((a) => `- ${a.memberName}: ${a.alert}`),
      '',
      'Key indoor actions:',
      ...ruleOutput.indoorHacks.slice(0, 3).map((h) => `- ${h.action}`),
    ];
    if (aiPlan) {
      lines.push(
        '',
        'AI tips:',
        ...aiPlan.communityActions.map((c) => `- ${c}`),
      );
    }
    return lines.join('\n');
  };

  const handleCopy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(buildPlainSummary());
      setCopied(true);
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="card" aria-labelledby="export-heading">
      <div className="row-between">
        <h2 id="export-heading">Print &amp; share summary</h2>
        <div className="header-actions no-print">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => window.print()}
          >
            Print summary
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleCopy}
          >
            {copied ? 'Copied!' : 'Copy text summary'}
          </button>
        </div>
      </div>

      <p>
        <strong>{profile.city}</strong> — US EPA AQI{' '}
        {Math.round(airQuality.current.us_aqi)} ({cat.label}), PM2.5{' '}
        {airQuality.current.pm2_5.toFixed(1)} µg/m³.
      </p>
    </section>
  );
}
