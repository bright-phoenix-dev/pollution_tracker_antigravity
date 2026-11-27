import type { FamilyMember, MemberAlert } from '../schemas/index.js';
import type { UsAqiLevel } from './aqi.js';

/**
 * Check whether any household member belongs to a sensitive/vulnerable group.
 *
 * @param members - Household members list.
 */
export function hasVulnerableMember(members: readonly FamilyMember[]): boolean {
  return members.some(
    (m) =>
      m.ageGroup === 'infant' ||
      m.ageGroup === 'child' ||
      m.ageGroup === 'elderly' ||
      m.conditions.some((c) => c !== 'none'),
  );
}

function buildUsgAlert(
  member: FamilyMember,
  flags: {
    hasResp: boolean;
    hasCardiac: boolean;
    isPregnant: boolean;
    isYoung: boolean;
    isElderly: boolean;
  },
): MemberAlert {
  if (flags.hasResp) {
    return {
      memberName: member.name,
      severity: 'warning',
      alert:
        'Keep prescribed inhalers/medication handy, stay indoors during morning/evening smog, and use an N95/FFP2 mask outside.',
    };
  }
  if (flags.isPregnant) {
    return {
      memberName: member.name,
      severity: 'warning',
      alert:
        'Minimise outdoor time today to reduce fine-particle exposure; spend most hours in filtered indoor air.',
    };
  }
  if (flags.isYoung || flags.isElderly || flags.hasCardiac) {
    return {
      memberName: member.name,
      severity: 'warning',
      alert:
        'Move play, walks, and physical activity indoors today; keep outdoor errands brief.',
    };
  }
  return {
    memberName: member.name,
    severity: 'info',
    alert:
      'Sensitive groups are affected today; shorten intense outdoor workouts.',
  };
}

function buildSingleMemberAlert(
  member: FamilyMember,
  level: UsAqiLevel,
): MemberAlert {
  const hasResp = member.conditions.some((c) =>
    ['asthma', 'copd', 'respiratory'].includes(c),
  );
  const hasCardiac = member.conditions.includes('cardiac');
  const isPregnant = member.conditions.includes('pregnancy');
  const isYoung = member.ageGroup === 'infant' || member.ageGroup === 'child';
  const isElderly = member.ageGroup === 'elderly';
  const isSensitive =
    isYoung || isElderly || hasResp || hasCardiac || isPregnant;

  if (level === 'good') {
    return {
      memberName: member.name,
      severity: 'info',
      alert: 'Air quality is Good — normal outdoor activity is fine.',
    };
  }
  if (level === 'moderate') {
    return {
      memberName: member.name,
      severity: isSensitive ? 'warning' : 'info',
      alert: isSensitive
        ? 'Moderate air: limit heavy outdoor exertion during peak traffic hours and watch for cough or wheeze.'
        : 'Moderate air: generally safe outdoors; avoid exercising beside busy roads.',
    };
  }
  if (level === 'unhealthy_sensitive') {
    return buildUsgAlert(member, {
      hasResp,
      hasCardiac,
      isPregnant,
      isYoung,
      isElderly,
    });
  }
  if (level === 'unhealthy') {
    return {
      memberName: member.name,
      severity: isSensitive ? 'danger' : 'warning',
      alert: isYoung
        ? 'Keep indoors away from outdoor play; close windows and run air filtration if available.'
        : isSensitive
          ? 'Stay indoors with filtered air; avoid all outdoor exertion and wear a fitted N95/FFP2 if travel is unavoidable.'
          : 'Avoid outdoor exercise; wear a fitted N95/FFP2 mask for commutes.',
    };
  }
  return {
    memberName: member.name,
    severity: 'danger',
    alert:
      member.ageGroup === 'infant'
        ? 'Severe smog alert: keep infant in the cleanest sealed room (do not use masks under age 2); monitor breathing closely.'
        : 'Severe smog alert: remain indoors in a sealed, filtered room and postpone outdoor travel.',
  };
}

/**
 * Generate tailored health-guidance alerts for every household member
 * based on age group, conditions, and current US EPA AQI category.
 * Never claims medical diagnoses.
 *
 * @param members - Household family members.
 * @param level - Current US EPA AQI category level.
 * @returns One alert per household member.
 */
export function buildMemberAlerts(
  members: readonly FamilyMember[],
  level: UsAqiLevel,
): MemberAlert[] {
  return members.map((member) => buildSingleMemberAlert(member, level));
}
