import { describe, it, expect } from 'vitest';
import {
  calculateIndoorExposureReduction,
  calculateTimingExposureAvoided,
  calculateCommuteImpact,
} from '../../src/logic/impact';
import { compareWhatIfPreset } from '../../src/logic/what-if';
import type { AirQualityData } from '../../src/schemas/index';

const sampleAq: AirQualityData = {
  latitude: 28.61,
  longitude: 77.21,
  current: {
    time: '2026-11-27T09:00',
    us_aqi: 200,
    pm2_5: 150,
    pm10: 220,
    nitrogen_dioxide: 65,
    ozone: 25,
  },
  hourly: {
    time: Array.from(
      { length: 24 },
      (_, i) => `2026-11-27T${String(i).padStart(2, '0')}:00`,
    ),
    us_aqi: Array.from({ length: 24 }, (_, i) => (i === 13 ? 110 : 210)),
    pm2_5: Array.from({ length: 24 }, (_, i) => (i === 13 ? 45 : 180)),
    pm10: Array.from({ length: 24 }, () => 200),
    nitrogen_dioxide: Array.from({ length: 24 }, () => 60),
    ozone: Array.from({ length: 24 }, () => 25),
  },
  fetchedAt: Date.now(),
};

describe('calculateIndoorExposureReduction', () => {
  it('computes positive reduction for HEPA purifier and closed windows', () => {
    const hepa = calculateIndoorExposureReduction(150, 8, 'hepa_purifier');
    const closed = calculateIndoorExposureReduction(150, 8, 'closed_windows');
    const diy = calculateIndoorExposureReduction(150, 8, 'diy_corsi_rosenthal');

    expect(hepa.avoidedUg).toBeGreaterThan(diy.avoidedUg);
    expect(diy.avoidedUg).toBeGreaterThan(closed.avoidedUg);
    expect(hepa.highUg).toBeGreaterThanOrEqual(hepa.avoidedUg);
    expect(hepa.lowUg).toBeLessThanOrEqual(hepa.avoidedUg);
    expect(hepa.source).toContain('EPA');
  });

  it('uses lower breathing rate for children', () => {
    const adult = calculateIndoorExposureReduction(
      100,
      8,
      'hepa_purifier',
      false,
    );
    const child = calculateIndoorExposureReduction(
      100,
      8,
      'hepa_purifier',
      true,
    );
    expect(child.avoidedUg).toBeLessThan(adult.avoidedUg);
  });

  it('handles zero and negative inputs cleanly without NaN', () => {
    const zero = calculateIndoorExposureReduction(0, 8, 'hepa_purifier');
    expect(zero.avoidedUg).toBe(0);
    expect(zero.lowUg).toBe(0);
    expect(zero.highUg).toBe(0);

    const negative = calculateIndoorExposureReduction(-50, -4, 'n95_mask');
    expect(negative.avoidedUg).toBe(0);
    expect(Number.isFinite(negative.avoidedUg)).toBe(true);
  });

  it('handles extreme PM2.5 readings (500+)', () => {
    const extreme = calculateIndoorExposureReduction(650, 24, 'hepa_purifier');
    expect(extreme.avoidedUg).toBeGreaterThan(0);
    expect(Number.isFinite(extreme.avoidedUg)).toBe(true);
  });
});

describe('calculateTimingExposureAvoided', () => {
  it('calculates avoided PM2.5 when shifting from peak to cleaner hour', () => {
    const rest = calculateTimingExposureAvoided(200, 50, 2, 'rest');
    const exercise = calculateTimingExposureAvoided(200, 50, 2, 'exercise');
    expect(rest.avoidedUg).toBeGreaterThan(0);
    expect(exercise.avoidedUg).toBeGreaterThan(rest.avoidedUg);
    expect(rest.reductionPercent).toBe(75);
  });

  it('returns 0 avoided when cleaner hour is not cleaner than peak', () => {
    const res = calculateTimingExposureAvoided(50, 100, 2, 'rest');
    expect(res.avoidedUg).toBe(0);
    expect(res.reductionPercent).toBe(0);
  });

  it('handles zero and negative values cleanly', () => {
    const res = calculateTimingExposureAvoided(0, -10, -2, 'child');
    expect(res.avoidedUg).toBe(0);
    expect(res.reductionPercent).toBe(0);
  });
});

describe('calculateCommuteImpact', () => {
  it('computes CO2 and PM2.5 savings for car -> public_transport', () => {
    const res = calculateCommuteImpact('car', 'public_transport', 10);
    expect(res.roundTripKm).toBe(20);
    expect(res.co2SavedKg).toBeGreaterThan(2);
    expect(res.pmEmittedSavedGrams).toBeGreaterThan(0.3);
    expect(res.personalPm25DeltaPercent).toBeLessThan(0);
    expect(res.costDeltaUsd).toBeLessThan(0);
  });

  it('handles zero and negative distances cleanly', () => {
    const zero = calculateCommuteImpact('car', 'walk', 0);
    expect(zero.co2SavedKg).toBe(0);
    expect(zero.pmEmittedSavedGrams).toBe(0);

    const neg = calculateCommuteImpact('car', 'walk', -15);
    expect(neg.roundTripKm).toBe(0);
    expect(neg.co2SavedKg).toBe(0);
  });

  it('clamps extreme distances safely', () => {
    const extreme = calculateCommuteImpact('car', 'public_transport', 9999);
    expect(extreme.roundTripKm).toBe(400);
    expect(Number.isFinite(extreme.co2SavedKg)).toBe(true);
  });
});

describe('compareWhatIfPreset', () => {
  it('builds drive_vs_metro comparison', () => {
    const res = compareWhatIfPreset('drive_vs_metro', sampleAq, false);
    expect(res.choiceA.label).toContain('car');
    expect(res.choiceB.label).toContain('metro');
    expect(res.formulaNote).toContain('Estimate');
  });

  it('builds ventilate_7am_vs_1pm comparison favouring cleaner afternoon', () => {
    const res = compareWhatIfPreset('ventilate_7am_vs_1pm', sampleAq, false);
    expect(res.recommendation).toContain('13:00');
  });

  it('builds open_vs_hepa comparison adapting to purifier ownership', () => {
    const withHepa = compareWhatIfPreset('open_vs_hepa', sampleAq, true);
    const withoutHepa = compareWhatIfPreset('open_vs_hepa', sampleAq, false);
    expect(withHepa.choiceB.label).toContain('HEPA purifier');
    expect(withoutHepa.choiceB.label).toContain('DIY MERV-13');
  });
});
