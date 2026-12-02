import { useState } from 'react';
import { SCORE_LIMITS, validateStudent } from '../utils/index.js';

const toInput = (v) => (v === null || v === undefined ? '' : String(v));

// Which form field an error message belongs to, so it can be highlighted.
function fieldForError(message) {
  const m = message.toLowerCase();
  if (m.includes('evaluation')) return 'evaluationScore';
  if (m.includes('viva')) return 'vivaScore';
  if (m.includes('attendance')) return 'attendancePercentage';
  if (m.includes('late')) return 'lateAssignments';
  if (m.includes('submitted')) return 'submittedAssignments';
  if (m.includes('totalassignments') || m.includes('expected')) return 'totalAssignments';
  if (m.includes('student id')) return 'id';
  if (m.includes('student name')) return 'name';
  if (m.includes('guardian email')) return 'guardianEmail';
  if (m.includes('guardian phone')) return 'guardianPhone';
  if (m.includes('student email')) return 'email';
  if (m.includes('student phone')) return 'phone';
  return null;
}

function Field({ label, name, form, setForm, errors, type = 'text', col = 'col-md-6', hint, ...props }) {
  const error = errors[name];
  return (
    <div className={col}>
      <label className="form-label small fw-semibold mb-1" htmlFor={`edit-${name}`}>
        {label}
      </label>
      <input
        id={`edit-${name}`}
        type={type}
        className={`form-control form-control-sm ${error ? 'is-invalid' : ''}`}
        value={form[name]}
        onChange={(e) => setForm((f) => ({ ...f, [name]: e.target.value }))}
        {...props}
      />
      {error ? <div className="invalid-feedback">{error}</div> : hint && <div className="form-text">{hint}</div>}
    </div>
  );
}

// "Edit Details" form inside the student view: personal information and
// academic marks, validated with the same rules the API uses.
export default function StudentEditForm({ student: s, onSave, onCancel }) {
  const attendanceFromRecords = s.attendance.source === 'records';
  const submissionsFromRecords = s.submission.source === 'records';
  const [form, setForm] = useState({
    id: s.id,
    name: s.name,
    email: toInput(s.email),
    phone: toInput(s.phone),
    status: s.status,
    guardianName: toInput(s.guardianName),
    guardianPhone: toInput(s.guardianPhone),
    guardianEmail: toInput(s.guardianEmail),
    evaluationScore: toInput(s.evaluationScore),
    vivaScore: toInput(s.vivaScore),
    attendancePercentage: toInput(s.attendance.percentage),
    totalAssignments: toInput(s.submission.expected),
    submittedAssignments: toInput(s.submission.completed),
    lateAssignments: toInput(s.submission.late),
  });
  const [errors, setErrors] = useState({});
  const [generalErrors, setGeneralErrors] = useState([]);
  const [saving, setSaving] = useState(false);

  function buildPatch() {
    const patch = { ...form };
    if (attendanceFromRecords) delete patch.attendancePercentage;
    if (submissionsFromRecords) {
      delete patch.totalAssignments;
      delete patch.submittedAssignments;
      delete patch.lateAssignments;
    }
    return patch;
  }

  function showErrors(list) {
    const byField = {};
    const general = [];
    for (const msg of list) {
      const field = fieldForError(msg);
      if (field && !byField[field]) byField[field] = msg;
      else general.push(msg);
    }
    setErrors(byField);
    setGeneralErrors(general);
  }

  async function submit(e) {
    e.preventDefault();
    const patch = buildPatch();
    // Validate the full record before saving (marks in range, counts valid...).
    const { valid, errors: list } = validateStudent({ ...patch, cohortId: s.cohortId });
    if (!valid) return showErrors(list);
    setSaving(true);
    try {
      await onSave(patch);
    } catch (err) {
      showErrors(err.details?.length ? err.details : [err.message]);
      setSaving(false);
    }
  }

  const fp = { form, setForm, errors };

  return (
    <form onSubmit={submit} noValidate className="fade-in-up">
      {generalErrors.length > 0 && (
        <div className="alert alert-danger py-2 small">
          {generalErrors.map((er) => (
            <div key={er}>{er}</div>
          ))}
        </div>
      )}

      <div className="edit-section">
        <h6 className="edit-section-title">
          <i className="bi bi-person-vcard me-2" />
          Personal information
        </h6>
        <div className="row g-2">
          <Field label="Student ID" name="id" col="col-sm-4" required hint="Letters, numbers, - and _" {...fp} />
          <Field label="Student name" name="name" col="col-sm-8" required {...fp} />
          <Field label="Email" name="email" type="email" {...fp} />
          <Field label="Phone" name="phone" type="tel" {...fp} />
          <div className="col-md-6">
            <label className="form-label small fw-semibold mb-1" htmlFor="edit-status">
              Status
            </label>
            <select id="edit-status" className="form-select form-select-sm" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </div>
      </div>

      <div className="edit-section">
        <h6 className="edit-section-title">
          <i className="bi bi-person-hearts me-2" />
          Parent / guardian
        </h6>
        <div className="row g-2">
          <Field label="Name" name="guardianName" col="col-md-4" {...fp} />
          <Field label="Phone" name="guardianPhone" type="tel" col="col-md-4" {...fp} />
          <Field label="Email" name="guardianEmail" type="email" col="col-md-4" {...fp} />
        </div>
      </div>

      <div className="edit-section">
        <h6 className="edit-section-title">
          <i className="bi bi-mortarboard me-2" />
          Academic performance
        </h6>
        <div className="row g-2">
          <Field label={`Evaluation marks (0–${SCORE_LIMITS.evaluation})`} name="evaluationScore" type="number" min="0" max={SCORE_LIMITS.evaluation} step="0.5" col="col-6" {...fp} />
          <Field label={`Viva marks (0–${SCORE_LIMITS.viva})`} name="vivaScore" type="number" min="0" max={SCORE_LIMITS.viva} step="0.5" col="col-6" {...fp} />
          <Field
            label="Attendance %"
            name="attendancePercentage"
            type="number"
            min="0"
            max="100"
            step="0.1"
            col="col-6 col-md-3"
            disabled={attendanceFromRecords}
            hint={attendanceFromRecords ? 'Calculated from attendance records' : undefined}
            {...fp}
          />
          <Field label="Expected assignments" name="totalAssignments" type="number" min="0" col="col-6 col-md-3" disabled={submissionsFromRecords} {...fp} />
          <Field
            label="Submitted (incl. late)"
            name="submittedAssignments"
            type="number"
            min="0"
            col="col-6 col-md-3"
            disabled={submissionsFromRecords}
            hint={submissionsFromRecords ? 'Calculated from submission records' : undefined}
            {...fp}
          />
          <Field label="Of which late" name="lateAssignments" type="number" min="0" col="col-6 col-md-3" disabled={submissionsFromRecords} {...fp} />
        </div>
      </div>

      <div className="d-flex justify-content-end gap-2 pt-2">
        <button type="button" className="btn btn-outline-secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? <span className="spinner-border spinner-border-sm me-2" /> : <i className="bi bi-check2 me-1" />}
          Save changes
        </button>
      </div>
    </form>
  );
}
