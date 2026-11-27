import {
  EMERGENCY_SEEK_CARE_NOTE,
  MEDICAL_DISCLAIMER,
} from '../../logic/constants.js';

interface DisclaimerProps {
  showEmergency?: boolean;
}

/**
 * General guidance disclaimer and emergency symptom warning.
 */
export function Disclaimer({ showEmergency = true }: DisclaimerProps) {
  return (
    <aside className="disclaimer-box" aria-label="Health guidance notice">
      <p className="disclaimer-text">
        <strong>General Guidance Only:</strong> {MEDICAL_DISCLAIMER}
      </p>
      {showEmergency ? (
        <p className="emergency-text">
          <strong>When to seek urgent care:</strong> {EMERGENCY_SEEK_CARE_NOTE}
        </p>
      ) : null}
    </aside>
  );
}
