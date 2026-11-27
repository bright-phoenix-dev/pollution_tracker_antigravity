import { useCallback, useEffect, useRef, useState } from 'react';
import { savePlanHistory } from '../data/index.js';
import type {
  AiPlanResponse,
  AirQualityData,
  Profile,
  RuleEngineOutput,
} from '../schemas/index.js';
import { requestAiPlan } from '../services/index.js';

/** State and trigger for generating an optional AI-personalised plan. */
export interface UseAiPlanResult {
  aiPlan: AiPlanResponse | null;
  fromCache: boolean;
  loading: boolean;
  error: string | null;
  generate: (options?: {
    requestType?: 'full_plan' | 'what_if';
    whatIfChoices?: { choiceA: string; choiceB: string };
    forceRefresh?: boolean;
  }) => Promise<void>;
  reset: () => void;
}

/**
 * Trigger at most one AI plan generation call at a time and persist successful
 * plans to IndexedDB history. Falls back cleanly on errors.
 */
export function useAiPlan(
  profile: Profile | null,
  airQuality: AirQualityData | null,
  ruleOutput: RuleEngineOutput | null,
): UseAiPlanResult {
  const [aiPlan, setAiPlan] = useState<AiPlanResponse | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const generate = useCallback(
    async (
      options: {
        requestType?: 'full_plan' | 'what_if';
        whatIfChoices?: { choiceA: string; choiceB: string };
        forceRefresh?: boolean;
      } = {},
    ): Promise<void> => {
      if (!profile || !airQuality || !ruleOutput) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError(null);

      const res = await requestAiPlan(
        {
          profile,
          airQuality,
          ruleEngineOutput: ruleOutput,
          requestType: options.requestType ?? 'full_plan',
          whatIfChoices: options.whatIfChoices,
        },
        {
          forceRefresh: options.forceRefresh,
          signal: controller.signal,
        },
      );

      if (controller.signal.aborted) return;

      if (res.ok) {
        setAiPlan(res.plan);
        setFromCache(res.fromCache);
        setError(null);
        setLoading(false);

        const id =
          typeof crypto !== 'undefined' &&
          typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `plan-${Date.now()}`;
        await savePlanHistory({
          id,
          createdAt: new Date().toISOString(),
          city: profile.city,
          usAqi: Math.round(airQuality.current.us_aqi),
          category: ruleOutput.category,
          ruleOutput,
          aiPlan: res.plan,
        });
      } else {
        setError(res.error.message);
        setLoading(false);
      }
    },
    [profile, airQuality, ruleOutput],
  );

  const reset = useCallback(() => {
    setAiPlan(null);
    setFromCache(false);
    setError(null);
  }, []);

  return { aiPlan, fromCache, loading, error, generate, reset };
}
