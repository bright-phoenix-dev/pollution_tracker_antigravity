import type { IndoorHack } from '../../schemas/index.js';

interface IndoorHacksProps {
  hacks: readonly IndoorHack[];
}

const BUDGET_BADGE: Record<IndoorHack['budgetLevel'], string> = {
  free: 'Free',
  low: 'Low cost',
  medium: 'Medium cost',
  high: 'Higher cost',
};

/**
 * Budget-aware indoor air quality hacks with documented impact estimates and sources.
 */
export function IndoorHacks({ hacks }: IndoorHacksProps) {
  return (
    <section className="section-stack" aria-labelledby="indoor-heading">
      <div className="card">
        <h2 id="indoor-heading">Indoor air quality hacks</h2>
        <p className="muted">
          Practical, budget-aware steps for your home. All impact numbers are
          approximate planning estimates with sources listed.
        </p>
      </div>

      <div className="grid-2">
        {hacks.map((hack, idx) => (
          <article key={idx} className="card">
            <div className="row-between">
              <span className="scale-label">
                {BUDGET_BADGE[hack.budgetLevel]}
              </span>
            </div>
            <p>
              <strong>{hack.action}</strong>
            </p>
            <p>{hack.impact}</p>
            <p className="muted">Source: {hack.source}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
