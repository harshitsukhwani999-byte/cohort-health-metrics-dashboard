import { useCallback } from 'react';
import { bulkWarningMailto, progressMessage, telLink, warningMailto, whatsappLink } from '../utils/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useOutreachMutations } from './useDashboardData.js';

function openLink(href, newTab = false) {
  if (newTab) window.open(href, '_blank', 'noopener,noreferrer');
  else window.location.href = href;
}

// One-click communication. The link is opened first (inside the click, so
// browsers do not block it) and the action is then written to the audit log.
export function useOutreach(cohortName) {
  const { user } = useAuth();
  const notify = useToast();
  const { log } = useOutreachMutations();
  const opts = { senderName: user?.name || 'Program Team', cohortName };

  const record = useCallback(
    (entries) =>
      log.mutate(entries, {
        onError: (err) => notify(`Action opened, but logging failed: ${err.message}`, 'warning'),
      }),
    [log, notify],
  );

  const call = useCallback(
    (student, who = 'STUDENT') => {
      const phone = who === 'GUARDIAN' ? student.guardianPhone : student.phone;
      const href = telLink(phone);
      if (!href) return notify(`No ${who === 'GUARDIAN' ? 'guardian' : 'student'} phone number on file.`, 'warning');
      openLink(href);
      record([{ studentId: student.id, channel: 'CALL', recipient: phone, recipientType: who }]);
    },
    [notify, record],
  );

  const whatsapp = useCallback(
    (student, who = 'GUARDIAN') => {
      const phone = who === 'GUARDIAN' ? student.guardianPhone : student.phone;
      const href = whatsappLink(phone, progressMessage(student, opts));
      if (!href) return notify('No phone number on file for WhatsApp.', 'warning');
      openLink(href, true);
      record([{ studentId: student.id, channel: 'WHATSAPP', recipient: phone, recipientType: who }]);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [notify, record, opts.senderName, opts.cohortName],
  );

  const email = useCallback(
    (student) => {
      if (!student.email && !student.guardianEmail) return notify('No email address on file.', 'warning');
      openLink(warningMailto(student, opts));
      const recipient = [student.email, student.guardianEmail && `cc ${student.guardianEmail}`].filter(Boolean).join(', ');
      record([{ studentId: student.id, channel: 'EMAIL', recipient, recipientType: student.guardianEmail ? 'STUDENT_AND_GUARDIAN' : 'STUDENT' }]);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [notify, record, opts.senderName, opts.cohortName],
  );

  const notifyAllAtRisk = useCallback(
    (atRiskStudents) => {
      const reachable = atRiskStudents.filter((s) => s.email || s.guardianEmail);
      if (reachable.length === 0) return notify('None of the at-risk learners have an email address on file.', 'warning');
      const { href } = bulkWarningMailto(reachable, opts);
      openLink(href);
      record(
        reachable.map((s) => ({
          studentId: s.id,
          channel: 'BULK_EMAIL',
          recipient: [s.email, s.guardianEmail].filter(Boolean).join(', '),
          recipientType: s.guardianEmail ? 'STUDENT_AND_GUARDIAN' : 'STUDENT',
        })),
      );
      const missing = atRiskStudents.length - reachable.length;
      notify(`Alert draft opened for ${reachable.length} at-risk learner(s)${missing ? `; ${missing} have no email on file` : ''}.`);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [notify, record, opts.senderName, opts.cohortName],
  );

  return { call, whatsapp, email, notifyAllAtRisk };
}
