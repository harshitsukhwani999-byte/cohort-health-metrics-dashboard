import { Router } from 'express';
import { computeStudentMetrics, validateStudent } from '../../../src/utils/index.js';
import { asyncHandler, badRequest } from '../lib/errors.js';
import { requireRole } from '../middleware/auth.js';
import { loadCohortForUser, loadStudentForUser } from './helpers.js';

const EDITABLE = [
  'id', 'name', 'email', 'phone', 'guardianName', 'guardianPhone', 'guardianEmail', 'cohortId', 'status',
  'attendancePercentage', 'totalAssignments', 'submittedAssignments', 'lateAssignments', 'evaluationScore', 'vivaScore',
];

function stripRecords(student) {
  const rest = { ...student };
  delete rest.attendanceRecords;
  delete rest.submissionRecords;
  return rest;
}

export function studentsRouter({ repo, config }) {
  const router = Router();
  const { thresholds } = config;
  const withMetrics = (s) => computeStudentMetrics(s, { thresholds });

  // GET /api/students/:id - details, metrics and at-risk reasons.
  router.get(
    '/:id',
    asyncHandler(async (req, res) => {
      const student = await loadStudentForUser(repo, req.user, req.params.id);
      res.json({ student: withMetrics(student) });
    }),
  );

  router.get(
    '/:id/attendance',
    asyncHandler(async (req, res) => {
      const student = await loadStudentForUser(repo, req.user, req.params.id);
      res.json({ studentId: student.id, records: await repo.getAttendance(student.id) });
    }),
  );

  router.get(
    '/:id/submissions',
    asyncHandler(async (req, res) => {
      const student = await loadStudentForUser(repo, req.user, req.params.id);
      res.json({ studentId: student.id, records: await repo.getSubmissions(student.id) });
    }),
  );

  // POST /api/students - enroll (Program Lead only).
  router.post(
    '/',
    requireRole('PROGRAM_LEAD'),
    asyncHandler(async (req, res) => {
      const { valid, errors, value } = validateStudent(req.body);
      if (!valid) throw badRequest('INVALID_STUDENT', 'Please fix the highlighted fields.', errors);
      if (!value.cohortId) throw badRequest('INVALID_COHORT_ID', 'Please choose a cohort.');
      await loadCohortForUser(repo, req.user, value.cohortId);
      if (await repo.getStudent(value.id)) throw badRequest('DUPLICATE_STUDENT_ID', `Student ID ${value.id} already exists.`);
      const created = await repo.createStudent(value);
      res.status(201).json({ student: withMetrics(created) });
    }),
  );

  // PATCH /api/students/:id - edit details or academic metrics (Program Lead).
  router.patch(
    '/:id',
    requireRole('PROGRAM_LEAD'),
    asyncHandler(async (req, res) => {
      const existing = await loadStudentForUser(repo, req.user, req.params.id);
      const patch = {};
      for (const key of EDITABLE) if (req.body && Object.prototype.hasOwnProperty.call(req.body, key)) patch[key] = req.body[key];
      if (Object.keys(patch).length === 0) throw badRequest('EMPTY_UPDATE', 'No editable fields were provided.');
      // Validate the merged record so cross-field rules (submitted <= expected) hold.
      const { valid, errors, value } = validateStudent({ ...stripRecords(existing), ...patch });
      if (!valid) throw badRequest('INVALID_STUDENT', 'Please fix the highlighted fields.', errors);
      if (value.cohortId !== existing.cohortId) {
        await loadCohortForUser(repo, req.user, value.cohortId);
      }
      // A new student ID must not clash with another student.
      if (value.id !== existing.id && (await repo.getStudent(value.id))) {
        throw badRequest('DUPLICATE_STUDENT_ID', `Student ID ${value.id} already exists.`);
      }
      const changes = {};
      for (const key of Object.keys(patch)) changes[key] = value[key];
      const updated = await repo.updateStudent(existing.id, changes);
      res.json({ student: withMetrics(updated) });
    }),
  );

  // DELETE /api/students/:id (Program Lead).
  router.delete(
    '/:id',
    requireRole('PROGRAM_LEAD'),
    asyncHandler(async (req, res) => {
      const existing = await loadStudentForUser(repo, req.user, req.params.id);
      await repo.deleteStudent(existing.id);
      res.status(204).end();
    }),
  );

  return router;
}
