import { useState } from 'react';
import Modal from './Modal.jsx';

export default function ConfirmModal({ title, children, confirmLabel = 'Confirm', variant = 'danger', onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  async function go() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className={`btn btn-${variant}`} onClick={go} disabled={busy}>
            {busy && <span className="spinner-border spinner-border-sm me-2" />}
            {confirmLabel}
          </button>
        </>
      }
    >
      {children}
      {error && <div className="alert alert-danger mt-3 mb-0 py-2 small">{error}</div>}
    </Modal>
  );
}
