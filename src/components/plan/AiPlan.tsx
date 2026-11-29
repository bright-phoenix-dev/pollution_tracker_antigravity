import { useEffect, useRef, useState, type RefObject } from 'react';
import type { AiPlanResponse, RuleEngineOutput } from '../../schemas/index.js';
import { ErrorMessage, Skeleton } from '../common/index.js';

interface AiPlanProps {
  ruleOutput: RuleEngineOutput;
  aiPlan: AiPlanResponse | null;
  fromCache: boolean;
  loading: boolean;
  error: string | null;
  onGenerate: (options?: {
    requestType?: 'full_plan' | 'what_if';
    whatIfChoices?: { choiceA: string; choiceB: string };
  }) => Promise<void>;
}

function CustomWhatIfForm({
  choiceA,
  choiceB,
  loading,
  onChangeA,
  onChangeB,
  onSubmit,
}: {
  choiceA: string;
  choiceB: string;
  loading: boolean;
  onChangeA: (value: string) => void;
  onChangeB: (value: string) => void;
  onSubmit: () => void;
}) {
  return (
    <details className="no-print">
      <summary className="muted" style={{ cursor: 'pointer' }}>
        Optional: compare two custom choices with AI
      </summary>
      <div className="section-stack" style={{ marginTop: '0.5rem' }}>
        <div className="grid-2">
          <div className="form-field">
            <label htmlFor="custom-choice-a" className="form-label">
              Choice A
            </label>
            <input
              id="custom-choice-a"
              type="text"
              maxLength={200}
              className="form-input"
              value={choiceA}
              onChange={(e) => onChangeA(e.target.value)}
              placeholder="e.g. Walk to school at 08:00"
            />
          </div>
          <div className="form-field">
            <label htmlFor="custom-choice-b" className="form-label">
              Choice B
            </label>
            <input
              id="custom-choice-b"
              type="text"
              maxLength={200}
              className="form-input"
              value={choiceB}
              onChange={(e) => onChangeB(e.target.value)}
              placeholder="e.g. School bus with N95 mask"
            />
          </div>
        </div>
        <div>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={loading || !choiceA.trim() || !choiceB.trim()}
            onClick={onSubmit}
          >
            Compare custom choices with AI
          </button>
        </div>
      </div>
    </details>
  );
}

function AiPlanResultCard({
  aiPlan,
  headingRef,
}: {
  aiPlan: AiPlanResponse;
  headingRef: RefObject<HTMLHeadingElement>;
}) {
  return (
    <article className="card">
      <h3 ref={headingRef} tabIndex={-1}>
        AI-personalised schedule &amp; tips
      </h3>
      <ul className="pill-list">
        {aiPlan.personalizedPlan.map((slot, idx) => (
          <li key={idx} className="alert-box alert-info">
            <div>
              <strong>
                {String(slot.hour).padStart(2, '0')}:00 — {slot.activity}
              </strong>
              <div>{slot.reasoning}</div>
              {slot.sustainableAlternative ? (
                <div className="muted">
                  Alternative: {slot.sustainableAlternative}
                </div>
              ) : null}
            </div>
          </li>
        ))}
      </ul>

      {aiPlan.whatIfComparison ? (
        <div className="card">
          <h4>Custom What-If Comparison</h4>
          <p>
            <strong>{aiPlan.whatIfComparison.choiceA.label}:</strong>{' '}
            {aiPlan.whatIfComparison.choiceA.estimatedExposure}
          </p>
          <p>
            <strong>{aiPlan.whatIfComparison.choiceB.label}:</strong>{' '}
            {aiPlan.whatIfComparison.choiceB.estimatedExposure}
          </p>
          <p>
            <strong>Recommendation:</strong>{' '}
            {aiPlan.whatIfComparison.recommendation}
          </p>
        </div>
      ) : null}

      <p className="muted">{aiPlan.disclaimer}</p>
    </article>
  );
}

function OfflineSummaryCard({ ruleOutput }: { ruleOutput: RuleEngineOutput }) {
  return (
    <article className="card">
      <h3>Deterministic household summary (always available offline)</h3>
      <ul className="pill-list">
        {ruleOutput.hourlyPlan
          .filter((_, idx) => idx % 3 === 0)
          .map((slot) => (
            <li key={slot.hour} className="alert-box alert-info">
              <div>
                <strong>{String(slot.hour).padStart(2, '0')}:00:</strong>{' '}
                {slot.recommendation}{' '}
                <span className="muted">({slot.reason})</span>
              </div>
            </li>
          ))}
      </ul>
    </article>
  );
}

/**
 * AI-personalised plan view with accessible loading states, focus management,
 * plain React text rendering (no HTML injection), and full rule-engine fallback.
 */
export function AiPlan({
  ruleOutput,
  aiPlan,
  fromCache,
  loading,
  error,
  onGenerate,
}: AiPlanProps) {
  const [choiceA, setChoiceA] = useState('');
  const [choiceB, setChoiceB] = useState('');
  const resultHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const errorBoxRef = useRef<HTMLDivElement | null>(null);
  const wasLoading = useRef(false);

  useEffect(() => {
    if (wasLoading.current && !loading) {
      if (aiPlan && resultHeadingRef.current) {
        resultHeadingRef.current.focus();
      } else if (error && errorBoxRef.current) {
        errorBoxRef.current.focus();
      }
    }
    wasLoading.current = loading;
  }, [loading, aiPlan, error]);

  const handleWhatIfAi = async (): Promise<void> => {
    if (!choiceA.trim() || !choiceB.trim()) return;
    await onGenerate({
      requestType: 'what_if',
      whatIfChoices: { choiceA: choiceA.trim(), choiceB: choiceB.trim() },
    });
  };

  return (
    <section className="section-stack" aria-labelledby="ai-plan-heading">
      <div className="card">
        <h2 id="ai-plan-heading">Personalised household plan</h2>
        <p className="muted">
          Your deterministic rule-engine plan is ready right below. Optionally
          ask Gemini AI to rephrase and tailor extra ideas for your family.
        </p>

        <div className="row-between">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onGenerate({ requestType: 'full_plan' })}
            disabled={loading}
          >
            {loading
              ? 'Generating personalised plan…'
              : 'Personalise today’s plan with AI'}
          </button>
          {fromCache && aiPlan ? (
            <span className="muted">
              Served from 15-min cache (0 extra quota used)
            </span>
          ) : null}
        </div>

        <CustomWhatIfForm
          choiceA={choiceA}
          choiceB={choiceB}
          loading={loading}
          onChangeA={setChoiceA}
          onChangeB={setChoiceB}
          onSubmit={handleWhatIfAi}
        />
      </div>

      <div aria-live="polite">
        {loading ? (
          <Skeleton label="Generating personalised AI plan…" lines={4} />
        ) : null}
      </div>

      {error ? (
        <div ref={errorBoxRef} tabIndex={-1}>
          <ErrorMessage
            title="AI unavailable — showing rule-engine plan"
            message={error}
            onRetry={() => onGenerate({ requestType: 'full_plan' })}
          />
        </div>
      ) : null}

      {aiPlan ? (
        <AiPlanResultCard aiPlan={aiPlan} headingRef={resultHeadingRef} />
      ) : (
        <OfflineSummaryCard ruleOutput={ruleOutput} />
      )}
    </section>
  );
}
