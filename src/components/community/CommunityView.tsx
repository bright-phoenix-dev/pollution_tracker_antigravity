import { useState } from 'react';
import { categorizeUsAqi } from '../../logic/index.js';
import type {
  AirQualityData,
  Profile,
  RuleEngineOutput,
} from '../../schemas/index.js';

interface CommunityViewProps {
  profile: Profile;
  airQuality: AirQualityData;
  ruleOutput: RuleEngineOutput;
  aiCommunityActions?: readonly string[];
}

const DEFAULT_CHECKLIST = [
  'Do not burn dry leaves, garden waste, or trash — ask building/RWA staff to compost instead.',
  'Turn off vehicle engines when waiting >30 seconds at school gates and residential driveways.',
  'Coordinate a neighbourhood or school carpool (cuts per-rider CO₂ and road PM roughly by occupancy).',
  'Share today’s cleanest ventilation window with elderly neighbours or families with infants.',
  'Avoid fireworks, outdoor wood/coal fires, and indoor incense during winter inversion days.',
] as const;

/**
 * Shareable, print-friendly community summary and interactive neighbourhood checklist.
 */
export function CommunityView({
  profile,
  airQuality,
  ruleOutput,
  aiCommunityActions,
}: CommunityViewProps) {
  const items =
    aiCommunityActions && aiCommunityActions.length > 0
      ? aiCommunityActions
      : DEFAULT_CHECKLIST;

  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const cat = categorizeUsAqi(airQuality.current.us_aqi);
  const completedCount = Object.values(checked).filter(Boolean).length;

  const toggleItem = (idx: number): void => {
    setChecked((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  return (
    <section className="section-stack" aria-labelledby="community-heading">
      <div className="card">
        <div className="row-between">
          <div>
            <h1 id="community-heading">
              Community &amp; Neighbourhood Summary
            </h1>
            <p className="muted">
              Print-friendly bulletin for families, schools, and resident
              associations in {profile.city}.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary no-print"
            onClick={() => window.print()}
          >
            Print community sheet
          </button>
        </div>

        <p>
          <strong>Current reading ({profile.city}):</strong> US EPA AQI{' '}
          {Math.round(airQuality.current.us_aqi)} ({cat.label}) · PM2.5{' '}
          {airQuality.current.pm2_5.toFixed(1)} µg/m³.
        </p>
        <p>{cat.vulnerableGuidance}</p>
      </div>

      <div className="card">
        <h2>
          Neighbourhood action checklist ({completedCount}/{items.length}{' '}
          ticked)
        </h2>
        <ul className="pill-list">
          {items.map((action, idx) => {
            const id = `community-check-${idx}`;
            return (
              <li key={idx}>
                <label
                  htmlFor={id}
                  className="checkbox-pill"
                  style={{ width: '100%' }}
                >
                  <input
                    id={id}
                    type="checkbox"
                    checked={Boolean(checked[idx])}
                    onChange={() => toggleItem(idx)}
                  />
                  <span>{action}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="card">
        <h3>Cleanest hours &amp; quick indoor steps to share</h3>
        <ul className="pill-list">
          {ruleOutput.indoorHacks.slice(0, 3).map((hack, i) => (
            <li key={i} className="alert-box alert-info">
              <span>{hack.action}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
