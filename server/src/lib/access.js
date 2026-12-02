// Access rules (PRD section 11). Only signed-in staff accounts reach the
// protected endpoints, and every endpoint (including export) also checks that
// the account may view the batch it asks for.

import { forbidden } from './errors.js';

export const ROLES = Object.freeze({ PROGRAM_LEAD: 'PROGRAM_LEAD' });

export function canViewCohort(user, cohortId) {
  if (!user || !cohortId) return false;
  if (user.accessAll) return true;
  return user.cohortIds.includes(cohortId);
}

export function permittedCohorts(user, cohorts) {
  return cohorts.filter((c) => canViewCohort(user, c.id));
}

export function assertCohortAccess(user, cohortId) {
  if (!canViewCohort(user, cohortId)) throw forbidden('You do not have access to this batch.');
}

export function publicUser(user) {
  return {
    id: user.id,
    loginId: user.loginId,
    name: user.name,
    email: user.email,
    role: user.role,
    accessAll: Boolean(user.accessAll),
    cohortIds: user.cohortIds,
  };
}
