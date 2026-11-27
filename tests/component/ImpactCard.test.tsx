import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ImpactCard } from '../../src/components/impact/ImpactCard';
import { WhatIfComparison } from '../../src/components/impact/WhatIfComparison';
import type { AirQualityData } from '../../src/schemas/index';
import { expectNoAxeViolationsInLightAndDark } from '../helpers/axe';

const sampleAq: AirQualityData = {
  latitude: 28.61,
  longitude: 77.21,
  current: {
    time: '2026-11-27T09:00',
    us_aqi: 190,
    pm2_5: 135,
    pm10: 200,
    nitrogen_dioxide: 55,
    ozone: 25,
  },
  hourly: {
    time: Array.from(
      { length: 24 },
      (_, i) => `2026-11-27T${String(i).padStart(2, '0')}:00`,
    ),
    us_aqi: Array.from({ length: 24 }, (_, i) => (i === 13 ? 110 : 200)),
    pm2_5: Array.from({ length: 24 }, (_, i) => (i === 13 ? 45 : 150)),
    pm10: Array.from({ length: 24 }, () => 180),
    nitrogen_dioxide: Array.from({ length: 24 }, () => 50),
    ozone: Array.from({ length: 24 }, () => 25),
  },
  fetchedAt: Date.now(),
};

describe('ImpactCard & WhatIfComparison', () => {
  it('renders estimate range, source, and interactive What-If selector', async () => {
    const user = userEvent.setup();
    render(
      <div>
        <ImpactCard
          title="Sealing room + HEPA purifier"
          estimateSummary="About 300–500 µg PM2.5 avoided"
          formula="avoided = (0.85 - 0.15) × 135 × 8 × 60 × 0.012"
          assumptions="Adult light breathing"
          source="US EPA Residential Air Cleaners (2018)"
          uncertaintyRange="300–500 µg"
        />
        <WhatIfComparison airQuality={sampleAq} hasPurifier={false} />
      </div>,
    );

    expect(
      screen.getByText(/Estimate, based on US EPA Residential Air Cleaners/),
    ).toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText('Choose a comparison'),
      'ventilate_7am_vs_1pm',
    );
    expect(screen.getByText(/Open windows at 13:00/)).toBeInTheDocument();
  });

  it('has zero axe violations in light and dark mode', async () => {
    await expectNoAxeViolationsInLightAndDark(
      <div>
        <ImpactCard
          title="Test impact"
          estimateSummary="About 100–200 µg avoided"
          formula="x = y"
          assumptions="Assumes light breathing"
          source="WHO (2021)"
          uncertaintyRange="100–200 µg"
        />
        <WhatIfComparison airQuality={sampleAq} hasPurifier={true} />
      </div>,
    );
  });
});
