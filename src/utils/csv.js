// Minimal RFC 4180 CSV parsing and writing (no external dependency).

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const src = String(text ?? '').replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 1;
        } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

// Header aliases so rosters exported from spreadsheets import cleanly.
const HEADER_ALIASES = {
  id: 'id', studentid: 'id', student_id: 'id',
  name: 'name', studentname: 'name', student_name: 'name',
  email: 'email', studentemail: 'email',
  phone: 'phone', studentphone: 'phone', mobile: 'phone',
  guardianname: 'guardianName', parentname: 'guardianName', parent: 'guardianName', guardian: 'guardianName',
  guardianphone: 'guardianPhone', parentphone: 'guardianPhone',
  guardianemail: 'guardianEmail', parentemail: 'guardianEmail',
  cohortid: 'cohortId', cohort: 'cohortId',
  status: 'status',
  attendancepercentage: 'attendancePercentage', attendance: 'attendancePercentage', 'attendance%': 'attendancePercentage',
  totalassignments: 'totalAssignments', expectedassignments: 'totalAssignments',
  submittedassignments: 'submittedAssignments', submitted: 'submittedAssignments',
  lateassignments: 'lateAssignments', late: 'lateAssignments',
  evaluationscore: 'evaluationScore', evaluation: 'evaluationScore',
  vivascore: 'vivaScore', viva: 'vivaScore',
};

export function normaliseHeader(header) {
  const key = String(header).trim().toLowerCase().replace(/[\s()/]/g, '');
  return HEADER_ALIASES[key] || HEADER_ALIASES[key.replace(/_/g, '')] || null;
}

// Converts CSV text into student-like objects (values are still strings;
// validateDataset converts and checks them).
export function csvToStudents(text) {
  const rows = parseCsv(text);
  if (rows.length < 2) return { students: [], unknownHeaders: [], error: 'CSV needs a header row and at least one data row.' };
  const headers = rows[0].map(normaliseHeader);
  const unknownHeaders = rows[0].filter((_, i) => !headers[i]);
  if (!headers.includes('id') || !headers.includes('name')) {
    return { students: [], unknownHeaders, error: 'CSV must contain "id" and "name" columns.' };
  }
  const students = rows.slice(1).map((cells) => {
    const obj = {};
    headers.forEach((h, i) => {
      if (h) obj[h] = cells[i] ?? '';
    });
    return obj;
  });
  return { students, unknownHeaders, error: null };
}

function escapeCell(value) {
  if (value === null || value === undefined) return '';
  let s = String(value);
  // Neutralise spreadsheet formula injection.
  if (/^[=+\-@]/.test(s) && !/^[+-]?[\d\s.-]+$/.test(s)) s = `'${s}`; // numbers and phone numbers are safe
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows, columns) {
  const header = columns.map((c) => escapeCell(c.label)).join(',');
  const body = rows.map((row) => columns.map((c) => escapeCell(c.value(row))).join(','));
  return [header, ...body].join('\r\n');
}

const fmt = (v) => (v === null || v === undefined ? 'N/A' : v);

export const REPORT_COLUMNS = [
  { label: 'Student ID', value: (s) => s.id },
  { label: 'Name', value: (s) => s.name },
  { label: 'Cohort', value: (s) => s.cohortId },
  { label: 'Status', value: (s) => s.status },
  { label: 'Attendance %', value: (s) => fmt(s.attendance?.percentage) },
  { label: 'Expected Assignments', value: (s) => fmt(s.submission?.expected) },
  { label: 'Completed Assignments', value: (s) => fmt(s.submission?.completed) },
  { label: 'Late Submissions', value: (s) => fmt(s.submission?.late) },
  { label: 'Submission %', value: (s) => fmt(s.submission?.percentage) },
  { label: 'Evaluation (/100)', value: (s) => fmt(s.evaluationScore) },
  { label: 'Viva (/20)', value: (s) => fmt(s.vivaScore) },
  { label: 'Combined Score %', value: (s) => fmt(s.combinedScore) },
  { label: 'Standing', value: (s) => (s.atRisk ? 'At Risk' : s.standing === 'NO_DATA' ? 'Insufficient data' : 'On Track') },
  { label: 'At-Risk Reasons', value: (s) => s.reasons.join('; ') },
  { label: 'Email', value: (s) => s.email },
  { label: 'Phone', value: (s) => s.phone },
  { label: 'Guardian', value: (s) => s.guardianName },
  { label: 'Guardian Phone', value: (s) => s.guardianPhone },
  { label: 'Guardian Email', value: (s) => s.guardianEmail },
];

export function studentsToReportCsv(studentMetrics) {
  return toCsv(studentMetrics, REPORT_COLUMNS);
}
