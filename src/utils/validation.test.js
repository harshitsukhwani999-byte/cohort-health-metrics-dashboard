import { validateDataset, validateStudent, csvToStudents, studentsToReportCsv, computeStudentMetrics, parseCsv } from './index.js';

describe('Rule 6: data validation', () => {
  test('rejects out-of-range and impossible values', () => {
    const { valid, errors } = validateStudent({ id: 'S1', name: 'A', cohortId: 'C1', attendancePercentage: 120, totalAssignments: 5, submittedAssignments: 6 });
    expect(valid).toBe(false);
    expect(errors).toEqual(
      expect.arrayContaining([
        'Attendance percentage must be between 0 and 100.',
        'Submitted assignments cannot exceed expected assignments.',
      ]),
    );
  });

  test('rejects negative counts and bad scores', () => {
    const { errors } = validateStudent({ id: 'S1', name: 'A', submittedAssignments: -1, evaluationScore: 101, vivaScore: 21 });
    expect(errors.join(' ')).toMatch(/cannot be negative/);
    expect(errors.join(' ')).toMatch(/Evaluation score/);
    expect(errors.join(' ')).toMatch(/Viva score/);
  });

  test('missing values stay null instead of becoming 0', () => {
    const { value } = validateStudent({ id: 'S1', name: 'A', attendancePercentage: '' });
    expect(value.attendancePercentage).toBeNull();
  });

  test('duplicate IDs and missing required fields are reported, valid rows kept', () => {
    const result = validateDataset({
      cohort: { id: 'C1', name: 'One' },
      students: [
        { id: 'S1', name: 'A' },
        { id: 'S1', name: 'B' },
        { name: 'No id' },
        { id: 'bad id!', name: 'C' },
      ],
    });
    expect(result.students.map((s) => s.id)).toEqual(['S1']);
    expect(result.students[0].cohortId).toBe('C1');
    expect(result.errors).toHaveLength(3);
  });

  test('malformed data is reported, not thrown', () => {
    expect(validateDataset(null).valid).toBe(false);
    expect(validateDataset({ students: 'nope' }).errors[0]).toMatch(/students/);
  });
});

describe('CSV import and export', () => {
  test('parses quoted fields and header aliases', () => {
    const { students, error } = csvToStudents('Student ID,Name,Parent Name,Attendance %\nS9,"Doe, Jane","Mr ""J"" Doe",88\n');
    expect(error).toBeNull();
    expect(students[0]).toEqual({ id: 'S9', name: 'Doe, Jane', guardianName: 'Mr "J" Doe', attendancePercentage: '88' });
  });

  test('requires id and name columns', () => {
    expect(csvToStudents('foo,bar\n1,2').error).toMatch(/id/);
  });

  test('export escapes values and writes N/A for missing metrics', () => {
    const m = computeStudentMetrics({ id: 'S1', name: '=cmd, "x"', totalAssignments: 0 });
    const csv = studentsToReportCsv([m]);
    const rows = parseCsv(csv);
    expect(rows[1][1]).toBe(`'=cmd, "x"`);
    expect(rows[1][4]).toBe('N/A');
  });

  test('phone numbers are not mangled by the formula guard', () => {
    const m = computeStudentMetrics({ id: 'S1', name: 'A', phone: '+91 90000 00001' });
    expect(parseCsv(studentsToReportCsv([m]))[1][15]).toBe('+91 90000 00001');
  });
});
