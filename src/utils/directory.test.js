import { filterStudents, sortStudents, paginate, computeStudentMetrics, warningMailto, whatsappLink, telLink, bulkWarningMailto } from './index.js';

const list = [
  { id: 'S1', name: 'Asha', guardianName: 'Ravi Kumar', attendancePercentage: 50, evaluationScore: 70, totalAssignments: 10, submittedAssignments: 9, email: 'a@example.com', guardianEmail: 'r@example.com', phone: '+91 90000 00001' },
  { id: 'S2', name: 'Bala', guardianName: 'Meena', attendancePercentage: 90, evaluationScore: 95, totalAssignments: 10, submittedAssignments: 4 },
  { id: 'S3', name: 'Chitra', guardianName: 'Ravi Iyer', attendancePercentage: null, evaluationScore: 60, totalAssignments: 10, submittedAssignments: 8 },
].map((s) => computeStudentMetrics(s));

test('search by name, ID or parent name', () => {
  expect(filterStudents(list, { query: 'ravi' }).map((s) => s.id)).toEqual(['S1', 'S3']);
  expect(filterStudents(list, { query: 's2' }).map((s) => s.id)).toEqual(['S2']);
  expect(filterStudents(list, { query: 'zzz' })).toEqual([]);
});

test('only at-risk toggle', () => {
  expect(filterStudents(list, { onlyAtRisk: true }).map((s) => s.id)).toEqual(['S1', 'S2']);
});

test('sorting puts missing values last in both directions', () => {
  expect(sortStudents(list, 'attendance', 'asc').map((s) => s.id)).toEqual(['S1', 'S2', 'S3']);
  expect(sortStudents(list, 'attendance', 'desc').map((s) => s.id)).toEqual(['S2', 'S1', 'S3']);
  expect(sortStudents(list, 'evaluation', 'desc').map((s) => s.id)).toEqual(['S2', 'S1', 'S3']);
});

test('pagination uses 15 per page and clamps the page', () => {
  const items = Array.from({ length: 32 }, (_, i) => i);
  expect(paginate(items, 1)).toMatchObject({ totalPages: 3, from: 1, to: 15 });
  expect(paginate(items, 3).items).toEqual([30, 31]);
  expect(paginate(items, 9).page).toBe(3);
  expect(paginate([], 1)).toMatchObject({ totalPages: 1, from: 0, to: 0 });
});

test('communication links', () => {
  const s = list[0];
  expect(telLink(s.phone)).toBe('tel:+919000000001');
  expect(whatsappLink(s.phone, 'hi there')).toBe('https://wa.me/919000000001?text=hi%20there');
  const mail = warningMailto(s);
  expect(mail.startsWith('mailto:a%40example.com?cc=r%40example.com&subject=')).toBe(true);
  expect(bulkWarningMailto([s]).recipients).toBe(2);
});
