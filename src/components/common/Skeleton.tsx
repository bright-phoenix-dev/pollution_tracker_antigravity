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
