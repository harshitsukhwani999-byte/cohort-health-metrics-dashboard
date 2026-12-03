import { useState } from 'react';
import { validateStudent } from '../utils/index.js';
import Modal from './Modal.jsx';

const EMPTY = {
  id: '',
  name: '',
  email: '',
  phone: '',
  guardianName: '',
  guardianPhone: '',
  guardianEmail: '',
  status: 'ACTIVE',
  attendancePercentage: '',
  totalAssignments: '',
  submittedAssignments: '',
  lateAssignments: '',
  evaluationScore: '',
  vivaScore: '',
};

function Field({ label, name, form, setForm, type = 'text', col = 'col-md-6', ...props }) {
  return (
    <div className={col}>
      <label className="form-label small fw-semibold" htmlFor={`f-${name}`}>
        {label}
      </label>
      <input
        id={`f-${name}`}
        type={type}
        className="form-control form-control-sm"
        value={form[name]}
        onChange={(e) => setForm((f) => ({ ...f, [name]: e.target.value }))}
        {...props}
      />
    </div>
  );
}

// Enroll a new student (Program Lead). Validation uses the same shared rules
// as the API, and the API validates again on submit.
export default function StudentFormModal({ cohort, onClose, onSubmit }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState([]);
  const [saving, setSaving] = useState(false);
  const fp = { form, setForm };

  async function submit(e) {
    e.preventDefault();
    const data = { ...form, cohortId: cohort.id };
    const { valid, errors: errs } = validateStudent(data);
    if (!valid) return setErrors(errs);
    setSaving(true);
    try {
      await onSubmit(data);
      onClose();
    } catch (err) {
      setErrors(err.details?.length ? err.details : [err.message]);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={`Enroll student in ${cohort.name}`}
      onClose={onClose}
      size="modal-lg"
      footer={
        <>
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="student-form" className="btn btn-primary" disabled={saving}>
            {saving && <span className="spinner-border spinner-border-sm me-2" />}
            Enroll student
          </button>
        </>
      }
    >
      <form id="student-form" onSubmit={submit} noValidate>
        {errors.length > 0 && (
          <div className="alert alert-danger py-2 small">
            <ul className="mb-0 ps-3">
              {errors.map((er) => (
                <li key={er}>{er}</li>
              ))}
            </ul>
          </div>
        )}
        <h6 className="text-body-secondary small text-uppercase">Student</h6>
        <div className="row g-2 mb-3">
          <Field label="Student ID *" name="id" col="col-md-4" placeholder="S101" required {...fp} />
          <Field label="Full name *" name="name" col="col-md-8" required {...fp} />
          <Field label="Email" name="email" type="email" {...fp} />
          <Field label="Phone" name="phone" type="tel" placeholder="+91 90000 00000" {...fp} />
        </div>
        <h6 className="text-body-secondary small text-uppercase">Parent / guardian</h6>
        <div className="row g-2 mb-3">
          <Field label="Name" name="guardianName" col="col-md-4" {...fp} />
          <Field label="Phone" name="guardianPhone" type="tel" col="col-md-4" {...fp} />
          <Field label="Email" name="guardianEmail" type="email" col="col-md-4" {...fp} />
        </div>
        <h6 className="text-body-secondary small text-uppercase">Academic metrics (leave blank if unknown)</h6>
        <div className="row g-2">
          <Field label="Attendance %" name="attendancePercentage" type="number" min="0" max="100" col="col-6 col-md-4" {...fp} />
          <Field label="Expected assignments" name="totalAssignments" type="number" min="0" col="col-6 col-md-4" {...fp} />
          <Field label="Submitted (incl. late)" name="submittedAssignments" type="number" min="0" col="col-6 col-md-4" {...fp} />
          <Field label="Of which late" name="lateAssignments" type="number" min="0" col="col-6 col-md-4" {...fp} />
          <Field label="Evaluation /100" name="evaluationScore" type="number" min="0" max="100" col="col-6 col-md-4" {...fp} />
          <Field label="Viva /20" name="vivaScore" type="number" min="0" max="20" col="col-6 col-md-4" {...fp} />
        </div>
      </form>
    </Modal>
  );
}
