import { useState, type FormEvent } from 'react';
import {
  ProfileSchema,
  type FamilyMember,
  type Profile,
} from '../../schemas/index.js';
import { ErrorMessage } from '../common/index.js';
import { HouseholdStep } from './HouseholdStep.js';
import { LifestyleStep } from './LifestyleStep.js';
import { LocationStep } from './LocationStep.js';

interface OnboardingWizardProps {
  initialProfile?: Profile | null;
  onSave: (profile: Profile) => Promise<void>;
}

function generateUuid(): string {
  return typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `00000000-0000-4000-8000-${String(Date.now()).slice(-12).padStart(12, '0')}`;
}

/**
 * 3-step guided onboarding wizard for location, household members, and lifestyle.
 */
export function OnboardingWizard({
  initialProfile,
  onSave,
}: OnboardingWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [city, setCity] = useState(initialProfile?.city ?? '');
  const [latitude, setLatitude] = useState<number | null>(
    initialProfile?.latitude ?? null,
  );
  const [longitude, setLongitude] = useState<number | null>(
    initialProfile?.longitude ?? null,
  );
  const [members, setMembers] = useState<FamilyMember[]>(
    initialProfile?.members ?? [
      {
        id: generateUuid(),
        name: 'Me',
        ageGroup: 'adult',
        conditions: ['none'],
      },
    ],
  );
  const [commuteMode, setCommuteMode] = useState<Profile['commuteMode']>(
    initialProfile?.commuteMode ?? 'public_transport',
  );
  const [homeType, setHomeType] = useState<Profile['homeType']>(
    initialProfile?.homeType ?? 'apartment',
  );
  const [hasPurifier, setHasPurifier] = useState(
    initialProfile?.hasPurifier ?? false,
  );
  const [budget, setBudget] = useState<Profile['budget']>(
    initialProfile?.budget ?? 'low',
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleNext = (): void => {
    setFormError(null);
    if (
      step === 1 &&
      (!city.trim() || latitude === null || longitude === null)
    ) {
      setFormError(
        'Please search and choose a city (or use approximate location) first.',
      );
      return;
    }
    if (step === 2 && members.some((m) => m.name.trim().length === 0)) {
      setFormError('Every household member needs a name or nickname.');
      return;
    }
    if (step < 3) {
      setStep((s) => (s + 1) as 1 | 2 | 3);
    }
  };

  const handleSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (step !== 3) {
      handleNext();
      return;
    }
    setFormError(null);
    if (latitude === null || longitude === null) {
      setFormError('Please select a location before saving.');
      setStep(1);
      return;
    }

    const now = new Date().toISOString();
    const candidate: Profile = {
      id: initialProfile?.id ?? generateUuid(),
      city: city.trim(),
      latitude,
      longitude,
      members: members.map((m) => ({ ...m, name: m.name.trim() })),
      commuteMode,
      homeType,
      hasPurifier,
      budget,
      createdAt: initialProfile?.createdAt ?? now,
      updatedAt: now,
    };

    const parsed = ProfileSchema.safeParse(candidate);
    if (!parsed.success) {
      setFormError(parsed.error.issues.map((i) => i.message).join('; '));
      return;
    }

    setSaving(true);
    try {
      await onSave(parsed.data);
    } catch {
      setFormError('Failed to save profile locally. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card" aria-labelledby="onboarding-heading">
      <h1 id="onboarding-heading">Set up your Clear Air household profile</h1>
      <p className="muted">
        Personalise air quality alerts, daily routines, and indoor hacks.
        Everything stays on your device.
      </p>

      <form onSubmit={handleSubmit} className="section-stack" noValidate>
        {formError ? (
          <ErrorMessage title="Check form" message={formError} />
        ) : null}

        {step === 1 ? (
          <LocationStep
            city={city}
            latitude={latitude}
            longitude={longitude}
            onSelectLocation={(nextCity, lat, lon) => {
              setCity(nextCity);
              setLatitude(lat);
              setLongitude(lon);
              setFormError(null);
            }}
          />
        ) : null}

        {step === 2 ? (
          <HouseholdStep members={members} onChange={setMembers} />
        ) : null}

        {step === 3 ? (
          <LifestyleStep
            commuteMode={commuteMode}
            homeType={homeType}
            hasPurifier={hasPurifier}
            budget={budget}
            onChange={(patch) => {
              if (patch.commuteMode !== undefined)
                setCommuteMode(patch.commuteMode);
              if (patch.homeType !== undefined) setHomeType(patch.homeType);
              if (patch.hasPurifier !== undefined)
                setHasPurifier(patch.hasPurifier);
              if (patch.budget !== undefined) setBudget(patch.budget);
            }}
          />
        ) : null}

        <div className="row-between">
          {step > 1 ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setFormError(null);
                setStep((s) => (s - 1) as 1 | 2 | 3);
              }}
            >
              Back
            </button>
          ) : (
            <span />
          )}

          {step < 3 ? (
            <button
              key="continue-btn"
              type="button"
              className="btn btn-primary"
              onClick={handleNext}
            >
              Continue
            </button>
          ) : (
            <button
              key="submit-btn"
              type="submit"
              className="btn btn-primary"
              disabled={saving}
            >
              {saving ? 'Saving…' : 'Save & view air quality'}
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
