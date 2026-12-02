// Search, filter, sort and pagination for the learner directory. Kept pure so
// it can be unit-tested and reused for the CSV export of the filtered view.

import { PAGE_SIZE } from './config.js';

export const SORT_OPTIONS = {
  name: { label: 'Name', get: (s) => s.name?.toLowerCase() ?? '' },
  evaluation: { label: 'Evaluation score', get: (s) => s.evaluationScore },
  attendance: { label: 'Attendance %', get: (s) => s.attendance?.percentage },
  submission: { label: 'Submission %', get: (s) => s.submission?.percentage },
};

export function filterStudents(students, { query = '', onlyAtRisk = false } = {}) {
  const q = query.trim().toLowerCase();
  return students.filter((s) => {
    if (onlyAtRisk && !s.atRisk) return false;
    if (!q) return true;
    return [s.name, s.id, s.guardianName].some((field) => field && String(field).toLowerCase().includes(q));
  });
}

// Missing values always sort last, whichever direction is chosen.
export function sortStudents(students, sortKey = 'name', direction = 'asc') {
  const option = SORT_OPTIONS[sortKey] || SORT_OPTIONS.name;
  const factor = direction === 'desc' ? -1 : 1;
  return [...students].sort((a, b) => {
    const av = option.get(a);
    const bv = option.get(b);
    const aMissing = av === null || av === undefined;
    const bMissing = bv === null || bv === undefined;
    if (aMissing && bMissing) return a.name.localeCompare(b.name);
    if (aMissing) return 1;
    if (bMissing) return -1;
    if (av < bv) return -1 * factor;
    if (av > bv) return 1 * factor;
    return a.name.localeCompare(b.name);
  });
}

export function paginate(items, page = 1, pageSize = PAGE_SIZE) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  const start = (current - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    page: current,
    totalPages,
    totalItems: items.length,
    from: items.length ? start + 1 : 0,
    to: Math.min(start + pageSize, items.length),
  };
}
