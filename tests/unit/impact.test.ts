import { describe, it, expect } from 'vitest';
import {
  calculateIndoorExposureReduction,
  calculateTimingExposureAvoided,
  calculateCommuteImpact,
} from '../../src/logic/impact';
import {
  CARPOOL_OCCUPANCY,
  CEPEDA_INHALED_DOSE_RATIOS,
  TRANSPORT_FACTORS_PER_KM,
} from '../../src/logic/constants';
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

describe('transport factor internal consistency', () => {
  it('derives carpool CO2, PM2.5, and INR cost strictly as car / occupancy', () => {
    const car = TRANSPORT_FACTORS_PER_KM.car;
    const carpool = TRANSPORT_FACTORS_PER_KM.carpool;
    expect(carpool.co2Kg.central).toBeCloseTo(
      car.co2Kg.central / CARPOOL_OCCUPANCY.central,
      3,
    );
    expect(carpool.pm25Grams.central).toBeCloseTo(
      car.pm25Grams.central / CARPOOL_OCCUPANCY.central,
      3,
    );
    expect(carpool.costInr.central).toBeCloseTo(
      car.costInr.central / CARPOOL_OCCUPANCY.central,
      2,
    );
  });

  it('distinguishes bus and metro factors and marks WFH outside Cepeda et al.', () => {
    expect(TRANSPORT_FACTORS_PER_KM.metro.pm25Grams.central).toBe(0);
    expect(TRANSPORT_FACTORS_PER_KM.bus.pm25Grams.central).toBeGreaterThan(0);
    expect(CEPEDA_INHALED_DOSE_RATIOS.metro.ratio).toBe(0.49);
    expect(CEPEDA_INHALED_DOSE_RATIOS.bus.ratio).toBe(0.72);
    expect(CEPEDA_INHALED_DOSE_RATIOS.car.ratio).toBe(0.19);
    expect(CEPEDA_INHALED_DOSE_RATIOS.work_from_home.ratio).toBeNull();
    expect(CEPEDA_INHALED_DOSE_RATIOS.carpool.sourced).toBe(false);
  });
});

describe('calculateIndoorExposureReduction', () => {
  it('computes low / central / high bounds without single-point +/-30% claim', () => {
    const hepa = calculateIndoorExposureReduction(150, 8, 'hepa_purifier');
    const closed = calculateIndoorExposureReduction(150, 8, 'closed_windows');
    const diy = calculateIndoorExposureReduction(150, 8, 'diy_corsi_rosenthal');

    expect(hepa.avoidedUg).toBeGreaterThan(diy.avoidedUg);
    expect(diy.avoidedUg).toBeGreaterThan(closed.avoidedUg);
    expect(hepa.highUg).toBeGreaterThan(hepa.avoidedUg);
    expect(hepa.lowUg).toBeLessThan(hepa.avoidedUg);
    expect(hepa.reductionPercentLow).toBeLessThan(hepa.reductionPercentHigh);
    expect(hepa.summary).toContain('About');
    expect(hepa.uncertaintyRange).not.toContain('±30%');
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

  it('handles zero, negative, and extreme (500+) PM2.5 readings', () => {
    const zero = calculateIndoorExposureReduction(0, 8, 'hepa_purifier');
    expect(zero.avoidedUg).toBe(0);

    const negative = calculateIndoorExposureReduction(-50, -4, 'n95_mask');
    expect(negative.avoidedUg).toBe(0);
    expect(Number.isFinite(negative.avoidedUg)).toBe(true);

    const extreme = calculateIndoorExposureReduction(650, 24, 'hepa_purifier');
    expect(extreme.avoidedUg).toBeGreaterThan(0);
    expect(Number.isFinite(extreme.avoidedUg)).toBe(true);
  });
});

describe('calculateTimingExposureAvoided', () => {
  it('calculates low/central/high avoided PM2.5 when shifting from peak to cleaner hour', () => {
    const rest = calculateTimingExposureAvoided(200, 50, 2, 'rest');
    const exercise = calculateTimingExposureAvoided(200, 50, 2, 'exercise');
    expect(rest.lowUg).toBeLessThan(rest.avoidedUg);
    expect(rest.highUg).toBeGreaterThan(rest.avoidedUg);
    expect(exercise.avoidedUg).toBeGreaterThan(rest.avoidedUg);
    expect(rest.reductionPercent).toBe(75);
  });

  it('returns 0 avoided when cleaner hour is not cleaner than peak', () => {
    const res = calculateTimingExposureAvoided(50, 100, 2, 'rest');
    expect(res.avoidedUg).toBe(0);
    expect(res.reductionPercent).toBe(0);
  });
});

describe('calculateCommuteImpact', () => {
  it('computes CO2, PM2.5, inhaled dose, and INR cost ranges for car -> metro', () => {
    const res = calculateCommuteImpact('car', 'metro', 10);
    expect(res.roundTripKm).toBe(20);
    expect(res.co2SavedKg.low).toBeLessThan(res.co2SavedKg.central);
    expect(res.co2SavedKg.high).toBeGreaterThan(res.co2SavedKg.central);
    expect(res.pmEmittedSavedGrams.central).toBeGreaterThan(0.4);
    // Cepeda et al.: metro inhaled dose (0.49) > closed car (0.19)
    expect(res.inhaledDoseRatioChangePercent).toBeGreaterThan(0);
    expect(res.exposureChangeLabel).toContain('inhaled dose');
    expect(res.costDeltaInr.central).toBeLessThan(0);
    expect(res.costTradeoffLabel).toContain('₹');
    expect(res.costTradeoffLabel).toContain('varies by city and fuel price');
  });

  it('omits Cepeda inhaled dose percentage when comparing with work_from_home', () => {
    const res = calculateCommuteImpact('car', 'work_from_home', 10);
    expect(res.inhaledDoseRatioChangePercent).toBeNull();
    expect(res.exposureChangeLabel).toContain('not computed from Cepeda');
  });

  it('handles zero, negative, and extreme distances cleanly', () => {
    const zero = calculateCommuteImpact('car', 'walk', 0);
    expect(zero.co2SavedKg.central).toBe(0);

    const neg = calculateCommuteImpact('car', 'walk', -15);
    expect(neg.roundTripKm).toBe(0);
    expect(neg.co2SavedKg.central).toBe(0);

    const extreme = calculateCommuteImpact('car', 'bus', 9999);
    expect(extreme.roundTripKm).toBe(400);
    expect(Number.isFinite(extreme.co2SavedKg.central)).toBe(true);
  });
});

describe('compareWhatIfPreset', () => {
  it('builds drive_vs_metro comparison citing Cepeda inhaled dose and INR ranges', () => {
    const res = compareWhatIfPreset('drive_vs_metro', sampleAq, false);
    expect(res.choiceA.label).toContain('car');
    expect(res.choiceB.label).toContain('metro');
    expect(res.choiceA.estimatedExposureLabel).toContain('Cepeda');
    expect(res.formulaNote).toContain('India GHG Program');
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
