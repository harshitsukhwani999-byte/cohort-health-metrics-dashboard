import { useMemo, useState } from 'react';
import { SORT_OPTIONS, filterStudents, paginate, sortStudents, studentsToReportCsv } from '../utils/index.js';
import StudentRow from './StudentRow.jsx';
import { EmptyState } from './StateViews.jsx';
import { downloadText } from '../utils/files.js';
import { useToast } from '../context/ToastContext.jsx';

function pageNumbers(page, total) {
  const pages = new Set([1, total, page - 1, page, page + 1]);
  return [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
}

export default function LearnerDirectory({
  cohort,
  students,
  thresholds,
  isLead,
  outreach,
  onView,
  onAdd,
  onImport,
  onDelete,
  onSave,
  onNotifyAll,
}) {
  const notify = useToast();
  const [query, setQueryState] = useState('');
  const [onlyAtRisk, setOnlyAtRiskState] = useState(false);
  const [sortKey, setSortKeyState] = useState('name');
  const [direction, setDirectionState] = useState('asc');
  const [page, setPage] = useState(1);

  // Any change to search, filter or sort goes back to page 1.
  // (Switching cohort remounts this component, which also resets it.)
  const withPageReset = (setter) => (value) => {
    setter(value);
    setPage(1);
  };
  const setQuery = withPageReset(setQueryState);
  const setOnlyAtRisk = withPageReset(setOnlyAtRiskState);
  const setSortKey = withPageReset(setSortKeyState);
  const setDirection = withPageReset(setDirectionState);

  const visible = useMemo(
    () => sortStudents(filterStudents(students, { query, onlyAtRisk }), sortKey, direction),
    [students, query, onlyAtRisk, sortKey, direction],
  );
  const pageData = paginate(visible, page);
  const atRiskCount = students.filter((s) => s.atRisk && s.status === 'ACTIVE').length;

  function exportCsv() {
    if (visible.length === 0) {
      notify('There is no data to export for the current filters.', 'warning');
      return;
    }
    try {
      const stamp = new Date().toISOString().slice(0, 10);
      const suffix = onlyAtRisk ? '-at-risk' : '';
      downloadText(`cohort-${cohort.id}-health${suffix}-${stamp}.csv`, studentsToReportCsv(visible));
      notify(`Exported ${visible.length} learner(s) to CSV.`);
    } catch (err) {
      notify(`Export failed: ${err.message}. Please try again.`, 'danger');
    }
  }

  const changeSort = (key) => {
    if (key === sortKey) setDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setDirection(key === 'name' ? 'asc' : 'desc');
    }
  };
  const sortIcon = (key) =>
    sortKey === key ? <i className={`bi ${direction === 'asc' ? 'bi-sort-up' : 'bi-sort-down'} ms-1`} aria-hidden="true" /> : null;
  const sortHeader = (key, label) => (
    <th scope="col" aria-sort={sortKey === key ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="btn btn-link btn-sm p-0 fw-semibold text-body text-decoration-none" onClick={() => changeSort(key)}>
        {label}
        {sortIcon(key)}
      </button>
    </th>
  );

  return (
    <div className="card panel shadow-sm">
      <div className="card-header d-flex flex-wrap align-items-center gap-2">
        <span className="me-auto">
          <i className="bi bi-person-lines-fill me-2" />
          Learner directory
          <span className="badge text-bg-secondary ms-2">{students.length}</span>
        </span>
        <button type="button" className="btn btn-sm btn-danger" onClick={onNotifyAll} disabled={atRiskCount === 0}>
          <i className="bi bi-megaphone me-1" />
          Notify All At-Risk ({atRiskCount})
        </button>
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={exportCsv}>
          <i className="bi bi-filetype-csv me-1" />
          Export CSV
        </button>
        {isLead && (
          <>
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={onImport}>
              <i className="bi bi-upload me-1" />
              Import
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={onAdd}>
              <i className="bi bi-person-plus me-1" />
              Enroll student
            </button>
          </>
        )}
      </div>

      <div className="card-body pb-0">
        <div className="row g-2 align-items-center">
          <div className="col-md-5">
            <div className="input-group input-group-sm">
              <span className="input-group-text">
                <i className="bi bi-search" />
              </span>
              <input
                type="search"
                className="form-control"
                placeholder="Search by name, student ID or parent name"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search learners"
              />
            </div>
          </div>
          <div className="col-7 col-md-4">
            <div className="input-group input-group-sm">
              <label className="input-group-text" htmlFor="sort-key">
                Sort
              </label>
              <select id="sort-key" className="form-select" value={sortKey} onChange={(e) => changeSort(e.target.value)}>
                {Object.entries(SORT_OPTIONS).map(([key, o]) => (
                  <option key={key} value={key}>
                    {o.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => setDirection((d) => (d === 'asc' ? 'desc' : 'asc'))}
                title={direction === 'asc' ? 'Ascending' : 'Descending'}
              >
                <i className={`bi ${direction === 'asc' ? 'bi-sort-up' : 'bi-sort-down'}`} />
              </button>
            </div>
          </div>
          <div className="col-5 col-md-3 text-end">
            <div className="form-check form-switch d-inline-block">
              <input className="form-check-input" type="checkbox" role="switch" id="only-risk" checked={onlyAtRisk} onChange={(e) => setOnlyAtRisk(e.target.checked)} />
              <label className="form-check-label small fw-semibold" htmlFor="only-risk">
                Only At-Risk
              </label>
            </div>
          </div>
        </div>
      </div>

      <div className="table-responsive mt-2">
        <table className="table table-hover table-directory mb-0">
          <thead className="thead-soft">
            <tr>
              {sortHeader('name', 'Learner')}
              {sortHeader('attendance', 'Attendance')}
              {sortHeader('submission', 'Submissions')}
              {sortHeader('evaluation', 'Eval /100')}
              <th scope="col">Viva /20</th>
              <th scope="col">Standing</th>
              <th scope="col" className="text-end">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {pageData.items.map((s) => (
              <StudentRow
                key={s.id}
                student={s}
                thresholds={thresholds}
                isLead={isLead}
                outreach={outreach}
                onView={onView}
                onDelete={onDelete}
                onSave={onSave}
              />
            ))}
          </tbody>
        </table>
        {visible.length === 0 && (
          <EmptyState icon="bi-search" title={students.length === 0 ? 'This cohort has no learners yet' : 'No students found.'}>
            {students.length === 0 ? (isLead ? 'Enroll a student or import a roster to get started.' : '') : 'Try a different search or clear the At-Risk filter.'}
          </EmptyState>
        )}
      </div>

      <div className="card-footer bg-transparent d-flex flex-wrap justify-content-between align-items-center gap-2">
        <span className="small text-body-secondary">
          Showing {pageData.from}–{pageData.to} of {pageData.totalItems} learner(s) · 15 per page
        </span>
        <nav aria-label="Learner pages">
          <ul className="pagination pagination-sm mb-0">
            <li className={`page-item ${pageData.page === 1 ? 'disabled' : ''}`}>
              <button type="button" className="page-link" onClick={() => setPage(pageData.page - 1)} aria-label="Previous page">
                &laquo;
              </button>
            </li>
            {pageNumbers(pageData.page, pageData.totalPages).flatMap((p, i, arr) => [
              i > 0 && arr[i - 1] !== p - 1 ? (
                <li key={`gap-${p}`} className="page-item disabled">
                  <span className="page-link">…</span>
                </li>
              ) : null,
              <li key={p} className={`page-item ${p === pageData.page ? 'active' : ''}`}>
                <button type="button" className="page-link" onClick={() => setPage(p)} aria-current={p === pageData.page ? 'page' : undefined}>
                  {p}
                </button>
              </li>,
            ])}
            <li className={`page-item ${pageData.page === pageData.totalPages ? 'disabled' : ''}`}>
              <button type="button" className="page-link" onClick={() => setPage(pageData.page + 1)} aria-label="Next page">
                &raquo;
              </button>
            </li>
          </ul>
        </nav>
      </div>
    </div>
  );
}
