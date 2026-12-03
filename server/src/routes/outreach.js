import { Router } from 'express';
import { asyncHandler, badRequest, notFound } from '../lib/errors.js';
import { assertCohortAccess, canViewCohort } from '../lib/access.js';
import { loadStudentForUser } from './helpers.js';

const CHANNELS = ['CALL', 'WHATSAPP', 'EMAIL', 'BULK_EMAIL'];
const RECIPIENT_TYPES = ['STUDENT', 'GUARDIAN', 'STUDENT_AND_GUARDIAN'];

// Outreach audit log. The server only records that a user opened a call,
// WhatsApp or email draft; it never sends messages itself (automated
// delivery is out of scope in the PRD).
export function outreachRouter({ repo }) {
  const router = Router();

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const { cohortId } = req.query;
      const cohorts = await repo.listCohorts();
      let ids = cohorts.filter((c) => canViewCohort(req.user, c.id)).map((c) => c.id);
      if (cohortId) {
        assertCohortAccess(req.user, cohortId);
        ids = [cohortId];
      }
      res.json({ logs: await repo.listOutreach(ids) });
    }),
  );

  // POST /api/outreach { entries: [{ studentId, channel, recipient, recipientType }] }
  router.post(
    '/',
    asyncHandler(async (req, res) => {
      const entries = Array.isArray(req.body?.entries) ? req.body.entries : [req.body];
      if (entries.length === 0 || entries.length > 500) throw badRequest('INVALID_OUTREACH', 'Provide between 1 and 500 entries.');
      const toCreate = [];
      for (const e of entries) {
        if (!CHANNELS.includes(e?.channel)) throw badRequest('INVALID_OUTREACH', 'Unknown outreach channel.');
        if (!RECIPIENT_TYPES.includes(e?.recipientType)) throw badRequest('INVALID_OUTREACH', 'Unknown recipient type.');
        if (typeof e.recipient !== 'string' || !e.recipient.trim() || e.recipient.length > 500) {
          throw badRequest('INVALID_OUTREACH', 'Recipient is required.');
        }
        const student = await loadStudentForUser(repo, req.user, e.studentId);
        toCreate.push({
          studentId: student.id,
          studentName: student.name,
          cohortId: student.cohortId,
          channel: e.channel,
          recipient: e.recipient.trim(),
          recipientType: e.recipientType,
          createdById: req.user.id,
        });
      }
      res.status(201).json({ logs: await repo.createOutreach(toCreate) });
    }),
  );

  // PATCH /api/outreach/:id { status: "ANSWERED" | "PENDING" }
  router.patch(
    '/:id',
    asyncHandler(async (req, res) => {
      const log = await repo.getOutreach(req.params.id);
      if (!log) throw notFound('OUTREACH_NOT_FOUND', 'That outreach entry was not found.');
      assertCohortAccess(req.user, log.cohortId);
      const { status } = req.body || {};
      if (!['PENDING', 'ANSWERED'].includes(status)) throw badRequest('INVALID_STATUS', 'Status must be PENDING or ANSWERED.');
      res.json({ log: await repo.updateOutreach(log.id, { status }) });
    }),
  );

  return router;
}
