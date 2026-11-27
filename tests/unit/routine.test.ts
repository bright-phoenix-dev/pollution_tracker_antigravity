import { describe, it, expect } from 'vitest';
import {
  buildHourlyRoutine,
  generateRuleEngineOutput,
} from '../../src/logic/routine';
import { buildMemberAlerts } from '../../src/logic/member-alerts';
import type {
  AirQualityData,
  FamilyMember,
  Profile,
} from '../../src/schemas/index';

function makeAq(
  usAqi: number,
  pm25 = 50,
  customHourly?: number[],
): AirQualityData {
  return {
    latitude: 28.61,
    longitude: 77.21,
    current: {
      time: '2026-11-27T09:00',
      us_aqi: usAqi,
      pm2_5: pm25,
      pm10: pm25 * 1.4,
      nitrogen_dioxide: 40,
      ozone: 25,
    },
    hourly: {
      time: Array.from(
        { length: 24 },
        (_, i) => `2026-11-27T${String(i).padStart(2, '0')}:00`,
      ),
      us_aqi: customHourly ?? Array.from({ length: 24 }, () => usAqi),
      pm2_5: Array.from({ length: 24 }, () => pm25),
      pm10: Array.from({ length: 24 }, () => pm25 * 1.4),
      nitrogen_dioxide: Array.from({ length: 24 }, () => 40),
      ozone: Array.from({ length: 24 }, () => 25),
    },
    fetchedAt: Date.now(),
  };
}

const baseProfile: Profile = {
  id: '550e8400-e29b-41d4-a716-446655440001',
  city: 'Delhi',
  latitude: 28.61,
  longitude: 77.21,
  members: [
    {
      id: '550e8400-e29b-41d4-a716-446655440000',
      name: 'Arjun',
      ageGroup: 'adult',
      conditions: ['none'],
    },
  ],
  commuteMode: 'car',
  homeType: 'apartment',
  hasPurifier: false,
  budget: 'medium',
  createdAt: '2026-11-27T09:00:00Z',
  updatedAt: '2026-11-27T09:00:00Z',
};

describe('generateRuleEngineOutput per AQI category', () => {
  it.each([
    [30, 'good', true, false],
    [80, 'moderate', true, false],
    [130, 'unhealthy_sensitive', false, false],
    [175, 'unhealthy', false, true],
    [250, 'very_unhealthy', false, true],
    [380, 'hazardous', false, true],
  ] as const)(
    'produces valid routine for AQI %i (%s)',
    (aqi, expectedCategory, expectedMiddayOutdoor, expectsEmergency) => {
      const out = generateRuleEngineOutput(baseProfile, makeAq(aqi));
      expect(out.category).toBe(expectedCategory);
      expect(out.hourlyPlan).toHaveLength(24);
      expect(out.hourlyPlan[2]?.safeForOutdoor).toBe(expectedMiddayOutdoor);
      expect(out.indoorHacks.length).toBeGreaterThan(0);
      expect(out.commuteAlternatives.length).toBeGreaterThan(0);
      if (expectsEmergency) {
        expect(out.emergencyNote).toBeTruthy();
      } else {
        expect(out.emergencyNote).toBeUndefined();
      }
    },
  );

  it('picks afternoon cleanest hours for ventilation on mixed USG day', () => {
    const mixed = Array.from({ length: 24 }, (_, h) =>
      h === 13 || h === 14 ? 105 : 145,
    );
    const slots = buildHourlyRoutine(baseProfile, makeAq(140, 50, mixed));
    expect(slots[13]?.ventilationOk).toBe(true);
    expect(slots[14]?.ventilationOk).toBe(true);
    expect(slots[7]?.ventilationOk).toBe(false);
  });

  it('restricts outdoor window even at cleanest USG hour when household has child/asthma', () => {
    const mixed = Array.from({ length: 24 }, (_, h) => (h === 13 ? 110 : 145));
    const vulnerableProfile: Profile = {
      ...baseProfile,
      members: [
        {
          id: '550e8400-e29b-41d4-a716-446655440010',
          name: 'Tara',
          ageGroup: 'child',
          conditions: ['asthma'],
        },
      ],
    };
    const slots = buildHourlyRoutine(vulnerableProfile, makeAq(135, 48, mixed));
    expect(slots[13]?.safeForOutdoor).toBe(false);
  });
});

describe('buildMemberAlerts for vulnerable groups', () => {
  const members: FamilyMember[] = [
    {
      id: '550e8400-e29b-41d4-a716-446655440011',
      name: 'Baby',
      ageGroup: 'infant',
      conditions: ['none'],
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440012',
      name: 'Kiran',
      ageGroup: 'child',
      conditions: ['none'],
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440013',
      name: 'Dadi',
      ageGroup: 'elderly',
      conditions: ['cardiac'],
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440014',
      name: 'Riya',
      ageGroup: 'adult',
      conditions: ['asthma'],
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440015',
      name: 'Ananya',
      ageGroup: 'adult',
      conditions: ['pregnancy'],
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440016',
      name: 'Vikram',
      ageGroup: 'adult',
      conditions: ['none'],
    },
  ];

  it('escalates warnings for children, elderly, asthma, and pregnancy at unhealthy_sensitive', () => {
    const alerts = buildMemberAlerts(members, 'unhealthy_sensitive');
    expect(alerts).toHaveLength(6);
    expect(alerts.find((a) => a.memberName === 'Riya')?.severity).toBe(
      'warning',
    );
    expect(alerts.find((a) => a.memberName === 'Riya')?.alert).toContain(
      'inhaler',
    );
    expect(alerts.find((a) => a.memberName === 'Ananya')?.severity).toBe(
      'warning',
    );
    expect(alerts.find((a) => a.memberName === 'Dadi')?.severity).toBe(
      'warning',
    );
    expect(alerts.find((a) => a.memberName === 'Kiran')?.severity).toBe(
      'warning',
    );
    expect(alerts.find((a) => a.memberName === 'Vikram')?.severity).toBe(
      'info',
    );
  });

  it('warns against masks on infants during severe/hazardous smog', () => {
    const alerts = buildMemberAlerts(members, 'hazardous');
    const infantAlert = alerts.find((a) => a.memberName === 'Baby');
    expect(infantAlert?.severity).toBe('danger');
    expect(infantAlert?.alert).toContain('do not use masks under age 2');
  });

  it('gives info alerts across all members when air quality is good', () => {
    const alerts = buildMemberAlerts(members, 'good');
    expect(alerts.every((a) => a.severity === 'info')).toBe(true);
  });
});
