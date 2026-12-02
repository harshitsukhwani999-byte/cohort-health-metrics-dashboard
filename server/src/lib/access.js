// Role and cohort permission rules (PRD section 11). Every protected endpoint,
// including export, goes through these checks on the backend.

import { forbidden } from './errors.js';

export const ROLES = Object.freeze({ MENTOR: 'MENTOR', PROGRAM_LEAD: 'PROGRAM_LEAD' });

export function canViewCohort(user, cohortId) {
  if (!user || !cohortId) return false;
  if (user.role === ROLES.PROGRAM_LEAD && user.accessAll) return true;
  return user.cohortIds.includes(cohortId);
}

export function permittedCohorts(user, cohorts) {
  return cohorts.filter((c) => canViewCohort(user, c.id));
}

export function assertCohortAccess(user, cohortId) {
  if (!canViewCohort(user, cohortId)) throw forbidden('You do not have access to this cohort.');
}

export function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    accessAll: Boolean(user.accessAll),
    cohortIds: user.cohortIds,
  };
}
