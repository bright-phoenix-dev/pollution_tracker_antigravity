import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AiPlan } from '../../src/components/plan/AiPlan';
import { ExportView } from '../../src/components/plan/ExportView';
import { CommunityView } from '../../src/components/community/CommunityView';
import type {
  AirQualityData,
  Profile,
  RuleEngineOutput,
} from '../../src/schemas/index';
import { expectNoAxeViolationsInLightAndDark } from '../helpers/axe';

const profile: Profile = {
  id: '550e8400-e29b-41d4-a716-446655440001',
  city: 'Delhi',
  latitude: 28.61,
  longitude: 77.21,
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
  createdAt: '2026-11-27T09:00:00Z',
  updatedAt: '2026-11-27T09:00:00Z',
};

const aq: AirQualityData = {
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
};

const ruleOutput: RuleEngineOutput = {
  category: 'very_unhealthy',
  hourlyPlan: [
    {
      hour: 9,
      recommendation: 'Stay indoors',
      reason: 'US EPA AQI 205',
      safeForOutdoor: false,
      ventilationOk: false,
    },
  ],
  indoorHacks: [
    {
      action: 'Seal window gaps',
      impact: 'Roughly 20–60% lower indoor PM2.5',
      source: 'US EPA (2018)',
      budgetLevel: 'free',
    },
  ],
  commuteAlternatives: [],
  memberAlerts: [
    { memberName: 'Asha', severity: 'danger', alert: 'Keep indoors' },
  ],
  emergencyNote: 'Seek urgent medical care if severe symptoms appear.',
};

describe('AiPlan, ExportView & CommunityView', () => {
  it('renders deterministic fallback when AI fails and updates community checklist', async () => {
    const user = userEvent.setup();
    render(
      <div>
        <AiPlan
          ruleOutput={ruleOutput}
          aiPlan={null}
          fromCache={false}
          loading={false}
          error="AI usage limit reached."
          onGenerate={vi.fn().mockResolvedValue(undefined)}
        />
        <ExportView
          profile={profile}
          airQuality={aq}
          ruleOutput={ruleOutput}
          aiPlan={null}
        />
        <CommunityView
          profile={profile}
          airQuality={aq}
          ruleOutput={ruleOutput}
        />
      </div>,
    );

    expect(
      screen.getByText(/AI unavailable — showing rule-engine plan/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Deterministic household summary/),
    ).toBeInTheDocument();

    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes.length).toBeGreaterThan(0);
    if (checkboxes[0]) {
      await user.click(checkboxes[0]);
      expect(screen.getByText(/1\/5 ticked/)).toBeInTheDocument();
    }
  });

  it('displays 504 timeout notice while keeping rule-engine summary visible', () => {
    render(
      <AiPlan
        ruleOutput={ruleOutput}
        aiPlan={null}
        fromCache={false}
        loading={false}
        error="AI took too long. Your rule-based plan is shown below."
        onGenerate={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    expect(
      screen.getByText(
        /AI took too long\. Your rule-based plan is shown below\./,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Deterministic household summary/),
    ).toBeInTheDocument();
  });

  it('has zero axe violations in light and dark mode', async () => {
    await expectNoAxeViolationsInLightAndDark(
      <div>
        <AiPlan
          ruleOutput={ruleOutput}
          aiPlan={null}
          fromCache={false}
          loading={false}
          error={null}
          onGenerate={vi.fn().mockResolvedValue(undefined)}
        />
        <CommunityView
          profile={profile}
          airQuality={aq}
          ruleOutput={ruleOutput}
        />
      </div>,
    );
  });
});
