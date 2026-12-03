import { Router } from 'express';
import { studentsToReportCsv, validateDataset } from '../../../src/utils/index.js';
import { asyncHandler, badRequest } from '../lib/errors.js';
import { permittedCohorts } from '../lib/access.js';
import { requireRole } from '../middleware/auth.js';
import { applyListQuery, cohortMetrics, loadCohortForUser, studentMetrics } from './helpers.js';

export function cohortsRouter({ repo, config }) {
  const router = Router();
  const { thresholds } = config;

  // GET /api/cohorts - permitted cohorts with summary metrics (for comparison).
  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const cohorts = permittedCohorts(req.user, await repo.listCohorts());
      const students = await repo.listStudents(cohorts.map((c) => c.id));
      res.json({
        thresholds,
        cohorts: cohorts.map((c) => ({
          ...c,
          metrics: cohortMetrics(students.filter((s) => s.cohortId === c.id), c.id, thresholds),
        })),
      });
    }),
  );

  // GET /api/cohorts/:id/metrics
  router.get(
    '/:id/metrics',
    asyncHandler(async (req, res) => {
      const cohort = await loadCohortForUser(repo, req.user, req.params.id);
      const students = await repo.listStudents([cohort.id]);
      res.json(cohortMetrics(students, cohort.id, thresholds));
    }),
  );

  // GET /api/cohorts/:id/students?q=&onlyAtRisk=true&sort=attendance&dir=asc
  router.get(
    '/:id/students',
    asyncHandler(async (req, res) => {
      const cohort = await loadCohortForUser(repo, req.user, req.params.id);
      const metrics = studentMetrics(await repo.listStudents([cohort.id]), thresholds);
      res.json({ cohortId: cohort.id, students: applyListQuery(metrics, req.query) });
    }),
  );

  // GET /api/cohorts/:id/export - same permission check as the dashboard.
  router.get(
    '/:id/export',
    asyncHandler(async (req, res) => {
      const cohort = await loadCohortForUser(repo, req.user, req.params.id);
      const rows = applyListQuery(studentMetrics(await repo.listStudents([cohort.id]), thresholds), req.query);
      if (rows.length === 0) throw badRequest('NO_DATA_TO_EXPORT', 'There are no records to export for the current filters.');
      const stamp = new Date().toISOString().slice(0, 10);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="cohort-${cohort.id}-health-${stamp}.csv"`);
      res.send(`\uFEFF${studentsToReportCsv(rows)}`);
    }),
  );

  // POST /api/cohorts/:id/import { students: [...] } - Program Lead only.
  router.post(
    '/:id/import',
    requireRole('PROGRAM_LEAD'),
    asyncHandler(async (req, res) => {
      const cohort = await loadCohortForUser(repo, req.user, req.params.id);
      const raw = Array.isArray(req.body) ? req.body : req.body?.students;
      if (!Array.isArray(raw) || raw.length === 0) throw badRequest('INVALID_IMPORT', 'Provide a non-empty "students" array.');
      if (raw.length > 2000) throw badRequest('INVALID_IMPORT', 'Import at most 2000 students at a time.');
      // Every imported row goes into this cohort regardless of its cohortId.
      const { students, errors } = validateDataset(raw.map((s) => ({ ...s, cohortId: cohort.id })));
      // Do not let an import silently move a student out of a cohort the user cannot see.
      const moving = [];
      for (const s of students) {
        const existing = await repo.getStudent(s.id);
        if (existing && existing.cohortId !== cohort.id) moving.push(s.id);
      }
      if (moving.length) errors.push(...moving.map((id) => `Student ${id}: already enrolled in another cohort, row skipped.`));
      const accepted = students.filter((s) => !moving.includes(s.id));
      const result = accepted.length ? await repo.upsertStudents(accepted) : { created: 0, updated: 0 };
      res.status(accepted.length ? 201 : 400).json({ ...result, skipped: raw.length - accepted.length, errors });
    }),
  );

  return router;
}
