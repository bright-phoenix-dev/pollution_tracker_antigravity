import {
  AGE_GROUPS,
  HEALTH_CONDITIONS,
  type FamilyMember,
} from '../../schemas/index.js';

interface HouseholdStepProps {
  members: FamilyMember[];
  onChange: (members: FamilyMember[]) => void;
}

const AGE_LABELS: Record<(typeof AGE_GROUPS)[number], string> = {
  infant: 'Infant (0–2 yrs)',
  child: 'Child (3–12 yrs)',
  teen: 'Teen (13–17 yrs)',
  adult: 'Adult (18–64 yrs)',
  elderly: 'Older adult (65+ yrs)',
};

const CONDITION_LABELS: Record<(typeof HEALTH_CONDITIONS)[number], string> = {
  none: 'No respiratory/cardiac condition',
  asthma: 'Asthma',
  copd: 'COPD',
  respiratory: 'Other respiratory condition',
  cardiac: 'Heart / cardiac condition',
  pregnancy: 'Pregnancy',
  allergies: 'Dust / seasonal allergies',
};

function makeId(): string {
  return typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `00000000-0000-4000-8000-${String(Date.now()).slice(-12).padStart(12, '0')}`;
}

/**
 * Onboarding Step 2: add household members, age groups, and sensitivities.
 */
export function HouseholdStep({ members, onChange }: HouseholdStepProps) {
  const updateMember = (idx: number, patch: Partial<FamilyMember>): void => {
    onChange(members.map((m, i) => (i === idx ? { ...m, ...patch } : m)));
  };

  const toggleCondition = (
    idx: number,
    cond: (typeof HEALTH_CONDITIONS)[number],
  ): void => {
    const current = members[idx]?.conditions ?? ['none'];
    let next: (typeof HEALTH_CONDITIONS)[number][];
    if (cond === 'none') {
      next = ['none'];
    } else {
      const withoutNone = current.filter((c) => c !== 'none');
      next = withoutNone.includes(cond)
        ? withoutNone.filter((c) => c !== cond)
        : [...withoutNone, cond];
      if (next.length === 0) next = ['none'];
    }
    updateMember(idx, { conditions: next });
  };

  const addMember = (): void => {
    if (members.length >= 20) return;
    onChange([
      ...members,
      {
        id: makeId(),
        name: `Member ${members.length + 1}`,
        ageGroup: 'adult',
        conditions: ['none'],
      },
    ]);
  };

  const removeMember = (idx: number): void => {
    if (members.length <= 1) return;
    onChange(members.filter((_, i) => i !== idx));
  };

  return (
    <fieldset className="section-stack" style={{ border: 'none' }}>
      <legend className="form-label" style={{ fontSize: '1.125rem' }}>
        Step 2 of 3: Who is in your household?
      </legend>
      <p className="muted">
        Guidance adapts for children, older adults, pregnancy, and breathing
        sensitivities.
      </p>

      {members.map((member, idx) => (
        <div key={member.id} className="card">
          <div className="row-between">
            <strong>Person {idx + 1}</strong>
            {members.length > 1 ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => removeMember(idx)}
              >
                Remove
              </button>
            ) : null}
          </div>

          <div className="grid-2">
            <div className="form-field">
              <label
                htmlFor={`member-name-${member.id}`}
                className="form-label"
              >
                Name or nickname
              </label>
              <input
                id={`member-name-${member.id}`}
                type="text"
                className="form-input"
                maxLength={50}
                value={member.name}
                onChange={(e) => updateMember(idx, { name: e.target.value })}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor={`member-age-${member.id}`} className="form-label">
                Age group
              </label>
              <select
                id={`member-age-${member.id}`}
                className="form-select"
                value={member.ageGroup}
                onChange={(e) =>
                  updateMember(idx, {
                    ageGroup: e.target.value as FamilyMember['ageGroup'],
                  })
                }
              >
                {AGE_GROUPS.map((ag) => (
                  <option key={ag} value={ag}>
                    {AGE_LABELS[ag]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-field">
            <span className="form-label">
              Sensitivities (select any that apply)
            </span>
            <div className="checkbox-grid">
              {HEALTH_CONDITIONS.map((cond) => {
                const checked = member.conditions.includes(cond);
                const inputId = `cond-${member.id}-${cond}`;
                return (
                  <label key={cond} htmlFor={inputId} className="checkbox-pill">
                    <input
                      id={inputId}
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCondition(idx, cond)}
                    />
                    <span>{CONDITION_LABELS[cond]}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      ))}

      <div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={addMember}
          disabled={members.length >= 20}
        >
          + Add another family member
        </button>
      </div>
    </fieldset>
  );
}
