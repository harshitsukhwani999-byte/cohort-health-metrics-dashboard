import { useState } from 'react';
import Modal from './Modal.jsx';
import StudentEditForm from './StudentEditForm.jsx';
import StudentPerformanceChart from './StudentPerformanceChart.jsx';
import StandingBadge from './StandingBadge.jsx';
import OutreachMenu from './OutreachMenu.jsx';
import { Loading } from './StateViews.jsx';
import { useStudentHistory } from '../hooks/useDashboardData.js';
import { fmtNum, fmtPct, pctClass } from '../utils/format.js';

function ScoreCard({ label, value, sub, className = '' }) {
  return (
    <div className="col-6 col-md-3">
      <div className="border rounded-3 p-2 h-100 text-center">
        <div className="small text-body-secondary">{label}</div>
        <div className={`fs-4 fw-bold ${className}`}>{value}</div>
        {sub && <div className="small text-body-secondary">{sub}</div>}
      </div>
    </div>
  );
}

function Contact({ icon, label, value, href }) {
  return (
    <div className="d-flex align-items-center gap-2 small mb-1">
      <i className={`bi ${icon} text-body-secondary`} aria-hidden="true" />
      <span className="text-body-secondary">{label}:</span>
      {value ? (href ? <a href={href}>{value}</a> : <span>{value}</span>) : <span className="text-body-secondary">Not on file</span>}
    </div>
  );
}

const STATUS_BADGE = {
  PRESENT: 'text-bg-success',
  ABSENT: 'text-bg-danger',
  EXCUSED: 'text-bg-secondary',
  SUBMITTED: 'text-bg-success',
  LATE: 'text-bg-warning',
  PENDING: 'text-bg-secondary',
};

function History({ studentId }) {
  const { data, isLoading, error } = useStudentHistory(studentId);
  if (isLoading) return <Loading label="Loading history…" />;
  if (error) return <div className="text-danger small">Could not load history: {error.message}</div>;
  if (!data.attendance.length && !data.submissions.length) {
    return <div className="small text-body-secondary">Session-level history is not available for this learner (summary values only).</div>;
  }
  return (
    <div className="row g-3">
      <div className="col-md-6">
        <h6 className="small text-uppercase text-body-secondary">Attendance ({data.attendance.length} sessions)</h6>
        <div className="d-flex flex-wrap gap-1">
          {data.attendance.map((a) => (
            <span key={a.id || a.date} className={`badge ${STATUS_BADGE[a.status]}`} title={`${a.date}: ${a.status}`}>
              {a.date.slice(5)}
            </span>
          ))}
        </div>
      </div>
      <div className="col-md-6">
        <h6 className="small text-uppercase text-body-secondary">Submissions</h6>
        <table className="table table-sm small mb-0">
          <tbody>
            {data.submissions.map((r) => (
              <tr key={r.id || r.assignmentId}>
                <td>Week {r.week}</td>
                <td>{r.assignmentId}</td>
                <td>
                  <span className={`badge ${STATUS_BADGE[r.status]}`}>{r.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function StudentDetailModal({ student: s, students, thresholds, outreach, onSave, onClose }) {
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSave(patch) {
    await onSave(patch);
    setEditing(false);
    setSaved(true);
  }

  return (
    <Modal
      title={
        <span className="d-flex align-items-center gap-2 flex-wrap">
          {s.name} <span className="text-body-secondary fs-6">{s.id}</span> <StandingBadge student={s} />
        </span>
      }
      onClose={onClose}
      size="modal-lg"
      footer={
        editing ? null : (
          <>
            <OutreachMenu student={s} outreach={outreach} size="md" align="start" dropUp />
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setSaved(false);
                setEditing(true);
              }}
            >
              <i className="bi bi-pencil-square me-1" />
              Edit details
            </button>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Close
            </button>
          </>
        )
      }
    >
      {editing ? (
        <StudentEditForm student={s} onSave={handleSave} onCancel={() => setEditing(false)} />
      ) : (
        <div className="fade-in-up">
          {saved && (
            <div className="alert alert-success py-2 small d-flex align-items-center gap-2">
              <i className="bi bi-check-circle" />
              Changes saved. The dashboard, charts and directory now use the updated details.
            </div>
          )}
          {s.atRisk && (
            <div className="alert alert-danger py-2">
              <strong>At-risk reasons:</strong> {s.reasons.join(' · ')}
              <div className="small mt-1">This flag is a prompt for human review, not a prediction.</div>
            </div>
          )}
          {s.notes?.length > 0 && <div className="alert alert-warning py-2 small">{s.notes.join(' · ')}</div>}

          <div className="row g-2 mb-3">
            <ScoreCard
              label="Attendance"
              value={fmtPct(s.attendance.percentage)}
              className={pctClass(s.attendance.percentage, thresholds.attendance)}
              sub={s.attendance.source === 'records' ? `${s.attendance.present}/${s.attendance.eligible} sessions${s.attendance.excused ? `, ${s.attendance.excused} excused` : ''}` : `min ${thresholds.attendance}%`}
            />
            <ScoreCard
              label="Submissions"
              value={fmtPct(s.submission.percentage)}
              className={pctClass(s.submission.percentage, thresholds.submission)}
              sub={`${fmtNum(s.submission.completed)}/${fmtNum(s.submission.expected)} · ${s.submission.late || 0} late`}
            />
            <ScoreCard label="Evaluation" value={fmtNum(s.evaluationScore)} sub="out of 100" className="text-eval" />
            <ScoreCard label="Viva" value={fmtNum(s.vivaScore)} sub="out of 20" className="text-viva" />
          </div>

          <div className="border rounded-3 p-3 mb-3">
            <h6 className="mb-2">
              <i className="bi bi-bar-chart me-1" />
              Evaluation &amp; viva performance
            </h6>
            <StudentPerformanceChart student={s} students={students} />
          </div>

          <div className="row g-3 mb-3">
            <div className="col-md-6">
              <div className="border rounded-3 p-3 h-100">
                <h6 className="mb-2">
                  <i className="bi bi-person me-1" />
                  Student contact
                </h6>
                <Contact icon="bi-envelope" label="Email" value={s.email} href={s.email && `mailto:${s.email}`} />
                <Contact icon="bi-telephone" label="Phone" value={s.phone} />
                <Contact icon="bi-collection" label="Batch" value={s.cohortId} />
                <Contact icon="bi-toggle-on" label="Status" value={s.status === 'ACTIVE' ? 'Active' : 'Inactive'} />
              </div>
            </div>
            <div className="col-md-6">
              <div className="border rounded-3 p-3 h-100">
                <h6 className="mb-2">
                  <i className="bi bi-person-hearts me-1" />
                  Parent / guardian
                </h6>
                <Contact icon="bi-person" label="Name" value={s.guardianName} />
                <Contact icon="bi-telephone" label="Phone" value={s.guardianPhone} />
                <Contact icon="bi-envelope" label="Email" value={s.guardianEmail} href={s.guardianEmail && `mailto:${s.guardianEmail}`} />
              </div>
            </div>
          </div>

          <History studentId={s.id} />
        </div>
      )}
    </Modal>
  );
}
