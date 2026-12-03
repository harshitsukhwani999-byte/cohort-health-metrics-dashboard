import { useState } from 'react';
import StandingBadge from './StandingBadge.jsx';
import OutreachMenu from './OutreachMenu.jsx';
import { fmtNum, fmtPct, pctClass } from '../utils/format.js';

function MiniBar({ value, threshold }) {
  if (value === null || value === undefined) return null;
  return (
    <div className="mini-bar mt-1" aria-hidden="true">
      <span style={{ width: `${Math.min(value, 100)}%`, background: value < threshold ? 'var(--chd-risk)' : 'var(--chd-ok)' }} />
    </div>
  );
}

const toInput = (v) => (v === null || v === undefined ? '' : String(v));

// One learner row. Program Leads can switch it into inline-edit mode to
// change academic metrics; values are validated by the shared rules.
export default function StudentRow({ student: s, thresholds, isLead, outreach, onView, onDelete, onSave }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({});
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState(null);
  const attendanceFromRecords = s.attendance.source === 'records';
  const submissionsFromRecords = s.submission.source === 'records';

  function startEdit() {
    setDraft({
      attendancePercentage: toInput(s.attendance.percentage),
      submittedAssignments: toInput(s.submission.completed),
      totalAssignments: toInput(s.submission.expected),
      evaluationScore: toInput(s.evaluationScore),
      vivaScore: toInput(s.vivaScore),
    });
    setErrors(null);
    setEditing(true);
  }

  async function save() {
    const patch = { evaluationScore: draft.evaluationScore, vivaScore: draft.vivaScore };
    if (!attendanceFromRecords) patch.attendancePercentage = draft.attendancePercentage;
    if (!submissionsFromRecords) {
      patch.submittedAssignments = draft.submittedAssignments;
      patch.totalAssignments = draft.totalAssignments;
    }
    setSaving(true);
    try {
      await onSave(s.id, patch);
      setEditing(false);
    } catch (err) {
      setErrors(err.details?.length ? err.details : [err.message]);
    } finally {
      setSaving(false);
    }
  }

  const input = (field, props = {}) => (
    <input
      type="number"
      className="form-control form-control-sm inline-input"
      value={draft[field]}
      onChange={(e) => setDraft((d) => ({ ...d, [field]: e.target.value }))}
      onKeyDown={(e) => {
        if (e.key === 'Enter') save();
        if (e.key === 'Escape') setEditing(false);
      }}
      aria-label={field}
      {...props}
    />
  );

  return (
    <>
      <tr className={s.atRisk ? 'row-risk' : ''}>
        <td>
          <button type="button" className="btn btn-link p-0 fw-semibold text-decoration-none" onClick={() => onView(s)}>
            {s.name}
          </button>
          <div className="small text-body-secondary">
            {s.id}
            {s.guardianName ? ` · Parent: ${s.guardianName}` : ''}
          </div>
        </td>
        <td>
          {editing ? (
            input('attendancePercentage', { min: 0, max: 100, step: 0.1, disabled: attendanceFromRecords, title: attendanceFromRecords ? 'Computed from attendance records' : undefined })
          ) : (
            <>
              <span className={pctClass(s.attendance.percentage, thresholds.attendance)}>{fmtPct(s.attendance.percentage)}</span>
              <MiniBar value={s.attendance.percentage} threshold={thresholds.attendance} />
            </>
          )}
        </td>
        <td>
          {editing ? (
            <div className="d-flex align-items-center gap-1">
              {input('submittedAssignments', { min: 0, step: 1, disabled: submissionsFromRecords })}
              <span>/</span>
              {input('totalAssignments', { min: 0, step: 1, disabled: submissionsFromRecords })}
            </div>
          ) : (
            <>
              <span className={pctClass(s.submission.percentage, thresholds.submission)}>{fmtPct(s.submission.percentage)}</span>
              <span className="small text-body-secondary ms-1">
                ({fmtNum(s.submission.completed)}/{fmtNum(s.submission.expected)}
                {s.submission.late ? `, ${s.submission.late} late` : ''})
              </span>
            </>
          )}
        </td>
        <td>{editing ? input('evaluationScore', { min: 0, max: 100, step: 0.5 }) : fmtNum(s.evaluationScore)}</td>
        <td>{editing ? input('vivaScore', { min: 0, max: 20, step: 0.5 }) : fmtNum(s.vivaScore)}</td>
        <td>
          <StandingBadge student={s} />
        </td>
        <td className="text-end">
          {editing ? (
            <div className="btn-group btn-group-sm">
              <button type="button" className="btn btn-primary" onClick={save} disabled={saving}>
                {saving ? <span className="spinner-border spinner-border-sm" /> : <i className="bi bi-check-lg" />} Save
              </button>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setEditing(false)} disabled={saving}>
                Cancel
              </button>
            </div>
          ) : (
            <div className="d-inline-flex gap-1">
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => onView(s)} title="View details">
                <i className="bi bi-eye" />
              </button>
              <OutreachMenu student={s} outreach={outreach} />
              {isLead && (
                <>
                  <button type="button" className="btn btn-sm btn-outline-primary" onClick={startEdit} title="Edit metrics inline">
                    <i className="bi bi-pencil" />
                  </button>
                  <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => onDelete(s)} title="Remove learner">
                    <i className="bi bi-trash" />
                  </button>
                </>
              )}
            </div>
          )}
        </td>
      </tr>
      {editing && errors && (
        <tr>
          <td colSpan={7} className="py-1">
            <div className="text-danger small">{errors.join(' ')}</div>
          </td>
        </tr>
      )}
    </>
  );
}
