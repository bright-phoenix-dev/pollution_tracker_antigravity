import {
  assessPollutantAgainstWho,
  type PollutantKey,
} from '../../logic/index.js';
import type { CurrentAq } from '../../schemas/index.js';

interface PollutantGridProps {
  current: CurrentAq;
}

const POLLUTANTS: readonly PollutantKey[] = [
  'pm2_5',
  'pm10',
  'nitrogen_dioxide',
  'ozone',
];

const STATUS_LABELS = {
  within_who: 'Within WHO 2021 guideline',
  elevated: 'Above WHO guideline (1–2×)',
  high: 'High (2–5× WHO guideline)',
  very_high: 'Very high (>5× WHO guideline)',
} as const;

/**
 * Display current PM2.5, PM10, NO2, and O3 concentrations alongside WHO 2021 benchmarks.
 */
export function PollutantGrid({ current }: PollutantGridProps) {
  return (
    <section
      className="card pollutant-section"
      aria-labelledby="pollutants-heading"
    >
      <h2 id="pollutants-heading">Pollutant levels (µg/m³)</h2>
      <div className="grid-4">
        {POLLUTANTS.map((key) => {
          const assessment = assessPollutantAgainstWho(key, current[key]);
          return (
            <div key={key} className="card pollutant-card">
              <span className="scale-label">{assessment.label}</span>
              <strong style={{ fontSize: '1.35rem' }}>
                {assessment.valueUgM3} µg/m³
              </strong>
              <span className="muted">
                {STATUS_LABELS[assessment.status]} (WHO:{' '}
                {assessment.whoGuidelineUgM3} µg/m³)
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
