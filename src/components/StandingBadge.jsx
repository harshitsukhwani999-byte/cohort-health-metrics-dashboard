export default function StandingBadge({ student }) {
  if (student.status === 'INACTIVE') return <span className="badge text-bg-secondary">Inactive</span>;
  if (student.atRisk) {
    return (
      <span className="badge text-bg-danger" title={student.reasons.join('\n')}>
        <i className="bi bi-exclamation-triangle-fill me-1" aria-hidden="true" />
        At Risk
      </span>
    );
  }
  if (student.standing === 'NO_DATA') return <span className="badge text-bg-warning">No data</span>;
  return (
    <span className="badge text-bg-success">
      <i className="bi bi-check-circle-fill me-1" aria-hidden="true" />
      On Track
    </span>
  );
}
