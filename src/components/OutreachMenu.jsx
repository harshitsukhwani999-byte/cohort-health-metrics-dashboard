import { useEffect, useRef, useState } from 'react';

// Contact dropdown: call / WhatsApp the student or parent, or open the
// pre-filled Auto-Mail warning (parent CC'd).
export default function OutreachMenu({ student, outreach, size = 'sm', align = 'end', dropUp = false }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const act = (fn) => () => {
    setOpen(false);
    fn();
  };

  return (
    <div className="dropdown d-inline-block" ref={ref}>
      <button type="button" className={`btn btn-${size} btn-outline-success dropdown-toggle`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <i className="bi bi-chat-dots me-1" />
        Contact
      </button>
      <ul className={`dropdown-menu ${open ? 'show' : ''} ${align === 'end' ? 'dropdown-menu-end' : ''}`} style={{ ...(align === 'end' ? { right: 0, left: 'auto' } : {}), ...(dropUp ? { top: 'auto', bottom: '100%' } : {}) }}>
        <li><h6 className="dropdown-header">{student.name}</h6></li>
        <li>
          <button type="button" className="dropdown-item" disabled={!student.phone} onClick={act(() => outreach.call(student, 'STUDENT'))}>
            <i className="bi bi-telephone me-2" />Call student
          </button>
        </li>
        <li>
          <button type="button" className="dropdown-item" disabled={!student.guardianPhone} onClick={act(() => outreach.call(student, 'GUARDIAN'))}>
            <i className="bi bi-telephone-forward me-2" />Call parent{student.guardianName ? ` (${student.guardianName})` : ''}
          </button>
        </li>
        <li><hr className="dropdown-divider" /></li>
        <li>
          <button type="button" className="dropdown-item" disabled={!student.guardianPhone} onClick={act(() => outreach.whatsapp(student, 'GUARDIAN'))}>
            <i className="bi bi-whatsapp me-2 text-success" />WhatsApp parent
          </button>
        </li>
        <li>
          <button type="button" className="dropdown-item" disabled={!student.phone} onClick={act(() => outreach.whatsapp(student, 'STUDENT'))}>
            <i className="bi bi-whatsapp me-2 text-success" />WhatsApp student
          </button>
        </li>
        <li><hr className="dropdown-divider" /></li>
        <li>
          <button type="button" className="dropdown-item" disabled={!student.email && !student.guardianEmail} onClick={act(() => outreach.email(student))}>
            <i className="bi bi-envelope-exclamation me-2 text-danger" />Auto-Mail warning (parent CC)
          </button>
        </li>
      </ul>
    </div>
  );
}
