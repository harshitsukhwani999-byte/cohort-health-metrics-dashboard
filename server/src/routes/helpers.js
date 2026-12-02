import { computeCohortMetrics, computeStudentMetrics, filterStudents, sortStudents } from '../../../src/utils/index.js';
import { assertCohortAccess } from '../lib/access.js';
import { badRequest, notFound } from '../lib/errors.js';

const ID_PATTERN = /^[A-Za-z0-9_-]{1,32}$/;

export function checkId(id, code, label) {
  if (!ID_PATTERN.test(String(id || ''))) throw badRequest(code, `Please provide a valid ${label} ID.`);
}

export async function loadCohortForUser(repo, user, cohortId) {
  checkId(cohortId, 'INVALID_COHORT_ID', 'cohort');
  const cohort = await repo.getCohort(cohortId);
  if (!cohort) throw notFound('COHORT_NOT_FOUND', `Cohort ${cohortId} was not found.`);
  assertCohortAccess(user, cohortId);
  return cohort;
}

export async function loadStudentForUser(repo, user, studentId) {
  checkId(studentId, 'INVALID_STUDENT_ID', 'student');
  const student = await repo.getStudent(studentId);
  if (!student) throw notFound('STUDENT_NOT_FOUND', `Student ${studentId} was not found.`);
  assertCohortAccess(user, student.cohortId);
  return student;
}

export function studentMetrics(students, thresholds) {
  return students.map((s) => computeStudentMetrics(s, { thresholds }));
}

export function cohortMetrics(students, cohortId, thresholds) {
  return computeCohortMetrics(studentMetrics(students, thresholds), cohortId);
}

// Optional query filters shared by the student list and export endpoints.
export function applyListQuery(metrics, query) {
  const { q = '', onlyAtRisk, sort, dir } = query;
  if (typeof q !== 'string' || q.length > 100) throw badRequest('INVALID_FILTER', 'Search text is invalid.');
  if (sort && !['name', 'evaluation', 'attendance', 'submission'].includes(sort)) {
    throw badRequest('INVALID_FILTER', 'Sort must be name, evaluation, attendance or submission.');
  }
  if (dir && !['asc', 'desc'].includes(dir)) throw badRequest('INVALID_FILTER', 'Direction must be asc or desc.');
  const filtered = filterStudents(metrics, { query: q, onlyAtRisk: onlyAtRisk === 'true' });
  return sortStudents(filtered, sort || 'name', dir || 'asc');
}
