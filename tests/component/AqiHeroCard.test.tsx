import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AqiHeroCard } from '../../src/components/dashboard/AqiHeroCard';
import { PollutantGrid } from '../../src/components/dashboard/PollutantGrid';
import type { AirQualityFetchResult } from '../../src/data/index';
import { expectNoAxeViolationsInLightAndDark } from '../helpers/axe';

const sampleResult: AirQualityFetchResult = {
  source: 'network',
  stale: false,
  data: {
    latitude: 28.61,
    longitude: 77.21,
    current: {
      time: '2026-11-27T09:00',
      us_aqi: 205,
      pm2_5: 150,
      pm10: 210,
      nitrogen_dioxide: 60,
      ozone: 25,
    },
    hourly: {
      time: ['2026-11-27T09:00'],
      us_aqi: [205],
      pm2_5: [150],
      pm10: [210],
      nitrogen_dioxide: [60],
      ozone: [25],
    },
    fetchedAt: Date.now(),
  },
};

describe('AqiHeroCard & PollutantGrid', () => {
  it('labels both US EPA AQI and approximate CPCB NAQI with icons and member alerts', () => {
    render(
      <AqiHeroCard
        city="Delhi"
        aqResult={sampleResult}
        memberAlerts={[
          {
            memberName: 'Asha',
            severity: 'danger',
            alert: 'Stay indoors in a filtered room.',
          },
        ]}
        onRefresh={vi.fn()}
      />,
    );

    expect(screen.getByText('US EPA AQI')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Indian CPCB NAQI (approximate, based on PM2.5, PM10, NO2, O3 only)',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('205')).toBeInTheDocument();
    expect(screen.getByText(/Very Unhealthy \(201–300\)/)).toBeInTheDocument();
    expect(screen.getByText(/Asha:/)).toBeInTheDocument();
  });

  it('shows offline snapshot warning when stale is true', () => {
    render(
      <AqiHeroCard
        city="Delhi"
        aqResult={{ ...sampleResult, source: 'offline-snapshot', stale: true }}
        memberAlerts={[]}
        onRefresh={vi.fn()}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('last saved snapshot');
  });

  it('has zero axe violations in light and dark mode', async () => {
    await expectNoAxeViolationsInLightAndDark(
      <div>
        <AqiHeroCard
          city="Delhi"
          aqResult={sampleResult}
          memberAlerts={[
            {
              memberName: 'Asha',
              severity: 'warning',
              alert: 'Keep inhaler ready',
            },
          ]}
          onRefresh={vi.fn()}
        />
        <PollutantGrid current={sampleResult.data.current} />
      </div>,
    );
  });
});
