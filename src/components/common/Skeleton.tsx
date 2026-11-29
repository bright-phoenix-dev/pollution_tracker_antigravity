interface SkeletonProps {
  label?: string;
  lines?: number;
}

/**
 * Accessible loading skeleton announcing status via `aria-live="polite"`.
 */
export function Skeleton({
  label = 'Loading air quality data…',
  lines = 3,
}: SkeletonProps) {
  return (
    <div
      className="skeleton-card"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">{label}</span>
      {Array.from({ length: lines }, (_, i) => (
        <div
          key={i}
          className={`skeleton-line ${i === 0 ? 'skeleton-line-wide' : ''}`}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

/**
 * Skeleton reserving exact hero card dimensions (header, 2 AQI scale cards, alerts).
 */
export function AqiHeroSkeleton({
  label = 'Fetching Open-Meteo air quality…',
  standalone = true,
}: {
  label?: string;
  standalone?: boolean;
}) {
  return (
    <section
      className="card aqi-hero-card"
      role={standalone ? 'status' : undefined}
      aria-live={standalone ? 'polite' : undefined}
      aria-busy={standalone ? true : undefined}
    >
      {standalone && label ? <span className="sr-only">{label}</span> : null}
      <div className="row-between" aria-hidden="true">
        <div style={{ flex: '1 1 14rem' }} className="section-stack">
          <div className="skeleton-line skeleton-line-wide" />
          <div className="skeleton-line" />
        </div>
        <div className="skeleton-pill-block" />
      </div>

      <div className="aqi-hero-grid" aria-hidden="true">
        <div className="card aqi-scale-card">
          <div className="skeleton-line" />
          <div className="skeleton-number-block" />
          <div className="skeleton-pill-block" />
          <div className="skeleton-line skeleton-line-wide" />
        </div>
        <div className="card aqi-scale-card">
          <div className="skeleton-line skeleton-line-wide" />
          <div className="skeleton-number-block" />
          <div className="skeleton-pill-block" />
          <div className="skeleton-line skeleton-line-wide" />
        </div>
      </div>

      <div className="section-stack aqi-alerts-region" aria-hidden="true">
        <div className="skeleton-line" />
        <div className="skeleton-line skeleton-line-wide" />
        <div className="skeleton-line skeleton-line-wide" />
      </div>
    </section>
  );
}

/**
 * Skeleton reserving exact 4-pollutant grid dimensions.
 */
export function PollutantGridSkeleton({
  label = 'Loading pollutant levels…',
  standalone = true,
}: {
  label?: string;
  standalone?: boolean;
}) {
  return (
    <section
      className="card pollutant-section"
      role={standalone ? 'status' : undefined}
      aria-live={standalone ? 'polite' : undefined}
      aria-busy={standalone ? true : undefined}
    >
      {standalone && label ? <span className="sr-only">{label}</span> : null}
      <div className="skeleton-line" aria-hidden="true" />
      <div className="grid-4" aria-hidden="true">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="card pollutant-card">
            <div className="skeleton-line" />
            <div className="skeleton-number-block" />
            <div className="skeleton-line skeleton-line-wide" />
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * Skeleton reserving the 24-hour forecast chart dimensions (`240px` chart + details).
 */
export function ForecastSkeleton({
  label = 'Loading 24-hour forecast chart…',
  standalone = true,
}: {
  label?: string;
  standalone?: boolean;
}) {
  return (
    <section
      className="card forecast-card"
      role={standalone ? 'status' : undefined}
      aria-live={standalone ? 'polite' : undefined}
      aria-busy={standalone ? true : undefined}
    >
      {standalone && label ? <span className="sr-only">{label}</span> : null}
      <div className="skeleton-line" aria-hidden="true" />
      <div className="skeleton-line skeleton-line-wide" aria-hidden="true" />
      <div className="skeleton-chart-box" aria-hidden="true" />
      <div className="skeleton-line" aria-hidden="true" />
    </section>
  );
}

/**
 * Combined Today tab skeleton (pollutant grid + forecast chart).
 */
export function TodaySectionSkeleton({
  label = 'Loading today’s air quality breakdown…',
}: {
  label?: string;
}) {
  return (
    <div
      className="section-stack"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">{label}</span>
      <PollutantGridSkeleton standalone={false} />
      <ForecastSkeleton standalone={false} />
    </div>
  );
}

/**
 * Full dashboard skeleton reserving hero, scale cards, alerts, pollutant grid, and chart.
 */
export function DashboardSkeleton({
  label = 'Fetching Open-Meteo air quality…',
}: {
  label?: string;
}) {
  return (
    <div
      className="section-stack"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">{label}</span>
      <AqiHeroSkeleton standalone={false} />
      <PollutantGridSkeleton standalone={false} />
      <ForecastSkeleton standalone={false} />
    </div>
  );
}

/**
 * Skeleton matching onboarding wizard height while loading profile or onboarding route.
 */
export function OnboardingSkeleton({
  label = 'Loading setup form…',
}: {
  label?: string;
}) {
  return (
    <section
      className="card onboarding-skeleton-card"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">{label}</span>
      <div className="skeleton-line skeleton-line-wide" aria-hidden="true" />
      <div className="skeleton-line" aria-hidden="true" />
      <div className="skeleton-line skeleton-line-wide" aria-hidden="true" />
      <div className="skeleton-line skeleton-line-wide" aria-hidden="true" />
      <div className="skeleton-pill-block" aria-hidden="true" />
    </section>
  );
}
