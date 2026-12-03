import { useEffect } from 'react';

// Lightweight React-controlled Bootstrap modal (no Bootstrap JS needed).
export default function Modal({ title, onClose, children, footer, size = '', labelledBy = 'modal-title' }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.classList.add('overflow-hidden');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('overflow-hidden');
    };
  }, [onClose]);

  return (
    <>
      <div className="modal-backdrop-custom" onClick={onClose} />
      <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={labelledBy} onClick={onClose}>
        <div className={`modal-dialog modal-dialog-centered ${size}`} onClick={(e) => e.stopPropagation()}>
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title" id={labelledBy}>
                {title}
              </h5>
              <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
            </div>
            <div className="modal-body">{children}</div>
            {footer && <div className="modal-footer">{footer}</div>}
          </div>
        </div>
      </div>
    </>
  );
}
