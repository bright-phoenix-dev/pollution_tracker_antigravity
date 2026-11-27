import {
  BUDGET_LEVELS,
  COMMUTE_MODES,
  HOME_TYPES,
  type Profile,
} from '../../schemas/index.js';

interface LifestyleStepProps {
  commuteMode: Profile['commuteMode'];
  homeType: Profile['homeType'];
  hasPurifier: boolean;
  budget: Profile['budget'];
  onChange: (
    patch: Partial<
      Pick<Profile, 'commuteMode' | 'homeType' | 'hasPurifier' | 'budget'>
    >,
  ) => void;
}

const COMMUTE_LABELS: Record<Profile['commuteMode'], string> = {
  car: 'Private car',
  motorcycle: 'Two-wheeler / motorcycle',
  public_transport: 'Public transport (metro / bus)',
  bicycle: 'Bicycle',
  walk: 'Walk',
  carpool: 'Carpool',
  work_from_home: 'Work / stay from home',
};

const HOME_LABELS: Record<Profile['homeType'], string> = {
  apartment: 'Apartment / flat',
  house: 'Independent house',
  studio: 'Single room / studio',
  other: 'Other',
};

const BUDGET_LABELS: Record<Profile['budget'], string> = {
  low: 'Low budget (focus on free & low-cost steps)',
  medium: 'Moderate budget (open to filters / DIY)',
  high: 'Flexible budget (including HEPA purifiers)',
};

/**
 * Onboarding Step 3: commute mode, housing type, purifier ownership, and budget.
 */
export function LifestyleStep({
  commuteMode,
  homeType,
  hasPurifier,
  budget,
  onChange,
}: LifestyleStepProps) {
  return (
    <fieldset className="section-stack" style={{ border: 'none' }}>
      <legend className="form-label" style={{ fontSize: '1.125rem' }}>
        Step 3 of 3: Daily commute &amp; home setup
      </legend>

      <div className="grid-2">
        <div className="form-field">
          <label htmlFor="commute-mode-select" className="form-label">
            Usual commute mode
          </label>
          <select
            id="commute-mode-select"
            className="form-select"
            value={commuteMode}
            onChange={(e) =>
              onChange({
                commuteMode: e.target.value as Profile['commuteMode'],
              })
            }
          >
            {COMMUTE_MODES.map((m) => (
              <option key={m} value={m}>
                {COMMUTE_LABELS[m]}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label htmlFor="home-type-select" className="form-label">
            Home type
          </label>
          <select
            id="home-type-select"
            className="form-select"
            value={homeType}
            onChange={(e) =>
              onChange({ homeType: e.target.value as Profile['homeType'] })
            }
          >
            {HOME_TYPES.map((h) => (
              <option key={h} value={h}>
                {HOME_LABELS[h]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="form-field">
        <label htmlFor="budget-select" className="form-label">
          Budget preference for indoor upgrades
        </label>
        <select
          id="budget-select"
          className="form-select"
          value={budget}
          onChange={(e) =>
            onChange({ budget: e.target.value as Profile['budget'] })
          }
        >
          {BUDGET_LEVELS.map((b) => (
            <option key={b} value={b}>
              {BUDGET_LABELS[b]}
            </option>
          ))}
        </select>
      </div>

      <div className="form-field">
        <label htmlFor="has-purifier-checkbox" className="checkbox-pill">
          <input
            id="has-purifier-checkbox"
            type="checkbox"
            checked={hasPurifier}
            onChange={(e) => onChange({ hasPurifier: e.target.checked })}
          />
          <span>We already own a HEPA air purifier</span>
        </label>
      </div>
    </fieldset>
  );
}
