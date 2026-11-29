# Clear Air

**A GenAI-powered urban air quality assistant helping families and communities plan low-emission routines and cut daily smog exposure.**

- **Live URL:** https://pollution-tracker-antigravity.vercel.app
- **Repository:** https://github.com/bright-phoenix-dev/pollution_tracker_antigravity

---

## Problem Statement

Families and communities facing severe winter smog and urban air pollution often receive only raw AQI numbers without actionable guidance tailored to children, elderly relatives, pregnancy, or respiratory conditions. Clear Air translates live air quality forecasts into an hour-by-hour daily routine, budget-aware indoor air hacks, sustainable commute alternatives, and plain-language impact estimates—while working fully offline/without AI via a deterministic, unit-tested rule engine.

---

## Features (by Requirement)

- **Location-aware air quality:** City search via Open-Meteo Geocoding API and optional browser geolocation (rounded to 2 decimal places for privacy). Displays **US EPA AQI**, **Indian CPCB NAQI (approximate, based on PM2.5, PM10, NO2, O3 only)**, raw PM2.5, PM10, NO₂, O₃ against WHO 2021 guidelines, a 24-hour forecast, and per-household-member alerts.
- **Low-emission daily routine planner:** Deterministic hour-by-hour 24h schedule identifying cleaner afternoon dispersion windows for brief ventilation/errands and restricting outdoor play or cycling when AQI rises.
- **Indoor air quality hacks:** Budget-aware tips covering window/door gap sealing, HEPA placement & filter care, DIY Corsi-Rosenthal box fans with honest effectiveness caveats, explicit myth-checking that houseplants do not replace filtration, kitchen exhaust while cooking, avoiding incense/candles, and N95/FFP2 mask guidance.
- **Direct impact explanations:** Every estimate is displayed as `"About ..."` or an explicit `low–high` range with its documented formula and source.
- **"What-if" comparison:** Side-by-side comparison of daily choices (e.g., driving alone vs metro, opening windows at 07:00 vs 13:00, open windows vs sealed room + filtration).
- **Community & export view:** Print-friendly summary and neighbourhood action checklist (no waste/leaf burning, school-gate no-idling, carpooling).
- **AI personalisation with deterministic fallback:** Single Vercel serverless function (`api/generate.ts`) calls Gemini (`gemini-3.1-flash-lite` by default) to personalise plans. `AI_TIMEOUT_MS` (default `25000` ms, safely under `maxDuration: 30` in `vercel.json`) bounds upstream latency; timeouts return HTTP `504` (`"AI took too long. Your rule-based plan is shown below."`) while malformed model output returns `502`. If AI times out, fails, or hits quota, the deterministic rule-engine plan remains visible and fully usable.
- **Safety & privacy:** Non-medical-advice disclaimer, emergency/when-to-seek-care symptom note, on-device IndexedDB storage (Dexie), no user accounts, and a "clear all my data" reset.

---

## Tech Stack & Architecture

- **Frontend:** Vite 6 + React 18 + TypeScript (`strict`), React Router, Dexie (IndexedDB), Zod, Recharts (lazy-loaded forecast chart)
- **Serverless:** Single Vercel Node ESM function (`api/generate.ts`) using `@google/generative-ai`
- **External APIs:** Open-Meteo Air Quality & Geocoding APIs (free, no key), Google Gemini API (server-side only)
- **Quality & Testing:** Vitest, Testing Library, Playwright, ESLint (strict + `jsx-a11y`), Prettier, `axe-core`

```mermaid
flowchart LR
    Browser["Browser SPA\n(React 18 + Rule Engine)"] -->|City search & AQ forecast| OpenMeteo["Open-Meteo APIs\n(Geocoding + Air Quality)"]
    Browser -->|Profile, snapshots, history| IDB["IndexedDB\n(Dexie on-device)"]
    Browser -->|POST /api/generate| Serverless["Vercel Function\napi/generate.ts"]
    Serverless -->|Structured JSON| Gemini["Google Gemini API\n(server-side key)"]
```

---

## Setup, Environment Variables & Commands

### Local Setup

```bash
npm install
cp .env.example .env   # Put your GEMINI_API_KEY in .env at the repo root (never committed)
npm run dev
```

### Environment Variables

Place `.env` in the **project root** (`.gitignore` excludes it so keys are never committed).

| Variable                    | Required              | Default                 | Description                                                          |
| --------------------------- | --------------------- | ----------------------- | -------------------------------------------------------------------- |
| `GEMINI_API_KEY`            | Yes (for AI features) | —                       | Google AI Studio API key; read only in `api/generate.ts`             |
| `GEMINI_MODEL`              | No                    | `gemini-3.1-flash-lite` | Override Gemini model name (`src/shared/config.ts`)                  |
| `AI_TIMEOUT_MS`             | No                    | `25000`                 | Upstream Gemini timeout in ms (capped ≤28s, below `maxDuration: 30`) |
| `RATE_LIMIT_PER_IP`         | No                    | `10`                    | Max `/api/generate` requests per IP per window                       |
| `RATE_LIMIT_GLOBAL_PER_MIN` | No                    | `30`                    | Max `/api/generate` requests globally per window                     |
| `RATE_LIMIT_WINDOW_MS`      | No                    | `60000`                 | Sliding window duration in milliseconds                              |

### Commands & Measured Test Coverage

```bash
npm run typecheck      # npx tsc --noEmit
npm run lint           # ESLint (strict + jsx-a11y)
npm run format:check   # Prettier check
npm test               # Vitest unit, component & integration suite (25 files, 197 tests)
npm run test:coverage  # Vitest with v8 coverage across src/**/*.{ts,tsx} and api/**/*.ts
npm run build          # Type-check + Vite production bundle
```

Measured Vitest + v8 coverage (`npx vitest run --coverage`, `include: ['src/**/*.{ts,tsx}', 'api/**/*.ts']`):

- **Test suite:** 25 test files passed, 197 tests passed (no real Gemini API calls during tests; `api/` is covered via 15 mocked Gemini integration tests in `tests/integration/api-generate.test.ts` and `tests/integration/api-generate-branches.test.ts`).
- **All covered `src/` and `api/` files:** **97.48% statements / lines**, **87.44% branches**, **91.95% functions** — with **0 files under 80%** statements/lines (`ExportView.tsx` is the lowest at `86.66%`).
- **`api/` serverless modules:** `api/generate.ts` **100% statements / 100% branches**; `api/_lib/` (`request-validation.ts`, `gemini-client.ts`, `response-schema.ts`) **100% statements / 95.34% branches**.
- **Key `src/` directories:** `src/schemas` **100%**, `src/pages` **99.35%**, `src/logic` **98.64%**, `src/data` **97.2%**, `src/shared` **94.11%**, `src/hooks` **92.96%**, `src/services` **91.87%** statements/lines.

### Measured Lighthouse Audits

- **Live `/plan` (Delhi, user-measured; mode not specified):** **99 Performance / 100 Accessibility / 100 Best Practices / 91 SEO**.
- **Local `vite preview` `/today` (Incognito, mobile mode, 2 runs after CLS fix):** **100 Performance**, **CLS 0** (`FCP 0.8 s`, `LCP 1.7 s`, `TBT 0 ms`).

---

## Requirements Traceability

| Requirement                                                | Implementing Files                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Household profile & IndexedDB storage                      | `src/schemas/profile.ts`, `src/data/db.ts`                                                                                                                                                                                                                                                                                                                                                                                      |
| Location-aware AQ & geocoding + 15-min cache               | `src/data/geocoding-client.ts`, `src/data/air-quality-client.ts`, `src/data/cache.ts`                                                                                                                                                                                                                                                                                                                                           |
| US EPA AQI & approximate Indian CPCB NAQI                  | `src/logic/aqi.ts`, `src/logic/aqi-tables.ts`                                                                                                                                                                                                                                                                                                                                                                                   |
| Low-emission hour-by-hour routine & vulnerable alerts      | `src/logic/routine.ts`, `src/logic/member-alerts.ts`                                                                                                                                                                                                                                                                                                                                                                            |
| Budget-aware indoor hacks & myth checks                    | `src/logic/indoor.ts`                                                                                                                                                                                                                                                                                                                                                                                                           |
| Commute & sustainable alternatives                         | `src/logic/commute.ts`, `src/logic/constants.ts`                                                                                                                                                                                                                                                                                                                                                                                |
| Documented impact calculators & What-If engine             | `src/logic/impact.ts`, `src/logic/commute-impact.ts`, `src/logic/what-if.ts`                                                                                                                                                                                                                                                                                                                                                    |
| Serverless Gemini integration, validation, rate limit      | `api/generate.ts`, `api/_lib/request-validation.ts`, `api/_lib/gemini-client.ts`, `api/_lib/response-schema.ts`, `src/shared/gemini-prompt.ts`, `src/shared/rate-limiter.ts`, `src/shared/body-parser.ts`, `src/shared/errors.ts`, `src/shared/key-redaction.ts`                                                                                                                                                                |
| Client AI service with caching & fallback                  | `src/services/ai-service.ts`                                                                                                                                                                                                                                                                                                                                                                                                    |
| Security headers & CSP                                     | `vercel.json`                                                                                                                                                                                                                                                                                                                                                                                                                   |
| UI Shell, Theme Toggle, Privacy Clear Data, Footers        | `src/App.tsx`, `src/components/layout/AppShell.tsx`, `src/components/layout/TabBar.tsx`, `src/hooks/useTheme.ts`, `src/styles/global.css`, `src/styles/components.css`                                                                                                                                                                                                                                                          |
| Guided Onboarding (Location, Household, Lifestyle)         | `src/pages/OnboardingPage.tsx`, `src/components/onboarding/OnboardingWizard.tsx`, `src/components/onboarding/LocationStep.tsx`, `src/components/onboarding/HouseholdStep.tsx`, `src/components/onboarding/LifestyleStep.tsx`                                                                                                                                                                                                    |
| AQI Hero Card, Category Badges, Pollutants, Forecast Chart | `src/components/dashboard/AqiHeroCard.tsx`, `src/components/dashboard/CategoryBadge.tsx`, `src/components/dashboard/PollutantGrid.tsx`, `src/components/dashboard/ForecastChart.tsx`                                                                                                                                                                                                                                            |
| Today, Home, Move, Impact & Plan Tabs                      | `src/pages/TodayPage.tsx`, `src/components/today/RoutinePlan.tsx`, `src/pages/HomePage.tsx`, `src/components/home/IndoorHacks.tsx`, `src/pages/MovePage.tsx`, `src/components/move/CommuteAlternatives.tsx`, `src/pages/ImpactPage.tsx`, `src/components/impact/WhatIfComparison.tsx`, `src/components/impact/ImpactCard.tsx`, `src/pages/PlanPage.tsx`, `src/components/plan/AiPlan.tsx`, `src/components/plan/ExportView.tsx` |
| Community Summary & Action Checklist                       | `src/pages/CommunityPage.tsx`, `src/components/community/CommunityView.tsx`                                                                                                                                                                                                                                                                                                                                                     |
| Safety Disclaimers, Loading & Error States                 | `src/components/common/Disclaimer.tsx`, `src/components/common/ErrorMessage.tsx`, `src/components/common/ErrorBoundary.tsx`, `src/components/common/Skeleton.tsx`, `src/components/common/AccessibleIcon.tsx`                                                                                                                                                                                                                   |

---

## How the Impact Numbers Work

All numeric figures shown by Clear Air are **approximations** expressed as `"About ..."` or explicit `low–high` ranges. They are educational planning estimates, not clinical or regulatory measurements.

| Estimate                          | Formula                                              | Source & Assumptions                                                                                                                                                                                                                                                                                                                                                                                | Low / Central / High Range                                                                    |
| --------------------------------- | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| **Indoor / N95 PM2.5 avoided**    | `max(0, (R_base - R_int) × C_outdoor × h × 60 × BR)` | **US EPA Residential Air Cleaners (2018)** & **Exposure Factors Handbook (2011)**; adult light breathing `0.009–0.015 m³/min` (child `0.006–0.010`), open-window ratio `0.75–0.95`                                                                                                                                                                                                                  | Sealed windows `0.35–0.70`, HEPA `0.10–0.25`, DIY MERV-13 `0.18–0.40`, fitted N95 `0.05–0.15` |
| **Activity timing PM2.5 avoided** | `max(0, C_peak - C_clean) × h × 60 × BR`             | **WHO AQG (2021)** & **US EPA Exposure Factors Handbook**; rest `0.009–0.015`, exercise `0.030–0.050`, child `0.006–0.010 m³/min`                                                                                                                                                                                                                                                                   | Bounded directly by breathing rate variation                                                  |
| **Commute CO₂ saved**             | `(CO2_base - CO2_alt) × (2 × d_oneWay)`              | **India GHG Program (WRI India)**: car `0.11–0.18`, motorcycle `0.035–0.041`, bus `0.015–0.050`, metro `0.015–0.040 kg CO₂/pkm`; carpool = `car / (2.0–3.0 riders)`. _(UK/EU DEFRA factors differ.)_                                                                                                                                                                                                | Explicit `low–high` per mode & `2.0–3.0` carpool occupancy                                    |
| **Commute PM2.5 saved**           | `(PM_base - PM_alt) × (2 × d_oneWay)`                | **Rough fleet average** (exhaust + brake/tyre combined from **EMEP/EEA Guidebook**; India fleet values differ): car `0.010–0.045`, motorcycle `0.008–0.035`, bus `0.003–0.018`, metro `0 g/pkm`; carpool = `car / occupancy`                                                                                                                                                                        | Wide fleet range (`0.010–0.045 g/km` for cars)                                                |
| **Personal commute inhaled dose** | `((D_alt - D_base) / D_base) × 100`                  | **Cepeda et al., _The Lancet Public Health_ (2017)** median **inhaled dose** ratios vs active commute (`1.00`): car `0.19` (`0.16–0.22`), motorcycle `0.38`, metro/MMT `0.49`, bus `0.72`. Note: inhaled dose ≠ ambient concentration. **Illustrative assumptions:** `public_transport` (`0.61`) and `carpool` (`0.19`); `work_from_home` is outside Cepeda et al. and not computed via this ratio. | Active cycling is only recommended when `US EPA AQI <= 100`                                   |
| **Commute cost trade-off (INR)**  | `(Cost_alt - Cost_base) × (2 × d_oneWay)`            | **Illustrative assumption** in INR/km: car `₹7–₹11`, carpool `car / occupancy`, motorcycle `₹2–₹3`, bus `₹1–₹3.5`, metro `₹2–₹4.5`; **varies by city and fuel price**                                                                                                                                                                                                                               | Wide INR/km band; labelled city-dependent                                                     |

---

## Data Sources & Attribution

- **Air quality & geocoding data:** [Open-Meteo](https://open-meteo.com/) (licensed under **CC BY 4.0**).
- **Primary AQI scale:** **US EPA AQI** (0–500 scale, supplied by Open-Meteo `us_aqi`).
- **Secondary AQI estimate:** **Indian CPCB NAQI (approximate, based on PM2.5, PM10, NO2, O3 only)** computed from CPCB 2014 breakpoints.
- **Pollutant benchmarks:** **WHO Global Air Quality Guidelines (2021)** (PM2.5: 15 µg/m³, PM10: 45 µg/m³, NO₂: 25 µg/m³, O₃: 100 µg/m³).

---

## Honest Limitations

- **Not medical advice:** Clear Air provides general lifestyle guidance only and never diagnoses or treats medical conditions. Severe respiratory or cardiac symptoms require urgent medical care.
- **Hourly vs 24-hour CPCB caveat:** Official Indian CPCB NAQI requires 24-hour averages for PM2.5/PM10/NO₂ (8-hour for O₃) across up to 8 pollutants; Clear Air computes an approximate hourly equivalent from 4 pollutants (`PM2.5`, `PM10`, `NO2`, `O3`) only.
- **Modelled data, not ground monitors:** Open-Meteo provides atmospheric model forecasts (CAMS), which may differ from hyperlocal street-side monitoring stations.
- **In-memory rate limiting:** The rate limiter in `src/shared/rate-limiter.ts` stores sliding windows in process memory and resets whenever a serverless instance recycles or scales out.
- **AI availability & timeout fallback:** Free-tier Gemini quotas, upstream slowness, or outages may prevent AI personalisation from completing. `AI_TIMEOUT_MS` defaults to `25000` ms (with a `29000` ms client abort ceiling and `maxDuration: 30` in `vercel.json`), returning HTTP `504` (`"AI took too long. Your rule-based plan is shown below."`) on timeout and `502` on invalid JSON responses; in all fallback cases, the deterministic rule-engine plan remains visible.
