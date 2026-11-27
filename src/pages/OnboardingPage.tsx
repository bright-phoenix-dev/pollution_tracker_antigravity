import { useNavigate } from 'react-router-dom';
import { OnboardingWizard } from '../components/onboarding/index.js';
import type { Profile } from '../schemas/index.js';

interface OnboardingPageProps {
  initialProfile: Profile | null;
  onSave: (profile: Profile) => Promise<void>;
}

/** Onboarding route page. */
export default function OnboardingPage({
  initialProfile,
  onSave,
}: OnboardingPageProps) {
  const navigate = useNavigate();

  const handleSave = async (profile: Profile): Promise<void> => {
    await onSave(profile);
    navigate('/today');
  };

  return (
    <OnboardingWizard initialProfile={initialProfile} onSave={handleSave} />
  );
}
