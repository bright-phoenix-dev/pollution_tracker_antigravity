import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RoutinePlan } from '../../src/components/today/RoutinePlan';
import { IndoorHacks } from '../../src/components/home/IndoorHacks';
import { CommuteAlternatives } from '../../src/components/move/CommuteAlternatives';
import { expectNoAxeViolationsInLightAndDark } from '../helpers/axe';

describe('Today, Home, and Move views', () => {
  const slots = [
    {
      hour: 7,
      recommendation: 'Keep windows closed during morning smog.',
      reason: 'US EPA AQI 210 (Very Unhealthy), PM2.5 150.0 µg/m³.',
      safeForOutdoor: false,
      ventilationOk: false,
    },
    {
      hour: 13,
      recommendation: 'Cleanest daytime window for brief errands.',
      reason: 'US EPA AQI 95 (Moderate), PM2.5 32.0 µg/m³.',
      safeForOutdoor: true,
      ventilationOk: true,
    },
  ];

  const hacks = [
    {
      action: 'Seal door/window gaps with damp towels.',
      impact: 'Estimate: roughly 20–60% indoor PM2.5 reduction.',
      source: 'US EPA Residential Air Cleaners (2018)',
      budgetLevel: 'free' as const,
    },
  ];

  const alts = [
    {
      mode: 'Metro Rail (MRTS)',
      emissionsSaved: 'About 2.1–2.8 kg CO₂ saved per 20 km round trip.',
      exposureChange: 'About 158% higher inhaled dose vs closed car.',
      formula: 'CO2 saved = (0.145 - 0.025) × 20 km',
      assumptions: 'Assumes 20 km round trip.',
      costTradeoff:
        'About ₹120 saved per round trip (varies by city and fuel price).',
    },
  ];

  it('renders routine table, indoor hacks, and commute alternatives', () => {
    render(
      <div>
        <RoutinePlan hourlyPlan={slots} />
        <IndoorHacks hacks={hacks} />
        <CommuteAlternatives alternatives={alts} />
      </div>,
    );

    expect(screen.getByText('07:00')).toBeInTheDocument();
    expect(screen.getAllByText('13:00').length).toBeGreaterThan(0);
    expect(screen.getByText(/Seal door\/window gaps/)).toBeInTheDocument();
    expect(screen.getByText('Metro Rail (MRTS)')).toBeInTheDocument();
  });

  it('has zero axe violations in light and dark mode', async () => {
    await expectNoAxeViolationsInLightAndDark(
      <div>
        <RoutinePlan hourlyPlan={slots} />
        <IndoorHacks hacks={hacks} />
        <CommuteAlternatives alternatives={alts} />
      </div>,
    );
  });
});
