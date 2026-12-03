import { useEffect, useState } from 'react';
import { CHANNEL_LABELS } from '../utils/index.js';
import { useOutreachLog, useOutreachMutations } from '../hooks/useDashboardData.js';
import { useTheme } from '../context/ThemeContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { fmtDateTime } from '../utils/format.js';
import { EmptyState, ErrorState, Loading } from './StateViews.jsx';

const CHANNEL_ICONS = {
  CALL: 'bi-telephone-fill text-primary',
  WHATSAPP: 'bi-whatsapp text-success',
  EMAIL: 'bi-envelope-fill text-danger',
  BULK_EMAIL: 'bi-megaphone-fill text-danger',
};
const RECIPIENT_LABELS = { STUDENT: 'Student', GUARDIAN: 'Parent', STUDENT_AND_GUARDIAN: 'Student + parent' };

// Alerts & Calls drawer: audit log of every outreach action.
export default function OutreachDrawer({ open, onClose, cohortNames }) {
  const { data: logs, isLoading, error, refetch } = useOutreachLog();
  const { setStatus } = useOutreachMutations();
  const { theme, toggle } = useTheme();
  const notify = useToast();
  const [filter, setFilter] = useState('ALL');

  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [open, onClose]);

  if (!open) return null;
  const list = (logs || []).filter((l) => filter === 'ALL' || l.status === filter);
  const pending = (logs || []).filter((l) => l.status === 'PENDING').length;

  const toggleStatus = (log) =>
    setStatus.mutate(
      { id: log.id, status: log.status === 'ANSWERED' ? 'PENDING' : 'ANSWERED' },
      { onError: (err) => notify(err.message, 'danger') },
    );

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <div className="offcanvas offcanvas-end show-drawer" tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="drawer-title" style={{ width: 420, maxWidth: '100vw' }}>
        <div className="offcanvas-header border-bottom">
          <h5 className="offcanvas-title" id="drawer-title">
            <i className="bi bi-bell me-2" />
            Alerts &amp; Calls
          </h5>
          <div className="d-flex align-items-center gap-2">
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={toggle} title="Dark / Light mode">
              <i className={`bi ${theme === 'dark' ? 'bi-sun' : 'bi-moon-stars'} me-1`} />
              {theme === 'dark' ? 'Light' : 'Dark'}
            </button>
            <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
          </div>
        </div>
        <div className="px-3 pt-3">
          <div className="btn-group btn-group-sm w-100" role="group" aria-label="Filter log">
            {[
              ['ALL', `All (${logs?.length || 0})`],
              ['PENDING', `Follow-up (${pending})`],
              ['ANSWERED', 'Answered'],
            ].map(([key, label]) => (
              <button key={key} type="button" className={`btn ${filter === key ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setFilter(key)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="offcanvas-body">
          {isLoading && <Loading />}
          {error && <ErrorState error={error} onRetry={refetch} title="Could not load the log" />}
          {!isLoading && !error && list.length === 0 && (
            <EmptyState icon="bi-journal" title="No outreach logged yet">
              Calls, WhatsApp messages and Auto-Mails you open are recorded here.
            </EmptyState>
          )}
          {list.map((log) => (
            <div key={log.id} className={`log-item ${log.status === 'ANSWERED' ? 'answered' : 'pending'} bg-body rounded-2 border p-2 mb-2`}>
              <div className="d-flex justify-content-between align-items-start gap-2">
                <div className="min-w-0">
                  <div className="fw-semibold">
                    <i className={`bi ${CHANNEL_ICONS[log.channel]} me-2`} aria-hidden="true" />
                    {CHANNEL_LABELS[log.channel]} · {log.studentName}
                  </div>
                  <div className="small text-body-secondary text-break">
                    {RECIPIENT_LABELS[log.recipientType] || log.recipientType}: {log.recipient}
                  </div>
                  <div className="small text-body-secondary">
                    {fmtDateTime(log.createdAt)} · {cohortNames[log.cohortId] || log.cohortId}
                  </div>
                </div>
                <button
                  type="button"
                  className={`btn btn-sm flex-shrink-0 ${log.status === 'ANSWERED' ? 'btn-success' : 'btn-outline-success'}`}
                  onClick={() => toggleStatus(log)}
                  disabled={setStatus.isPending}
                  title={log.status === 'ANSWERED' ? 'Click to mark as pending again' : 'Mark as answered'}
                >
                  {log.status === 'ANSWERED' ? 'Answered ✓' : 'Mark Answered'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
