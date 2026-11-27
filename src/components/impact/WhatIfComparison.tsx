import { useState } from 'react';
import { compareWhatIfPreset } from '../../logic/index.js';
import type { AirQualityData } from '../../schemas/index.js';

interface WhatIfComparisonProps {
  airQuality: AirQualityData;
  hasPurifier: boolean;
}

type ScenarioKey = 'drive_vs_metro' | 'ventilate_7am_vs_1pm' | 'open_vs_hepa';

const SCENARIO_LABELS: Record<ScenarioKey, string> = {
  drive_vs_metro: 'Drive alone vs Take Metro (20 km round trip)',
  ventilate_7am_vs_1pm: 'Open windows at 07:00 vs 13:00',
  open_vs_hepa: 'Open windows all day vs Seal + Filter indoor air',
};

/**
 * Side-by-side "What-if" comparison of two household choices using live AQI data.
 */
export function WhatIfComparison({
  airQuality,
  hasPurifier,
}: WhatIfComparisonProps) {
  const [scenario, setScenario] = useState<ScenarioKey>('drive_vs_metro');
  const comparison = compareWhatIfPreset(scenario, airQuality, hasPurifier);

  return (
    <section className="card" aria-labelledby="whatif-heading">
      <h2 id="whatif-heading">What-if side-by-side comparison</h2>
      <div className="form-field">
        <label htmlFor="whatif-scenario-select" className="form-label">
          Choose a comparison
        </label>
        <select
          id="whatif-scenario-select"
          className="form-select"
          value={scenario}
          onChange={(e) => setScenario(e.target.value as ScenarioKey)}
        >
          {(Object.keys(SCENARIO_LABELS) as ScenarioKey[]).map((key) => (
            <option key={key} value={key}>
              {SCENARIO_LABELS[key]}
            </option>
          ))}
        </select>
      </div>

      <div className="grid-2">
        <article className="card">
          <h3>Option A: {comparison.choiceA.label}</h3>
          <p>
            <strong>Exposure:</strong>{' '}
            {comparison.choiceA.estimatedExposureLabel}
          </p>
          <p>
            <strong>Emissions:</strong> {comparison.choiceA.emissionsLabel}
          </p>
          <p className="muted">Pros: {comparison.choiceA.pros.join('; ')}</p>
          <p className="muted">
            Trade-offs: {comparison.choiceA.cons.join('; ')}
          </p>
        </article>

        <article className="card">
          <h3>Option B: {comparison.choiceB.label}</h3>
          <p>
            <strong>Exposure:</strong>{' '}
            {comparison.choiceB.estimatedExposureLabel}
          </p>
          <p>
            <strong>Emissions:</strong> {comparison.choiceB.emissionsLabel}
          </p>
          <p className="muted">Pros: {comparison.choiceB.pros.join('; ')}</p>
          <p className="muted">
            Trade-offs: {comparison.choiceB.cons.join('; ')}
          </p>
        </article>
      </div>

      <div className="alert-box alert-info">
        <div>
          <strong>Takeaway:</strong> {comparison.recommendation}
          <div className="muted">{comparison.formulaNote}</div>
        </div>
      </div>
    </section>
  );
}
