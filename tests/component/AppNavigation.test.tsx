import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { configure, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../src/App';
import { resetDbStateForTests, saveProfile } from '../../src/data/db';
import { aqCache, geocodeCache } from '../../src/data/cache';
import { clearAiCache } from '../../src/services/ai-service';

configure({ asyncUtilTimeout: 10_000 });

vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 600, height: 240 }}>{children}</div>
    ),
  };
});

const MOCK_AQ = {
  latitude: 28.65,
  longitude: 77.23,
  current: {
    time: '2026-11-29T09:00',
    us_aqi: 195,
    pm2_5: 130,
    pm10: 190,
    nitrogen_dioxide: 55,
    ozone: 24,
  },
  hourly: {
    time: Array.from(
      { length: 24 },
      (_, i) => `2026-11-29T${String(i).padStart(2, '0')}:00`,
    ),
    us_aqi: Array.from({ length: 24 }, (_, i) => (i === 13 ? 110 : 200)),
    pm2_5: Array.from({ length: 24 }, (_, i) => (i === 13 ? 42 : 140)),
    pm10: Array.from({ length: 24 }, () => 180),
    nitrogen_dioxide: Array.from({ length: 24 }, () => 50),
    ozone: Array.from({ length: 24 }, () => 24),
  },
};

const MOCK_AI = {
  personalizedPlan: [
    {
      hour: 13,
      activity: 'Short outdoor errand with mask',
      reasoning: 'Cleanest dispersion window today.',
      sustainableAlternative: 'Metro rail',
    },
  ],
  indoorTips: [
    {
      tip: 'Seal window gaps',
      effectiveness: 'Roughly 20-60% less indoor PM2.5.',
      budgetLevel: 'free',
    },
  ],
  communityActions: ['Do not burn dry leaves.'],
  disclaimer: 'General guidance only.',
};

describe('App full navigation & hooks integration', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(async () => {
    aqCache.clear();
    geocodeCache.clear();
    clearAiCache();
    resetDbStateForTests();
    window.history.pushState({}, '', '/');

    await saveProfile({
      id: '550e8400-e29b-41d4-a716-446655440001',
      city: 'Delhi',
      latitude: 28.65,
      longitude: 77.23,
      members: [
        {
          id: '550e8400-e29b-41d4-a716-446655440000',
          name: 'Asha',
          ageGroup: 'child',
          conditions: ['asthma'],
        },
      ],
      commuteMode: 'car',
      homeType: 'apartment',
      hasPurifier: false,
      budget: 'low',
      createdAt: '2026-11-29T09:00:00Z',
      updatedAt: '2026-11-29T09:00:00Z',
    });

    globalThis.fetch = vi
      .fn()
      .mockImplementation((input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('air-quality-api.open-meteo.com')) {
          return Promise.resolve(
            new Response(JSON.stringify(MOCK_AQ), { status: 200 }),
          );
        }
        if (url.includes('/api/generate')) {
          return Promise.resolve(
            new Response(JSON.stringify(MOCK_AI), { status: 200 }),
          );
        }
        return Promise.resolve(new Response('{}', { status: 404 }));
      });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('loads saved profile, fetches AQ, navigates all 6 tabs, toggles theme, and clears data', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(
      await screen.findByRole('heading', {
        name: /Current Air Quality in Delhi/i,
      }),
    ).toBeInTheDocument();

    // ForecastChart lazy chunk loads
    expect(
      await screen.findByRole('heading', { name: /24-hour forecast/i }),
    ).toBeInTheDocument();

    // Navigate through Home, Move, Impact, Plan, Community
    await user.click(screen.getByRole('link', { name: 'Home' }));
    expect(
      await screen.findByRole('heading', { name: /Indoor air quality hacks/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Move' }));
    expect(
      await screen.findByRole('heading', {
        name: /Low-emission commute/i,
      }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Impact' }));
    expect(
      await screen.findByRole('heading', {
        name: /What-if side-by-side comparison/i,
      }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Plan' }));
    await user.click(
      await screen.findByRole('button', {
        name: /Personalise today’s plan with AI/i,
      }),
    );
    expect(
      await screen.findByText(/Short outdoor errand with mask/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Community' }));
    expect(
      await screen.findByRole('heading', {
        name: /Community & Neighbourhood Summary/i,
      }),
    ).toBeInTheDocument();

    // Theme toggle
    await user.click(
      screen.getByRole('button', { name: /Switch to dark mode/i }),
    );
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    // Clear all my data returns to Onboarding
    await user.click(
      screen.getByRole('button', { name: /Clear all my data/i }),
    );
    await user.click(screen.getByRole('button', { name: /Confirm delete/i }));

    await waitFor(() =>
      expect(
        screen.getByRole('heading', {
          name: /Set up your Clear Air household profile/i,
        }),
      ).toBeInTheDocument(),
    );
  }, 25_000);

  it('recovers from Open-Meteo error via Try again and saves edited profile through OnboardingPage', async () => {
    let aqFailOnce = true;
    globalThis.fetch = vi
      .fn()
      .mockImplementation((input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('air-quality-api.open-meteo.com')) {
          if (aqFailOnce) {
            aqFailOnce = false;
            return Promise.reject(new Error('Network offline'));
          }
          return Promise.resolve(
            new Response(JSON.stringify(MOCK_AQ), { status: 200 }),
          );
        }
        return Promise.resolve(new Response('{}', { status: 404 }));
      });

    const user = userEvent.setup();
    render(<App />);

    expect(
      await screen.findByText(/Air quality data unavailable/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Try again/i }));

    expect(
      await screen.findByRole('heading', {
        name: /Current Air Quality in Delhi/i,
      }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /Edit profile/i }));
    expect(
      await screen.findByRole('heading', {
        name: /Set up your Clear Air household profile/i,
      }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(
      screen.getByRole('button', { name: /Save & view air quality/i }),
    );

    expect(
      await screen.findByRole('heading', {
        name: /Current Air Quality in Delhi/i,
      }),
    ).toBeInTheDocument();
  }, 25_000);
});
