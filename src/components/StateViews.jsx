export function Loading({ label = 'Loading…' }) {
  return (
    <div className="d-flex align-items-center justify-content-center py-5 text-body-secondary">
      <div className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
      {label}
    </div>
  );
}

export function ErrorState({ error, onRetry, title = 'Something went wrong' }) {
  return (
    <div className="alert alert-danger d-flex flex-column flex-sm-row align-items-sm-center gap-2" role="alert">
      <i className="bi bi-exclamation-octagon fs-4" aria-hidden="true" />
      <div className="flex-grow-1">
        <strong>{title}.</strong> {error?.message || 'Please try again.'}
      </div>
      {onRetry && (
        <button type="button" className="btn btn-outline-danger btn-sm" onClick={onRetry}>
          <i className="bi bi-arrow-clockwise me-1" />
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon = 'bi-inbox', title, children }) {
  return (
    <div className="text-center py-5 text-body-secondary">
      <i className={`bi ${icon} fs-1 d-block mb-2`} aria-hidden="true" />
      <div className="fw-semibold text-body">{title}</div>
      {children && <div className="small mt-1">{children}</div>}
    </div>
  );
}
