import type { AirQualityFetchResult } from '../../data/index.js';
import { categorizeUsAqi, computeCpcbAqi } from '../../logic/index.js';
import type { MemberAlert } from '../../schemas/index.js';
import { AccessibleIcon } from '../common/index.js';
import { CategoryBadge } from './CategoryBadge.js';

interface AqiHeroCardProps {
  city: string;
  aqResult: AirQualityFetchResult;
  memberAlerts: readonly MemberAlert[];
  onRefresh: () => void;
  refreshing?: boolean;
}

/**
 * Prominent hero card displaying both US EPA AQI and approximate Indian CPCB NAQI
 * with explicit scale labels, patterns, icons, and household-member alerts.
 */
export function AqiHeroCard({
  city,
  aqResult,
  memberAlerts,
  onRefresh,
  refreshing = false,
}: AqiHeroCardProps) {
  const { data, stale, source } = aqResult;
  const usCat = categorizeUsAqi(data.current.us_aqi);
  const cpcb = computeCpcbAqi({
    pm2_5: data.current.pm2_5,
    pm10: data.current.pm10,
    nitrogen_dioxide: data.current.nitrogen_dioxide,
    ozone: data.current.ozone,
  });

  return (
    <section className="card aqi-hero-card" aria-labelledby="aqi-hero-heading">
      <div className="row-between">
        <div>
          <h1 id="aqi-hero-heading">Current Air Quality in {city}</h1>
          <p className="muted">
            Updated: {data.current.time} (source:{' '}
            {source === 'offline-snapshot'
              ? 'saved offline snapshot'
              : source === 'memory-cache'
                ? '15-min cache'
                : 'Open-Meteo live forecast'}
            )
          </p>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onRefresh}
          disabled={refreshing}
          aria-label="Refresh air quality data"
        >
          <AccessibleIcon name="refresh" size={16} />
          <span>{refreshing ? 'Refreshing…' : 'Refresh'}</span>
        </button>
      </div>

      {stale ? (
        <div className="alert-box alert-warning" role="status">
          <span>
            Live Open-Meteo data is temporarily unavailable. Showing your last
            saved snapshot from this device.
          </span>
        </div>
      ) : null}

      <div className="aqi-hero-grid">
        <div className="card aqi-scale-card">
          <span className="scale-label">{usCat.scale}</span>
          <div
            className="aqi-number"
            aria-label={`US EPA AQI ${Math.round(data.current.us_aqi)}`}
          >
            {Math.round(data.current.us_aqi)}
          </div>
          <div>
            <CategoryBadge category={usCat} />
          </div>
          <p>{usCat.generalGuidance}</p>
        </div>

        <div className="card aqi-scale-card">
          <span className="scale-label">{cpcb.scale}</span>
          <div
            className="aqi-number"
            aria-label={`Approximate Indian CPCB NAQI ${cpcb.value}`}
          >
            ~{cpcb.value}
          </div>
          <div>
            <CategoryBadge category={cpcb.category} />
          </div>
          <p className="muted">
            Dominant pollutant: {cpcb.dominantPollutant.toUpperCase()}.{' '}
            {cpcb.caveat}
          </p>
        </div>
      </div>

      {memberAlerts.length > 0 ? (
        <div className="section-stack aqi-alerts-region">
          <h2>What this means for your household</h2>
          <ul className="pill-list">
            {memberAlerts.map((item) => (
              <li
                key={item.memberName}
                className={`alert-box alert-${item.severity}`}
              >
                <span>
                  <strong>{item.memberName}:</strong> {item.alert}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
