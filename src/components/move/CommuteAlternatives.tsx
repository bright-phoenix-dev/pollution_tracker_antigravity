import type { CommuteAlternative } from '../../schemas/index.js';

interface CommuteAlternativesProps {
  alternatives: readonly CommuteAlternative[];
}

/**
 * Sustainable commute and emission-reduction alternatives with documented formulas.
 */
export function CommuteAlternatives({
  alternatives,
}: CommuteAlternativesProps) {
  return (
    <section className="section-stack" aria-labelledby="move-heading">
      <div className="card">
        <h2 id="move-heading">Low-emission commute &amp; daily alternatives</h2>
        <p className="muted">
          Compares emissions, personal inhaled dose, and INR cost ranges against
          your current commute mode.
        </p>
      </div>

      <div className="grid-2">
        {alternatives.map((alt) => (
          <article key={alt.mode} className="card">
            <h3>{alt.mode}</h3>
            <p>
              <strong>Emissions saved:</strong> {alt.emissionsSaved}
            </p>
            <p>
              <strong>Personal exposure:</strong> {alt.exposureChange}
            </p>
            <p>
              <strong>Cost trade-off:</strong> {alt.costTradeoff}
            </p>
            <details>
              <summary className="muted" style={{ cursor: 'pointer' }}>
                Formula &amp; assumptions
              </summary>
              <p className="muted" style={{ marginTop: '0.35rem' }}>
                {alt.formula}. {alt.assumptions}
              </p>
            </details>
          </article>
        ))}
      </div>
    </section>
  );
}
