import { fmtNum, fmtPct, pctClass } from '../utils/format.js';

// Program Lead view: compare every permitted cohort side by side.
export default function CohortComparison({ cohorts, thresholds, currentId, onSelect }) {
  if (cohorts.length < 2) return null;
  return (
    <div className="card panel shadow-sm">
      <div className="card-header">
        <i className="bi bi-columns-gap me-2" />
        Cohort comparison
      </div>
      <div className="table-responsive">
        <table className="table table-sm table-hover mb-0 align-middle">
          <thead className="thead-soft">
            <tr>
              <th>Cohort</th>
              <th className="text-end">Learners</th>
              <th className="text-end">Avg attendance</th>
              <th className="text-end">Submission completion</th>
              <th className="text-end">Avg eval</th>
              <th className="text-end">Avg viva</th>
              <th className="text-end">At risk</th>
            </tr>
          </thead>
          <tbody>
            {cohorts.map((c) => (
              <tr key={c.id} className={c.id === currentId ? 'table-active' : ''} style={{ cursor: 'pointer' }} onClick={() => onSelect(c.id)}>
                <td>
                  <span className="fw-semibold">{c.id}</span> <span className="text-body-secondary">{c.name}</span>
                </td>
                <td className="text-end">{c.metrics.totalStudents}</td>
                <td className={`text-end ${pctClass(c.metrics.averageAttendance, thresholds.attendance)}`}>{fmtPct(c.metrics.averageAttendance)}</td>
                <td className={`text-end ${pctClass(c.metrics.submissionCompletion, thresholds.submission)}`}>{fmtPct(c.metrics.submissionCompletion)}</td>
                <td className="text-end">{fmtNum(c.metrics.averageEvaluation)}</td>
                <td className="text-end">{fmtNum(c.metrics.averageViva)}</td>
                <td className="text-end">
                  <span className="badge text-bg-danger">{c.metrics.atRiskCount}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
