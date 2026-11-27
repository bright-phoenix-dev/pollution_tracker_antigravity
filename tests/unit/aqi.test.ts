import { describe, it, expect } from 'vitest';
import {
  categorizeUsAqi,
  categorizeCpcbAqi,
  computeCpcbSubIndex,
  computeCpcbAqi,
  assessPollutantAgainstWho,
} from '../../src/logic/aqi';

describe('categorizeUsAqi boundaries', () => {
  it.each([
    [0, 'good', 'Good'],
    [50, 'good', 'Good'],
    [51, 'moderate', 'Moderate'],
    [100, 'moderate', 'Moderate'],
    [101, 'unhealthy_sensitive', 'Unhealthy for Sensitive Groups'],
    [150, 'unhealthy_sensitive', 'Unhealthy for Sensitive Groups'],
    [151, 'unhealthy', 'Unhealthy'],
    [200, 'unhealthy', 'Unhealthy'],
    [201, 'very_unhealthy', 'Very Unhealthy'],
    [300, 'very_unhealthy', 'Very Unhealthy'],
    [301, 'hazardous', 'Hazardous'],
    [500, 'hazardous', 'Hazardous'],
  ] as const)('maps AQI %i to %s (%s)', (aqi, expectedLevel, expectedLabel) => {
    const cat = categorizeUsAqi(aqi);
    expect(cat.scale).toBe('US EPA AQI');
    expect(cat.level).toBe(expectedLevel);
    expect(cat.label).toBe(expectedLabel);
    expect(cat.exceedsScale).toBe(false);
    expect(cat.icon).toBeTruthy();
    expect(cat.pattern).toBeTruthy();
  });

  it('clamps negative and non-finite inputs to Good (0)', () => {
    expect(categorizeUsAqi(-10).level).toBe('good');
    expect(categorizeUsAqi(Number.NaN).level).toBe('good');
  });

  it('marks readings > 500 as Hazardous with exceedsScale=true', () => {
    const cat = categorizeUsAqi(650);
    expect(cat.level).toBe('hazardous');
    expect(cat.exceedsScale).toBe(true);
  });
});

describe('categorizeCpcbAqi boundaries', () => {
  it.each([
    [0, 'good', 'Good'],
    [50, 'good', 'Good'],
    [51, 'satisfactory', 'Satisfactory'],
    [100, 'satisfactory', 'Satisfactory'],
    [101, 'moderately_polluted', 'Moderately Polluted'],
    [200, 'moderately_polluted', 'Moderately Polluted'],
    [201, 'poor', 'Poor'],
    [300, 'poor', 'Poor'],
    [301, 'very_poor', 'Very Poor'],
    [400, 'very_poor', 'Very Poor'],
    [401, 'severe', 'Severe'],
    [500, 'severe', 'Severe'],
  ] as const)(
    'maps CPCB %i to %s (%s)',
    (aqi, expectedLevel, expectedLabel) => {
      const cat = categorizeCpcbAqi(aqi);
      expect(cat.scale).toBe(
        'Indian CPCB NAQI (approximate, based on PM2.5, PM10, NO2, O3 only)',
      );
      expect(cat.level).toBe(expectedLevel);
      expect(cat.label).toBe(expectedLabel);
      expect(cat.exceedsScale).toBe(false);
    },
  );

  it('handles negative and extreme (>500) CPCB readings', () => {
    expect(categorizeCpcbAqi(-1).level).toBe('good');
    const extreme = categorizeCpcbAqi(550);
    expect(extreme.level).toBe('severe');
    expect(extreme.exceedsScale).toBe(true);
  });
});

describe('computeCpcbSubIndex PM2.5 and other pollutant breakpoints', () => {
  it('handles zero and negative concentrations', () => {
    expect(computeCpcbSubIndex('pm2_5', 0)).toBe(0);
    expect(computeCpcbSubIndex('pm2_5', -25)).toBe(0);
  });

  it.each([
    [30, 50],
    [60, 100],
    [90, 200],
    [120, 300],
    [250, 400],
    [380, 500],
    [500, 500],
    [750, 500],
  ])('PM2.5 %f µg/m³ yields expected CPCB sub-index %i', (conc, expected) => {
    expect(computeCpcbSubIndex('pm2_5', conc)).toBe(expected);
  });

  it('maps PM2.5=150 µg/m³ to Very Poor (~324)', () => {
    const idx = computeCpcbSubIndex('pm2_5', 150);
    expect(idx).toBeGreaterThanOrEqual(320);
    expect(idx).toBeLessThanOrEqual(325);
  });

  it('handles PM10, NO2, and O3 exact upper breakpoints', () => {
    expect(computeCpcbSubIndex('pm10', 50)).toBe(50);
    expect(computeCpcbSubIndex('pm10', 100)).toBe(100);
    expect(computeCpcbSubIndex('pm10', 250)).toBe(200);
    expect(computeCpcbSubIndex('pm10', 350)).toBe(300);
    expect(computeCpcbSubIndex('pm10', 430)).toBe(400);
    expect(computeCpcbSubIndex('pm10', 600)).toBe(500);

    expect(computeCpcbSubIndex('nitrogen_dioxide', 40)).toBe(50);
    expect(computeCpcbSubIndex('nitrogen_dioxide', 400)).toBe(400);
    expect(computeCpcbSubIndex('ozone', 50)).toBe(50);
    expect(computeCpcbSubIndex('ozone', 748)).toBe(400);
  });
});

describe('computeCpcbAqi overall max operator', () => {
  it('picks dominant pollutant and categorises real-world Delhi smog', () => {
    const res = computeCpcbAqi({
      pm2_5: 223.1,
      pm10: 224,
      nitrogen_dioxide: 67.5,
      ozone: 11,
    });
    expect(res.scale).toBe(
      'Indian CPCB NAQI (approximate, based on PM2.5, PM10, NO2, O3 only)',
    );
    expect(res.caveat).toContain('24-hour');
    expect(res.dominantPollutant).toBe('pm2_5');
    expect(res.category.level).toBe('very_poor');
    expect(res.value).toBeGreaterThan(350);
  });

  it('handles extreme 500+ PM2.5 reading as Severe (500)', () => {
    const res = computeCpcbAqi({ pm2_5: 550, pm10: 600 });
    expect(res.value).toBe(500);
    expect(res.category.level).toBe('severe');
  });
});

describe('assessPollutantAgainstWho', () => {
  it('classifies pollutants relative to WHO 2021 guidelines', () => {
    expect(assessPollutantAgainstWho('pm2_5', 10).status).toBe('within_who');
    expect(assessPollutantAgainstWho('pm2_5', 25).status).toBe('elevated');
    expect(assessPollutantAgainstWho('pm2_5', 45).status).toBe('high');
    expect(assessPollutantAgainstWho('pm2_5', 150).status).toBe('very_high');
  });
});
