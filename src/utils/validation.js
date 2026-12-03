// Data validation (PRD Rule 6 and FR-09). Used by the import feature, the
// student form, and every write endpoint on the server.

import { SCORE_LIMITS, STUDENT_STATUS } from './config.js';

const ID_PATTERN = /^[A-Za-z0-9_-]{1,32}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[0-9\s-]{7,20}$/;

export const STUDENT_FIELDS = [
  'id',
  'name',
  'email',
  'phone',
  'guardianName',
  'guardianPhone',
  'guardianEmail',
  'cohortId',
  'status',
  'attendancePercentage',
  'totalAssignments',
  'submittedAssignments',
  'lateAssignments',
  'evaluationScore',
  'vivaScore',
];

const NUMERIC_FIELDS = [
  'attendancePercentage',
  'totalAssignments',
  'submittedAssignments',
  'lateAssignments',
  'evaluationScore',
  'vivaScore',
];

function blank(value) {
  return value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
}

// Converts "" / null / undefined to null and numeric strings to numbers.
// Returns NaN for values that are present but not numeric.
function toNumberOrNull(value) {
  if (blank(value)) return null;
  const n = typeof value === 'number' ? value : Number(String(value).trim());
  return Number.isFinite(n) ? n : NaN;
}

function toTrimmedOrNull(value) {
  return blank(value) ? null : String(value).trim();
}

// Validates and normalises one student. With { partial: true } only the
// supplied fields are checked (used for inline edits / PATCH).
export function validateStudent(input, { partial = false } = {}) {
  const errors = [];
  const value = {};
  const has = (field) => Object.prototype.hasOwnProperty.call(input || {}, field);
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Student record must be an object.'], value };
  }

  if (!partial || has('id')) {
    const id = toTrimmedOrNull(input.id);
    if (!id) errors.push('Student ID is required.');
    else if (!ID_PATTERN.test(id)) errors.push(`Invalid student ID "${id}" (letters, numbers, - and _ only).`);
    value.id = id;
  }
  if (!partial || has('name')) {
    const name = toTrimmedOrNull(input.name);
    if (!name) errors.push('Student name is required.');
    else if (name.length > 100) errors.push('Student name must be 100 characters or fewer.');
    value.name = name;
  }

  for (const field of ['email', 'guardianEmail']) {
    if (!partial || has(field)) {
      const email = toTrimmedOrNull(input[field]);
      if (email && !EMAIL_PATTERN.test(email)) errors.push(`Invalid ${field === 'email' ? 'student' : 'guardian'} email "${email}".`);
      value[field] = email ? email.toLowerCase() : null;
    }
  }
  for (const field of ['phone', 'guardianPhone']) {
    if (!partial || has(field)) {
      const phone = toTrimmedOrNull(input[field]);
      if (phone && !PHONE_PATTERN.test(phone)) errors.push(`Invalid ${field === 'phone' ? 'student' : 'guardian'} phone "${phone}".`);
      value[field] = phone;
    }
  }
  if (!partial || has('guardianName')) value.guardianName = toTrimmedOrNull(input.guardianName);
  if (!partial || has('cohortId')) {
    const cohortId = toTrimmedOrNull(input.cohortId);
    if (cohortId && !ID_PATTERN.test(cohortId)) errors.push(`Invalid cohort ID "${cohortId}".`);
    value.cohortId = cohortId;
  }
  if (!partial || has('status')) {
    const status = toTrimmedOrNull(input.status)?.toUpperCase() || STUDENT_STATUS.ACTIVE;
    if (!Object.values(STUDENT_STATUS).includes(status)) errors.push(`Status must be ACTIVE or INACTIVE.`);
    value.status = status;
  }

  for (const field of NUMERIC_FIELDS) {
    if (partial && !has(field)) continue;
    const n = toNumberOrNull(input[field]);
    if (Number.isNaN(n)) errors.push(`${field} must be a number.`);
    value[field] = Number.isNaN(n) ? null : n;
  }

  const v = value;
  if (v.attendancePercentage !== null && v.attendancePercentage !== undefined && (v.attendancePercentage < 0 || v.attendancePercentage > 100)) {
    errors.push('Attendance percentage must be between 0 and 100.');
  }
  for (const field of ['totalAssignments', 'submittedAssignments', 'lateAssignments']) {
    if (v[field] !== null && v[field] !== undefined) {
      if (v[field] < 0) errors.push(`${field} cannot be negative.`);
      if (!Number.isInteger(v[field])) errors.push(`${field} must be a whole number.`);
    }
  }
  // For edits, callers validate the merged record so cross-field rules hold.
  const { totalAssignments: total, submittedAssignments: submitted, lateAssignments: late } = v;
  if (total != null && submitted != null && submitted > total) {
    errors.push('Submitted assignments cannot exceed expected assignments.');
  }
  if (late != null && submitted != null && late > submitted) {
    errors.push('Late submissions cannot exceed submitted assignments.');
  }
  if (v.evaluationScore != null && (v.evaluationScore < 0 || v.evaluationScore > SCORE_LIMITS.evaluation)) {
    errors.push(`Evaluation score must be between 0 and ${SCORE_LIMITS.evaluation}.`);
  }
  if (v.vivaScore != null && (v.vivaScore < 0 || v.vivaScore > SCORE_LIMITS.viva)) {
    errors.push(`Viva score must be between 0 and ${SCORE_LIMITS.viva}.`);
  }

  if (partial) {
    for (const key of Object.keys(value)) if (!has(key)) delete value[key];
  }
  return { valid: errors.length === 0, errors, value };
}

// Validates a whole dataset. Accepts:
//  - the PRD format { cohort: {...}, students: [...] }
//  - a multi-cohort format { cohorts: [...], students: [...] }
//  - a plain array of students
// Invalid rows are skipped and reported; duplicates are rejected.
export function validateDataset(data, { defaultCohortId = null } = {}) {
  const errors = [];
  if (data === null || typeof data !== 'object') {
    return { valid: false, cohorts: [], students: [], errors: ['Data format is invalid: expected a JSON object or array.'] };
  }

  let rawCohorts = [];
  let rawStudents;
  if (Array.isArray(data)) rawStudents = data;
  else {
    if (data.cohort) rawCohorts = [data.cohort];
    if (Array.isArray(data.cohorts)) rawCohorts = rawCohorts.concat(data.cohorts);
    if (!Array.isArray(data.students)) {
      return { valid: false, cohorts: [], students: [], errors: ['Data format is invalid: "students" must be an array.'] };
    }
    rawStudents = data.students;
  }

  const cohorts = [];
  const cohortIds = new Set();
  rawCohorts.forEach((c, i) => {
    const id = toTrimmedOrNull(c?.id);
    const name = toTrimmedOrNull(c?.name);
    if (!id || !ID_PATTERN.test(id)) return errors.push(`Cohort #${i + 1}: invalid or missing ID.`);
    if (!name) return errors.push(`Cohort ${id}: name is required.`);
    if (cohortIds.has(id)) return errors.push(`Cohort ${id}: duplicate cohort ID.`);
    cohortIds.add(id);
    cohorts.push({ id, name, startDate: c.startDate || null, endDate: c.endDate || null, mentor: c.mentor || null });
  });
  const singleCohortId = rawCohorts.length === 1 ? cohorts[0]?.id : null;

  const students = [];
  const studentIds = new Set();
  rawStudents.forEach((raw, i) => {
    const withCohort = { ...raw, cohortId: raw?.cohortId ?? singleCohortId ?? defaultCohortId };
    const { valid, errors: rowErrors, value } = validateStudent(withCohort);
    const label = value.id ? `Student ${value.id}` : `Row ${i + 1}`;
    if (!valid) {
      errors.push(...rowErrors.map((e) => `${label}: ${e}`));
      return;
    }
    if (studentIds.has(value.id)) {
      errors.push(`${label}: duplicate student ID, row skipped.`);
      return;
    }
    if (!value.cohortId) {
      errors.push(`${label}: no cohort ID given.`);
      return;
    }
    studentIds.add(value.id);
    students.push(value);
  });

  return { valid: errors.length === 0, cohorts, students, errors };
}
