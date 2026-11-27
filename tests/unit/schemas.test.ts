import { describe, it, expect } from 'vitest';
import { ProfileSchema, FamilyMemberSchema } from '../../src/schemas/profile';
import {
  AirQualityDataSchema,
  GeocodingResultSchema,
} from '../../src/schemas/air-quality';
import {
  AiRequestSchema,
  RuleEngineOutputSchema,
} from '../../src/schemas/ai-request';
import { AiPlanResponseSchema } from '../../src/schemas/ai-response';

describe('ProfileSchema', () => {
  const validMember = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    name: 'Ravi',
    ageGroup: 'adult' as const,
    conditions: ['asthma' as const],
  };

  const validProfile = {
    id: '550e8400-e29b-41d4-a716-446655440001',
    city: 'Delhi',
    latitude: 28.6139,
    longitude: 77.209,
    members: [validMember],
    commuteMode: 'car' as const,
    homeType: 'apartment' as const,
    hasPurifier: false,
    budget: 'low' as const,
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
  };

  it('accepts a valid profile', () => {
    expect(ProfileSchema.safeParse(validProfile).success).toBe(true);
  });

  it('rejects empty city', () => {
    const result = ProfileSchema.safeParse({ ...validProfile, city: '' });
    expect(result.success).toBe(false);
  });

  it('rejects city longer than 100 chars', () => {
    const result = ProfileSchema.safeParse({
      ...validProfile,
      city: 'x'.repeat(101),
    });
    expect(result.success).toBe(false);
  });

  it('rejects latitude out of range', () => {
    expect(
      ProfileSchema.safeParse({ ...validProfile, latitude: 91 }).success,
    ).toBe(false);
    expect(
      ProfileSchema.safeParse({ ...validProfile, latitude: -91 }).success,
    ).toBe(false);
  });

  it('rejects longitude out of range', () => {
    expect(
      ProfileSchema.safeParse({ ...validProfile, longitude: 181 }).success,
    ).toBe(false);
  });

  it('rejects empty members array', () => {
    expect(
      ProfileSchema.safeParse({ ...validProfile, members: [] }).success,
    ).toBe(false);
  });

  it('rejects members exceeding 20', () => {
    const many = Array.from({ length: 21 }, (_, i) => ({
      ...validMember,
      id: `550e8400-e29b-41d4-a716-44665544${String(i).padStart(4, '0')}`,
    }));
    expect(
      ProfileSchema.safeParse({ ...validProfile, members: many }).success,
    ).toBe(false);
  });
});

describe('FamilyMemberSchema', () => {
  it('rejects empty name', () => {
    const result = FamilyMemberSchema.safeParse({
      id: '550e8400-e29b-41d4-a716-446655440000',
      name: '',
      ageGroup: 'child',
      conditions: ['none'],
    });
    expect(result.success).toBe(false);
  });

  it('rejects name longer than 50 chars', () => {
    const result = FamilyMemberSchema.safeParse({
      id: '550e8400-e29b-41d4-a716-446655440000',
      name: 'x'.repeat(51),
      ageGroup: 'child',
      conditions: ['none'],
    });
    expect(result.success).toBe(false);
  });

  it('rejects empty conditions', () => {
    const result = FamilyMemberSchema.safeParse({
      id: '550e8400-e29b-41d4-a716-446655440000',
      name: 'Test',
      ageGroup: 'child',
      conditions: [],
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid age group', () => {
    const result = FamilyMemberSchema.safeParse({
      id: '550e8400-e29b-41d4-a716-446655440000',
      name: 'Test',
      ageGroup: 'toddler',
      conditions: ['none'],
    });
    expect(result.success).toBe(false);
  });
});

describe('AirQualityDataSchema', () => {
  const validAq = {
    latitude: 28.6,
    longitude: 77.2,
    current: {
      time: '2024-01-01T12:00',
      us_aqi: 150,
      pm2_5: 55.4,
      pm10: 120,
      nitrogen_dioxide: 40,
      ozone: 60,
    },
    hourly: {
      time: ['2024-01-01T00:00'],
      us_aqi: [150],
      pm2_5: [55.4],
      pm10: [120],
      nitrogen_dioxide: [40],
      ozone: [60],
    },
    fetchedAt: Date.now(),
  };

  it('accepts valid air quality data', () => {
    expect(AirQualityDataSchema.safeParse(validAq).success).toBe(true);
  });

  it('rejects negative AQI', () => {
    const bad = {
      ...validAq,
      current: { ...validAq.current, us_aqi: -1 },
    };
    expect(AirQualityDataSchema.safeParse(bad).success).toBe(false);
  });

  it('rejects AQI over 500', () => {
    const bad = {
      ...validAq,
      current: { ...validAq.current, us_aqi: 501 },
    };
    expect(AirQualityDataSchema.safeParse(bad).success).toBe(false);
  });

  it('allows AQI exactly 0 and 500', () => {
    expect(
      AirQualityDataSchema.safeParse({
        ...validAq,
        current: { ...validAq.current, us_aqi: 0 },
      }).success,
    ).toBe(true);
    expect(
      AirQualityDataSchema.safeParse({
        ...validAq,
        current: { ...validAq.current, us_aqi: 500 },
      }).success,
    ).toBe(true);
  });
});

describe('GeocodingResultSchema', () => {
  it('accepts valid geocoding result', () => {
    expect(
      GeocodingResultSchema.safeParse({
        id: 1,
        name: 'Delhi',
        latitude: 28.6,
        longitude: 77.2,
        country: 'India',
      }).success,
    ).toBe(true);
  });

  it('allows missing optional fields', () => {
    expect(
      GeocodingResultSchema.safeParse({
        id: 1,
        name: 'Delhi',
        latitude: 28.6,
        longitude: 77.2,
      }).success,
    ).toBe(true);
  });
});

describe('RuleEngineOutputSchema', () => {
  it('accepts valid rule engine output', () => {
    const result = RuleEngineOutputSchema.safeParse({
      category: 'moderate',
      hourlyPlan: [
        {
          hour: 0,
          recommendation: 'Sleep with windows closed',
          reason: 'AQI moderate overnight',
          safeForOutdoor: false,
          ventilationOk: false,
        },
      ],
      indoorHacks: [],
      commuteAlternatives: [],
      memberAlerts: [],
    });
    expect(result.success).toBe(true);
  });

  it('rejects hour out of range', () => {
    const result = RuleEngineOutputSchema.safeParse({
      category: 'good',
      hourlyPlan: [
        {
          hour: 24,
          recommendation: 'x',
          reason: 'y',
          safeForOutdoor: true,
          ventilationOk: true,
        },
      ],
      indoorHacks: [],
      commuteAlternatives: [],
      memberAlerts: [],
    });
    expect(result.success).toBe(false);
  });
});

describe('AiRequestSchema', () => {
  it('rejects what-if choice text over 200 chars', () => {
    const result = AiRequestSchema.safeParse({
      profile: {
        id: '550e8400-e29b-41d4-a716-446655440001',
        city: 'Delhi',
        latitude: 28.6,
        longitude: 77.2,
        members: [
          {
            id: '550e8400-e29b-41d4-a716-446655440000',
            name: 'A',
            ageGroup: 'adult',
            conditions: ['none'],
          },
        ],
        commuteMode: 'car',
        homeType: 'apartment',
        hasPurifier: false,
        budget: 'low',
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z',
      },
      airQuality: {
        latitude: 28.6,
        longitude: 77.2,
        current: {
          time: '2024-01-01T12:00',
          us_aqi: 100,
          pm2_5: 35,
          pm10: 80,
          nitrogen_dioxide: 30,
          ozone: 50,
        },
        hourly: {
          time: [],
          us_aqi: [],
          pm2_5: [],
          pm10: [],
          nitrogen_dioxide: [],
          ozone: [],
        },
        fetchedAt: Date.now(),
      },
      ruleEngineOutput: {
        category: 'moderate',
        hourlyPlan: [],
        indoorHacks: [],
        commuteAlternatives: [],
        memberAlerts: [],
      },
      requestType: 'what_if',
      whatIfChoices: {
        choiceA: 'x'.repeat(201),
        choiceB: 'Walk',
      },
    });
    expect(result.success).toBe(false);
  });
});

describe('AiPlanResponseSchema', () => {
  it('accepts a minimal valid response', () => {
    const result = AiPlanResponseSchema.safeParse({
      personalizedPlan: [],
      indoorTips: [],
      communityActions: [],
      disclaimer: 'General guidance only.',
    });
    expect(result.success).toBe(true);
  });

  it('rejects missing disclaimer', () => {
    const result = AiPlanResponseSchema.safeParse({
      personalizedPlan: [],
      indoorTips: [],
      communityActions: [],
    });
    expect(result.success).toBe(false);
  });
});
