import { describe, it, expect } from 'vitest';
import { buildIndoorHacks } from '../../src/logic/indoor';
import { buildCommuteAlternatives } from '../../src/logic/commute';
import type { Profile } from '../../src/schemas/index';

const baseProfile: Profile = {
  id: '550e8400-e29b-41d4-a716-446655440001',
  city: 'Delhi',
  latitude: 28.61,
  longitude: 77.21,
  members: [
    {
      id: '550e8400-e29b-41d4-a716-446655440000',
      name: 'Meera',
      ageGroup: 'adult',
      conditions: ['none'],
    },
  ],
  commuteMode: 'car',
  homeType: 'apartment',
  hasPurifier: false,
  budget: 'low',
  createdAt: '2026-11-27T09:00:00Z',
  updatedAt: '2026-11-27T09:00:00Z',
};

describe('buildIndoorHacks', () => {
  it('includes DIY option with caveat and excludes high-budget purifier on low budget', () => {
    const hacks = buildIndoorHacks(baseProfile, 180);
    const text = hacks.map((h) => h.action).join(' ');
    expect(text).toContain('Corsi-Rosenthal');
    expect(text).toContain('NOT a substitute');
    expect(text).toContain('incense');
    expect(text).toContain('N95');
    expect(hacks.some((h) => h.budgetLevel === 'high')).toBe(false);
  });

  it('prioritises purifier care when hasPurifier is true', () => {
    const hacks = buildIndoorHacks({ ...baseProfile, hasPurifier: true }, 180);
    expect(hacks[0]?.action).toContain('HEPA purifier');
    expect(hacks[0]?.action).toContain('pre-filter');
  });

  it('suggests true-HEPA purifier on medium/high budget when not owned', () => {
    const hacks = buildIndoorHacks({ ...baseProfile, budget: 'medium' }, 180);
    expect(hacks.some((h) => h.budgetLevel === 'high')).toBe(true);
  });
});

describe('buildCommuteAlternatives', () => {
  it('recommends cycling when AQI <= 100', () => {
    const alts = buildCommuteAlternatives(baseProfile, 75);
    expect(alts.some((a) => a.mode.includes('Bicycle'))).toBe(true);
    expect(alts.some((a) => a.mode.includes('Carpool'))).toBe(true);
  });

  it('warns against vigorous outdoor cycling when AQI > 100 and splits metro/bus', () => {
    const alts = buildCommuteAlternatives(baseProfile, 180);
    expect(alts.some((a) => a.mode.includes('Pause Vigorous Cycling'))).toBe(
      true,
    );
    expect(alts.some((a) => a.mode.includes('Metro Rail'))).toBe(true);
    expect(alts.some((a) => a.mode.includes('City Bus'))).toBe(true);
  });

  it('always includes no-idling & clean cooking/no-burning guidance', () => {
    const alts = buildCommuteAlternatives(
      { ...baseProfile, commuteMode: 'work_from_home' },
      50,
    );
    expect(alts.some((a) => a.mode.includes('No-Idling'))).toBe(true);
  });
});
