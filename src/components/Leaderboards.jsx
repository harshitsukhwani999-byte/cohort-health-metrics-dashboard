import { priorityAttention, topPerformers } from '../utils/index.js';
import { fmtNum, fmtPct, initials } from '../utils/format.js';
import { EmptyState } from './StateViews.jsx';

export default function Leaderboards({ students, outreach, onSelect }) {
  const top = topPerformers(students, 3);
  const urgent = priorityAttention(students, 3);

  return (
    <div className="row g-3">
      <div className="col-lg-6">
        <div className="card panel shadow-sm">
          <div className="card-header d-flex justify-content-between">
            <span>
              <i className="bi bi-trophy me-2 text-warning" />
              Top cohort performers
            </span>
            <span className="small text-body-secondary fw-normal">Evaluation + viva</span>
          </div>
          <ul className="list-group list-group-flush">
            {top.length === 0 && <EmptyState icon="bi-trophy" title="No scores recorded yet" />}
            {top.map((s, i) => (
              <li key={s.id} className="list-group-item d-flex align-items-center gap-3 py-3">
                <span className={`rank-badge rank-${i + 1}`}>{i + 1}</span>
                <div className="flex-grow-1 min-w-0">
                  <button type="button" className="btn btn-link p-0 fw-semibold text-decoration-none text-truncate" onClick={() => onSelect(s)}>
                    {s.name}
                  </button>
                  <div className="small text-body-secondary">
                    {s.id} · Eval {fmtNum(s.evaluationScore)}/100 · Viva {fmtNum(s.vivaScore)}/20
                  </div>
                </div>
                <div className="text-end">
                  <div className="fw-bold fs-5">{fmtPct(s.combinedScore)}</div>
                  <div className="small text-body-secondary">combined</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="col-lg-6">
        <div className="card panel shadow-sm">
          <div className="card-header d-flex justify-content-between">
            <span>
              <i className="bi bi-exclamation-diamond me-2 text-danger" />
              Priority attention needed
            </span>
            <span className="small text-body-secondary fw-normal">Lowest attendance first</span>
          </div>
          <ul className="list-group list-group-flush">
            {urgent.length === 0 && <EmptyState icon="bi-emoji-smile" title="No at-risk learners">Everyone meets both thresholds.</EmptyState>}
            {urgent.map((s) => (
              <li key={s.id} className="list-group-item py-3">
                <div className="d-flex align-items-center gap-3">
                  <span className="rank-badge bg-danger-subtle text-danger-emphasis">{initials(s.name)}</span>
                  <div className="flex-grow-1 min-w-0">
                    <button type="button" className="btn btn-link p-0 fw-semibold text-decoration-none" onClick={() => onSelect(s)}>
                      {s.name}
                    </button>
                    <div className="small">
                      <span className="pct-risk">Attendance {fmtPct(s.attendance.percentage)}</span>
                      <span className="text-body-secondary"> · Submissions {fmtPct(s.submission.percentage)}</span>
                    </div>
                    <div className="small text-body-secondary text-truncate">
                      <i className="bi bi-person-hearts me-1" />
                      {s.guardianName || 'No guardian on file'}
                      {s.guardianPhone ? ` · ${s.guardianPhone}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-success btn-sm"
                    disabled={!s.guardianPhone}
                    onClick={() => outreach.call(s, 'GUARDIAN')}
                    title={s.guardianPhone ? `Call ${s.guardianName || 'guardian'}` : 'No guardian phone on file'}
                  >
                    <i className="bi bi-telephone-fill" />
                    <span className="d-none d-sm-inline ms-1">Call parent</span>
                  </button>
                </div>
                <div className="mt-2 d-flex flex-wrap gap-1">
                  {s.reasons.map((r) => (
                    <span key={r} className="badge rounded-pill bg-danger-subtle text-danger-emphasis fw-normal">
                      {r}
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
