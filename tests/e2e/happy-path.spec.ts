import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const MOCK_GEOCODING = {
  results: [
    {
      id: 1273294,
      name: 'Delhi',
      latitude: 28.65,
      longitude: 77.23,
      country: 'India',
      admin1: 'Delhi',
    },
  ],
};

const MOCK_AQ = {
  latitude: 28.65,
  longitude: 77.23,
  current: {
    time: '2026-11-27T09:00',
    us_aqi: 205,
    pm2_5: 150,
    pm10: 210,
    nitrogen_dioxide: 60,
    ozone: 25,
  },
  hourly: {
    time: Array.from(
      { length: 24 },
      (_, i) => `2026-11-27T${String(i).padStart(2, '0')}:00`,
    ),
    us_aqi: Array.from({ length: 24 }, (_, i) => (i === 13 ? 115 : 210)),
    pm2_5: Array.from({ length: 24 }, (_, i) => (i === 13 ? 48 : 155)),
    pm10: Array.from({ length: 24 }, () => 200),
    nitrogen_dioxide: Array.from({ length: 24 }, () => 55),
    ozone: Array.from({ length: 24 }, () => 25),
  },
};

const MOCK_AI_PLAN = {
  personalizedPlan: [
    {
      hour: 13,
      activity: 'Brief 10-min cross-ventilation if indoor air feels stale',
      reasoning: '13:00 is the cleanest dispersion window today.',
      sustainableAlternative: 'Take Metro with fitted N95 for errands.',
    },
  ],
  indoorTips: [
    {
      tip: 'Seal window gaps during morning and night inversion peaks.',
      effectiveness: 'Roughly 20-60% lower indoor PM2.5 vs open windows.',
      budgetLevel: 'free',
    },
  ],
  communityActions: ['Keep engines off while waiting at school gates.'],
  disclaimer: 'General guidance only, not medical advice.',
};

async function checkAxeLightAndDark(
  page: import('@playwright/test').Page,
  screenName: string,
) {
  for (const mode of ['light', 'dark'] as const) {
    const currentAttr = await page.evaluate(() =>
      document.documentElement.getAttribute('data-theme'),
    );
    if (currentAttr !== mode) {
      await page
        .getByRole('button', { name: /Switch to (dark|light) mode/i })
        .click();
    }
    const results = await new AxeBuilder({ page }).analyze();
    expect(
      results.violations,
      `${screenName} (${mode}) axe violations: ${JSON.stringify(results.violations)}`,
    ).toEqual([]);
  }
}

test('full happy path, CSP compliance, mobile 375px layout, and light/dark axe audit', async ({
  page,
}) => {
  // Full happy-path flow plus light and dark axe audits runs ~1 min locally
  test.setTimeout(120_000);
  const cspErrors: string[] = [];
  page.on('console', (msg) => {
    if (
      msg.type() === 'error' &&
      /Refused to|Content Security Policy/i.test(msg.text())
    ) {
      cspErrors.push(msg.text());
    }
  });

  await page.route('https://geocoding-api.open-meteo.com/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(MOCK_GEOCODING),
    }),
  );

  await page.route('https://air-quality-api.open-meteo.com/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(MOCK_AQ),
    }),
  );

  await page.route('**/api/generate', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(MOCK_AI_PLAN),
    }),
  );

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');

  // Onboarding Step 1
  await expect(
    page.getByRole('heading', { name: /Set up your Clear Air/i }),
  ).toBeVisible();
  await checkAxeLightAndDark(page, 'Onboarding');

  await page.getByLabel('Search city').fill('Delhi');
  await page.getByRole('button', { name: /Delhi/i }).first().click();
  await page.getByRole('button', { name: 'Continue' }).click();

  // Step 2 & Step 3
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /Save & view air quality/i }).click();

  // Today Dashboard
  await expect(
    page.getByRole('heading', { name: /Current Air Quality in Delhi/i }),
  ).toBeVisible();
  await expect(page.getByText('US EPA AQI', { exact: true })).toBeVisible();
  await expect(
    page.getByText(/Indian CPCB NAQI \(approximate/i).first(),
  ).toBeVisible();

  // Check zero horizontal scroll at 375px
  const hasOverflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );
  expect(hasOverflow).toBe(false);
  await checkAxeLightAndDark(page, 'Today');

  // Visit Home, Move, Impact, Plan, Community tabs
  for (const tabName of ['Home', 'Move', 'Impact', 'Plan', 'Community']) {
    await page.getByRole('link', { name: tabName }).click();
    await checkAxeLightAndDark(page, tabName);
  }

  // Generate mocked AI plan on Plan tab
  await page.getByRole('link', { name: 'Plan' }).click();
  await page
    .getByRole('button', { name: /Personalise today’s plan with AI/i })
    .click();
  await expect(page.getByText(/Brief 10-min cross-ventilation/i)).toBeVisible();

  expect(cspErrors).toEqual([]);
});
