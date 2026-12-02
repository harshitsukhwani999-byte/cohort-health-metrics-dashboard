import { fmtNum, fmtPct } from '../utils/format.js';

function Kpi({ icon, tone, label, value, children }) {
  return (
    <div className="card kpi-card shadow-sm">
      <div className="card-body">
        <div className="d-flex justify-content-between align-items-start mb-2">
          <div className="kpi-label">{label}</div>
          <span className={`kpi-icon bg-${tone}-subtle text-${tone}-emphasis`}>
            <i className={`bi ${icon}`} aria-hidden="true" />
          </span>
        </div>
        <div className="kpi-value">{value}</div>
        {children && <div className="small text-body-secondary mt-2">{children}</div>}
      </div>
    </div>
  );
}

function BenchmarkBar({ value, benchmark }) {
  if (value === null || value === undefined) return null;
  const ok = value >= benchmark;
  return (
    <div className="benchmark-bar mt-2" role="img" aria-label={`${value}% against a ${benchmark}% benchmark`}>
      <div className="fill" style={{ width: `${Math.min(value, 100)}%`, background: ok ? 'var(--chd-ok)' : 'var(--chd-risk)' }} />
      <div className="marker" style={{ left: `${benchmark}%` }} title={`${benchmark}% minimum`} />
    </div>
  );
}

export default function SummaryCards({ metrics, thresholds }) {
  const m = metrics;
  const attOk = m.averageAttendance !== null && m.averageAttendance >= thresholds.attendance;
  const subOk = m.submissionCompletion !== null && m.submissionCompletion >= thresholds.submission;
  return (
    <div className="row g-3">
      <div className="col-6 col-xl">
        <Kpi icon="bi-people-fill" tone="primary" label="Total cohort size" value={m.totalStudents}>
          Active learners{m.inactiveStudents ? ` · ${m.inactiveStudents} inactive not counted` : ''}
        </Kpi>
      </div>
      <div className="col-6 col-xl">
        <Kpi icon="bi-calendar-check" tone={attOk ? 'success' : 'danger'} label="Average attendance" value={fmtPct(m.averageAttendance)}>
          <BenchmarkBar value={m.averageAttendance} benchmark={thresholds.attendance} />
          <div className="mt-1">
            {thresholds.attendance}% minimum benchmark
            {m.excludedAttendanceRecords ? ` · ${m.excludedAttendanceRecords} missing record(s) excluded` : ''}
          </div>
        </Kpi>
      </div>
      <div className="col-6 col-xl">
        <Kpi icon="bi-journal-check" tone={subOk ? 'success' : 'danger'} label="Submission completion" value={fmtPct(m.submissionCompletion)}>
          <BenchmarkBar value={m.submissionCompletion} benchmark={thresholds.submission} />
          <div className="mt-1">
            {m.totalCompletedSubmissions}/{m.totalExpectedSubmissions} done · {m.lateSubmissions} late
          </div>
        </Kpi>
      </div>
      <div className="col-6 col-xl">
        <Kpi icon="bi-award" tone="info" label="Avg evaluation & viva" value={<>{fmtNum(m.averageEvaluation)}<small className="fs-6 text-body-secondary">/100</small></>}>
          Viva average: <strong className="text-body">{fmtNum(m.averageViva)}</strong>/20
        </Kpi>
      </div>
      <div className="col-12 col-xl">
        <Kpi icon="bi-exclamation-triangle-fill" tone="danger" label="At-risk flagged" value={m.atRiskCount}>
          Attendance &lt; {thresholds.attendance}% or submissions &lt; {thresholds.submission}%
          {m.noDataCount ? ` · ${m.noDataCount} with no data` : ''}
        </Kpi>
      </div>
    </div>
  );
}
