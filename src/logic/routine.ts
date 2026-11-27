import type {
  AirQualityData,
  HourlySlot,
  Profile,
  RuleEngineOutput,
} from '../schemas/index.js';
import { categorizeUsAqi } from './aqi.js';
import { buildCommuteAlternatives } from './commute.js';
import { EMERGENCY_SEEK_CARE_NOTE } from './constants.js';
import { buildIndoorHacks } from './indoor.js';
import { buildMemberAlerts, hasVulnerableMember } from './member-alerts.js';

function parseHourFromIso(iso: string, fallbackIndex: number): number {
  const match = /T(\d{2}):/.exec(iso);
  if (match?.[1]) {
    const parsed = Number.parseInt(match[1], 10);
    if (parsed >= 0 && parsed <= 23) return parsed;
  }
  return fallbackIndex % 24;
}

function findCleanestHours(hourlyAqis: readonly number[]): Set<number> {
  const daytime = hourlyAqis
    .slice(0, 24)
    .map((aqi, hour) => ({ hour, aqi }))
    .filter((x) => x.hour >= 9 && x.hour <= 17);

  const pool =
    daytime.length >= 2
      ? daytime
      : hourlyAqis.slice(0, 24).map((aqi, hour) => ({ hour, aqi }));

  const sorted = [...pool].sort((a, b) => a.aqi - b.aqi);
  return new Set(sorted.slice(0, 2).map((x) => x.hour));
}

function buildHourlySlot(
  hour: number,
  aqi: number,
  pm25: number,
  vulnerableHousehold: boolean,
  isCleanestWindow: boolean,
): HourlySlot {
  const cat = categorizeUsAqi(aqi);
  const roundedAqi = Math.round(aqi);
  const roundedPm = pm25.toFixed(1);

  if (cat.level === 'good') {
    return {
      hour,
      recommendation:
        hour >= 7 && hour <= 19
          ? 'Great hour for outdoor play, walking, cycling, or opening windows for fresh air.'
          : 'Air is clean; natural ventilation is safe.',
      reason: `US EPA AQI ${roundedAqi} (Good), PM2.5 ${roundedPm} µg/m³.`,
      safeForOutdoor: true,
      ventilationOk: true,
    };
  }

  if (cat.level === 'moderate') {
    const ventOk = isCleanestWindow || (hour >= 11 && hour <= 16);
    return {
      hour,
      recommendation: ventOk
        ? 'Cleanest daytime window: safe for errands, school commutes, and brief cross-ventilation.'
        : 'Keep outdoor activity moderate; sensitive members should pace heavy exertion.',
      reason: `US EPA AQI ${roundedAqi} (Moderate), PM2.5 ${roundedPm} µg/m³.`,
      safeForOutdoor: true,
      ventilationOk: ventOk,
    };
  }

  if (cat.level === 'unhealthy_sensitive') {
    return {
      hour,
      recommendation: isCleanestWindow
        ? vulnerableHousehold
          ? 'Lowest pollution hour today: run quick errands if needed; keep children/sensitive members indoors or masked (N95).'
          : 'Relatively cleaner window: safe for short errands and 10-min cross-ventilation if indoor air feels stuffy.'
        : vulnerableHousehold
          ? 'Keep children, elderly, and asthma/pregnancy members indoors; keep windows closed.'
          : 'Avoid vigorous outdoor exercise; keep windows shut.',
      reason: `US EPA AQI ${roundedAqi} (Unhealthy for Sensitive Groups), PM2.5 ${roundedPm} µg/m³.`,
      safeForOutdoor: isCleanestWindow && !vulnerableHousehold,
      ventilationOk: isCleanestWindow && !vulnerableHousehold,
    };
  }

  if (cat.level === 'unhealthy') {
    return {
      hour,
      recommendation:
        'Stay indoors with windows sealed and air filtration on; wear a fitted N95/FFP2 mask for essential commutes.',
      reason: `US EPA AQI ${roundedAqi} (Unhealthy), PM2.5 ${roundedPm} µg/m³.`,
      safeForOutdoor: false,
      ventilationOk: false,
    };
  }

  return {
    hour,
    recommendation:
      'High-smog alert: keep all family members indoors in a sealed, filtered room; postpone non-essential travel.',
    reason: `US EPA AQI ${roundedAqi} (${cat.label}), PM2.5 ${roundedPm} µg/m³.`,
    safeForOutdoor: false,
    ventilationOk: false,
  };
}

/**
 * Build an hour-by-hour 24-hour routine plan from today's Open-Meteo forecast.
 *
 * @param profile - Household profile.
 * @param airQuality - Air quality data with hourly arrays.
 * @returns 24 ordered hourly slots (hours 0..23).
 */
export function buildHourlyRoutine(
  profile: Profile,
  airQuality: AirQualityData,
): HourlySlot[] {
  const vulnerable = hasVulnerableMember(profile.members);
  const hourlyAqis: number[] = Array.from({ length: 24 }, (_, idx) => {
    return airQuality.hourly.us_aqi[idx] ?? airQuality.current.us_aqi;
  });
  const cleanestHours = findCleanestHours(hourlyAqis);

  const slots: HourlySlot[] = [];
  for (let i = 0; i < 24; i++) {
    const timeStr = airQuality.hourly.time[i] ?? '';
    const hour = timeStr ? parseHourFromIso(timeStr, i) : i;
    const aqi = airQuality.hourly.us_aqi[i] ?? airQuality.current.us_aqi;
    const pm25 = airQuality.hourly.pm2_5[i] ?? airQuality.current.pm2_5;
    slots.push(
      buildHourlySlot(hour, aqi, pm25, vulnerable, cleanestHours.has(i)),
    );
  }

  return slots.sort((a, b) => a.hour - b.hour);
}

/**
 * Run the complete deterministic rule engine for a household and air quality snapshot.
 * Zero browser APIs and zero AI dependencies — powers the full app offline or when AI fails.
 *
 * @param profile - Validated household profile.
 * @param airQuality - Current and hourly air quality data.
 * @returns Full deterministic {@link RuleEngineOutput}.
 */
export function generateRuleEngineOutput(
  profile: Profile,
  airQuality: AirQualityData,
): RuleEngineOutput {
  const categoryInfo = categorizeUsAqi(airQuality.current.us_aqi);
  const hourlyPlan = buildHourlyRoutine(profile, airQuality);
  const indoorHacks = buildIndoorHacks(profile, airQuality.current.pm2_5);
  const commuteAlternatives = buildCommuteAlternatives(
    profile,
    airQuality.current.us_aqi,
  );
  const memberAlerts = buildMemberAlerts(profile.members, categoryInfo.level);

  const needsEmergencyNote =
    categoryInfo.level === 'unhealthy' ||
    categoryInfo.level === 'very_unhealthy' ||
    categoryInfo.level === 'hazardous' ||
    hasVulnerableMember(profile.members);

  return {
    category: categoryInfo.level,
    hourlyPlan,
    indoorHacks,
    commuteAlternatives,
    memberAlerts,
    emergencyNote: needsEmergencyNote ? EMERGENCY_SEEK_CARE_NOTE : undefined,
  };
}
