import { useState } from 'react';
import { csvToStudents, validateDataset } from '../utils/index.js';
import Modal from './Modal.jsx';
import { readFileAsText } from '../utils/files.js';

const MAX_BYTES = 2 * 1024 * 1024;

// Bulk roster import from .json or .csv. Rows are validated before anything
// is sent; invalid rows are listed and skipped.
export default function ImportModal({ cohort, onClose, onImport }) {
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  async function onFile(e) {
    setError(null);
    setPreview(null);
    setResult(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_BYTES) return setError('File is larger than 2 MB.');
    try {
      const text = await readFileAsText(file);
      let rows;
      if (/\.json$/i.test(file.name)) {
        let json;
        try {
          json = JSON.parse(text);
        } catch {
          return setError('The JSON file is not valid JSON.');
        }
        rows = Array.isArray(json) ? json : json?.students;
        if (!Array.isArray(rows)) return setError('JSON must be an array of students or an object with a "students" array.');
      } else if (/\.csv$/i.test(file.name)) {
        const parsed = csvToStudents(text);
        if (parsed.error) return setError(parsed.error);
        rows = parsed.students;
      } else {
        return setError('Please choose a .json or .csv file.');
      }
      const check = validateDataset(rows.map((r) => ({ ...r, cohortId: cohort.id })));
      setPreview({ fileName: file.name, rows, valid: check.students, errors: check.errors });
    } catch (err) {
      setError(err.message);
    }
  }

  async function confirm() {
    setBusy(true);
    try {
      const res = await onImport(preview.valid);
      setResult(res);
      setPreview(null);
    } catch (err) {
      setError(err.details?.length ? err.details.join(' ') : err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={`Import roster into ${cohort.name}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>
            {result ? 'Done' : 'Cancel'}
          </button>
          {preview && (
            <button type="button" className="btn btn-primary" disabled={busy || preview.valid.length === 0} onClick={confirm}>
              {busy && <span className="spinner-border spinner-border-sm me-2" />}
              Import {preview.valid.length} learner(s)
            </button>
          )}
        </>
      }
    >
      <p className="small text-body-secondary">
        Accepts <code>.json</code> (PRD format <code>{'{ cohort, students: [...] }'}</code> or an array) and <code>.csv</code> with
        headers such as <code>id, name, email, phone, parent name, parent phone, parent email, attendance, total assignments,
        submitted, late, evaluation, viva</code>. Existing IDs in this cohort are updated.
      </p>
      <input type="file" className="form-control" accept=".json,.csv,application/json,text/csv" onChange={onFile} aria-label="Roster file" />
      {error && <div className="alert alert-danger mt-3 py-2 small">{error}</div>}
      {preview && (
        <div className="mt-3">
          <div className="small">
            <strong>{preview.fileName}</strong>: {preview.rows.length} row(s), <span className="text-success">{preview.valid.length} valid</span>
            {preview.errors.length > 0 && <span className="text-danger">, {preview.errors.length} problem(s)</span>}
          </div>
          {preview.errors.length > 0 && (
            <ul className="small text-danger mt-2 mb-0" style={{ maxHeight: 160, overflow: 'auto' }}>
              {preview.errors.map((er) => (
                <li key={er}>{er}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {result && (
        <div className="alert alert-success mt-3 py-2 small mb-0">
          Imported: {result.created} new, {result.updated} updated, {result.skipped} skipped.
          {result.errors?.length > 0 && <div className="text-danger mt-1">{result.errors.join(' ')}</div>}
        </div>
      )}
    </Modal>
  );
}
