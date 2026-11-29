import { lazy, Suspense, useMemo } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  DashboardSkeleton,
  ErrorBoundary,
  ErrorMessage,
  OnboardingSkeleton,
  TodaySectionSkeleton,
} from './components/common/index.js';
import { AqiHeroCard } from './components/dashboard/index.js';
import { AppShell } from './components/layout/index.js';
import {
  useAiPlan,
  useAirQuality,
  useProfile,
  useTheme,
} from './hooks/index.js';
import { generateRuleEngineOutput } from './logic/index.js';

const OnboardingPage = lazy(() => import('./pages/OnboardingPage.js'));
const TodayPage = lazy(() => import('./pages/TodayPage.js'));
const HomePage = lazy(() => import('./pages/HomePage.js'));
const MovePage = lazy(() => import('./pages/MovePage.js'));
const ImpactPage = lazy(() => import('./pages/ImpactPage.js'));
const PlanPage = lazy(() => import('./pages/PlanPage.js'));
const CommunityPage = lazy(() => import('./pages/CommunityPage.js'));

function AppContent() {
  const { theme, toggleTheme } = useTheme();
  const {
    profile,
    loading: profileLoading,
    hasProfileHint,
    error: profileError,
    storageFallback,
    updateProfile,
    clearAllData,
  } = useProfile();

  const aq = useAirQuality(profile?.latitude, profile?.longitude);

  const ruleOutput = useMemo(() => {
    if (!profile || !aq.result) return null;
    return generateRuleEngineOutput(profile, aq.result.data);
  }, [profile, aq.result]);

  const ai = useAiPlan(profile, aq.result?.data ?? null, ruleOutput);

  const handleClearData = async (): Promise<void> => {
    await clearAllData();
    ai.reset();
  };

  if (profileLoading) {
    return (
      <AppShell
        theme={theme}
        onToggleTheme={toggleTheme}
        hasProfile={hasProfileHint}
      >
        {hasProfileHint ? (
          <DashboardSkeleton label="Loading saved household profile…" />
        ) : (
          <OnboardingSkeleton label="Loading saved household profile…" />
        )}
      </AppShell>
    );
  }

  const routeFallback = profile ? (
    <DashboardSkeleton label="Loading section…" />
  ) : (
    <OnboardingSkeleton label="Loading section…" />
  );

  return (
    <AppShell
      city={profile?.city}
      theme={theme}
      onToggleTheme={toggleTheme}
      onClearData={handleClearData}
      hasProfile={Boolean(profile)}
    >
      {storageFallback ? (
        <ErrorMessage
          title="Temporary storage mode"
          message="IndexedDB is unavailable in this browser session; your profile is held in memory for this visit."
        />
      ) : null}

      {profileError ? (
        <ErrorMessage title="Profile error" message={profileError} />
      ) : null}

      <Suspense fallback={routeFallback}>
        <Routes>
          <Route
            path="/onboarding"
            element={
              <OnboardingPage initialProfile={profile} onSave={updateProfile} />
            }
          />

          {!profile ? (
            <Route path="*" element={<Navigate to="/onboarding" replace />} />
          ) : aq.loading && !aq.result ? (
            <Route
              path="*"
              element={
                <DashboardSkeleton label="Fetching Open-Meteo air quality…" />
              }
            />
          ) : aq.error && !aq.result ? (
            <Route
              path="*"
              element={
                <ErrorMessage
                  title="Air quality data unavailable"
                  message={`${aq.error} Please check your connection and try again.`}
                  onRetry={() => aq.refresh(true)}
                />
              }
            />
          ) : aq.result && ruleOutput ? (
            <>
              <Route
                path="/today"
                element={
                  <div className="section-stack">
                    <AqiHeroCard
                      city={profile.city}
                      aqResult={aq.result}
                      memberAlerts={ruleOutput.memberAlerts}
                      onRefresh={() => aq.refresh(true)}
                      refreshing={aq.loading}
                    />
                    <Suspense fallback={<TodaySectionSkeleton />}>
                      <TodayPage
                        airQuality={aq.result.data}
                        ruleOutput={ruleOutput}
                      />
                    </Suspense>
                  </div>
                }
              />
              <Route
                path="/home"
                element={
                  <div className="section-stack">
                    <AqiHeroCard
                      city={profile.city}
                      aqResult={aq.result}
                      memberAlerts={ruleOutput.memberAlerts}
                      onRefresh={() => aq.refresh(true)}
                      refreshing={aq.loading}
                    />
                    <HomePage ruleOutput={ruleOutput} />
                  </div>
                }
              />
              <Route
                path="/move"
                element={
                  <div className="section-stack">
                    <AqiHeroCard
                      city={profile.city}
                      aqResult={aq.result}
                      memberAlerts={ruleOutput.memberAlerts}
                      onRefresh={() => aq.refresh(true)}
                      refreshing={aq.loading}
                    />
                    <MovePage ruleOutput={ruleOutput} />
                  </div>
                }
              />
              <Route
                path="/impact"
                element={
                  <div className="section-stack">
                    <AqiHeroCard
                      city={profile.city}
                      aqResult={aq.result}
                      memberAlerts={ruleOutput.memberAlerts}
                      onRefresh={() => aq.refresh(true)}
                      refreshing={aq.loading}
                    />
                    <ImpactPage profile={profile} airQuality={aq.result.data} />
                  </div>
                }
              />
              <Route
                path="/plan"
                element={
                  <div className="section-stack">
                    <AqiHeroCard
                      city={profile.city}
                      aqResult={aq.result}
                      memberAlerts={ruleOutput.memberAlerts}
                      onRefresh={() => aq.refresh(true)}
                      refreshing={aq.loading}
                    />
                    <PlanPage
                      profile={profile}
                      airQuality={aq.result.data}
                      ruleOutput={ruleOutput}
                      ai={ai}
                    />
                  </div>
                }
              />
              <Route
                path="/community"
                element={
                  <div className="section-stack">
                    <AqiHeroCard
                      city={profile.city}
                      aqResult={aq.result}
                      memberAlerts={ruleOutput.memberAlerts}
                      onRefresh={() => aq.refresh(true)}
                      refreshing={aq.loading}
                    />
                    <CommunityPage
                      profile={profile}
                      airQuality={aq.result.data}
                      ruleOutput={ruleOutput}
                      aiPlan={ai.aiPlan}
                    />
                  </div>
                }
              />
              <Route path="*" element={<Navigate to="/today" replace />} />
            </>
          ) : (
            <Route
              path="*"
              element={<DashboardSkeleton label="Preparing dashboard…" />}
            />
          )}
        </Routes>
      </Suspense>
    </AppShell>
  );
}

/** Root Clear Air single-page application. */
export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppContent />
      </BrowserRouter>
    </ErrorBoundary>
  );
}
