interface ImpactCardProps {
  title: string;
  estimateSummary: string;
  formula: string;
  assumptions: string;
  source: string;
  uncertaintyRange: string;
}

/**
 * Reusable card explaining the direct impact of a household choice with
 * its documented formula, assumptions, source, and uncertainty range.
 */
export function ImpactCard({
  title,
  estimateSummary,
  formula,
  assumptions,
  source,
  uncertaintyRange,
}: ImpactCardProps) {
  return (
    <article className="card">
      <h3>{title}</h3>
      <p>
        <strong>{estimateSummary}</strong>
      </p>
      <p className="muted">Range: {uncertaintyRange}</p>
      <p className="muted">Estimate, based on {source}.</p>
      <details>
        <summary className="muted" style={{ cursor: 'pointer' }}>
          Show formula &amp; assumptions
        </summary>
        <div className="section-stack" style={{ marginTop: '0.4rem' }}>
          <p className="muted">
            <code>{formula}</code>
          </p>
          <p className="muted">{assumptions}</p>
        </div>
      </details>
    </article>
  );
}
