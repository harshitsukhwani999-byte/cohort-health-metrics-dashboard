import { readFileSync } from 'node:fs';
import {
  attendanceFromRecords,
  submissionFromRecords,
  computeStudentMetrics,
  computeCohortMetrics,
  evaluateRisk,
  combinedScore,
  performanceSeries,
  scoreStats,
  scoreBands,
  batchPerformance,
  validateDataset,
} from './index.js';

const prdSample = JSON.parse(readFileSync(new URL('../data/prd-sample.json', import.meta.url)));

function metricsFor(data) {
  const { students } = validateDataset(data);
  return students.map((s) => computeStudentMetrics(s));
}

describe('PRD sample data (manually calculated expected outcomes)', () => {
  const students = metricsFor(prdSample);
  const cohort = computeCohortMetrics(students, 'C101');

  test('summary matches the PRD example response', () => {
    // (92 + 65 + 80) / 3 = 79 ; (9 + 5 + 7) / 30 = 70%
    expect(cohort).toMatchObject({
      cohortId: 'C101',
      totalStudents: 3,
      averageAttendance: 79,
      submissionCompletion: 70,
      atRiskCount: 1,
    });
  });

  test('Diya Patel is the only at-risk student, with both reasons', () => {
    const diya = students.find((s) => s.id === 'S002');
    expect(diya.atRisk).toBe(true);
    expect(diya.reasons).toEqual(['Attendance below 75%', 'Submission completion below 60%']);
    expect(students.filter((s) => s.atRisk).map((s) => s.id)).toEqual(['S002']);
  });
});

describe('Rule 1: attendance from records', () => {
  test('excused sessions are excluded from the denominator', () => {
    const r = attendanceFromRecords([
      { date: '2026-09-01', status: 'PRESENT' },
      { date: '2026-09-02', status: 'ABSENT' },
      { date: '2026-09-03', status: 'EXCUSED' },
      { date: '2026-09-04', status: 'PRESENT' },
    ]);
    expect(r).toMatchObject({ present: 2, absent: 1, excused: 1, eligible: 3, percentage: 66.7 });
  });

  test('duplicate dates are counted once and reported', () => {
    const r = attendanceFromRecords([
      { date: '2026-09-01', status: 'PRESENT' },
      { date: '2026-09-01', status: 'ABSENT' },
    ]);
    expect(r.duplicates).toBe(1);
    expect(r.percentage).toBe(100);
  });

  test('only excused sessions gives null, not 0% or a division error', () => {
    expect(attendanceFromRecords([{ date: '2026-09-01', status: 'EXCUSED' }]).percentage).toBeNull();
    expect(attendanceFromRecords([]).percentage).toBeNull();
  });
});

describe('Rule 2: submission completion', () => {
  test('late counts as completed but is reported separately', () => {
    const r = submissionFromRecords([
      { assignmentId: 'A1', status: 'SUBMITTED' },
      { assignmentId: 'A2', status: 'LATE' },
      { assignmentId: 'A3', status: 'PENDING' },
      { assignmentId: 'A4', status: 'PENDING' },
    ]);
    expect(r).toMatchObject({ expected: 4, completed: 2, late: 1, pending: 2, percentage: 50 });
  });

  test('no expected assignments gives N/A (null)', () => {
    const m = computeStudentMetrics({ id: 'X', name: 'X', totalAssignments: 0, submittedAssignments: 0 });
    expect(m.submission.percentage).toBeNull();
  });
});

describe('Rule 3: at-risk identification', () => {
  test('boundaries: exactly 75% and 60% are on track', () => {
    expect(evaluateRisk(75, 60).atRisk).toBe(false);
    expect(evaluateRisk(74.9, 60).reasons).toEqual(['Attendance below 75%']);
    expect(evaluateRisk(75, 59.9).reasons).toEqual(['Submission completion below 60%']);
  });

  test('missing data is never treated as 0%', () => {
    const r = evaluateRisk(null, 80);
    expect(r.atRisk).toBe(false);
    expect(r.notes).toContain('Attendance data unavailable');
    expect(evaluateRisk(null, null).standing).toBe('NO_DATA');
  });

  test('thresholds are configurable', () => {
    expect(evaluateRisk(78, 90, { attendance: 80, submission: 60 }).reasons).toEqual(['Attendance below 80%']);
  });
});

describe('Rules 4 and 5: cohort aggregates', () => {
  const base = { totalAssignments: 10 };
  const students = [
    computeStudentMetrics({ ...base, id: 'A', name: 'A', attendancePercentage: 90, submittedAssignments: 10 }),
    computeStudentMetrics({ ...base, id: 'B', name: 'B', attendancePercentage: null, submittedAssignments: 2 }),
    computeStudentMetrics({ id: 'C', name: 'C', attendancePercentage: 60, totalAssignments: 30, submittedAssignments: 3 }),
    computeStudentMetrics({ ...base, id: 'D', name: 'D', status: 'INACTIVE', attendancePercentage: 10, submittedAssignments: 0 }),
  ];
  const cohort = computeCohortMetrics(students);

  test('missing attendance is excluded and disclosed', () => {
    expect(cohort.averageAttendance).toBe(75);
    expect(cohort.excludedAttendanceRecords).toBe(1);
  });

  test('completion is a pooled ratio, not an average of percentages', () => {
    // pooled: (10 + 2 + 3) / (10 + 10 + 30) = 30%; averaging would give 40%.
    expect(cohort.submissionCompletion).toBe(30);
  });

  test('inactive students are not counted', () => {
    expect(cohort.totalStudents).toBe(3);
    expect(cohort.inactiveStudents).toBe(1);
  });

  test('empty cohort gives no misleading averages', () => {
    const empty = computeCohortMetrics([]);
    expect(empty).toMatchObject({ totalStudents: 0, averageAttendance: null, submissionCompletion: null, atRiskCount: 0 });
    expect(empty.standingRatio).toEqual({ onTrack: null, atRisk: null });
  });

  test('attendance buckets', () => {
    const list = [64.9, 65, 74.9, 75, 84.9, 85, 100].map((a, i) =>
      computeStudentMetrics({ id: `S${i}`, name: `S${i}`, attendancePercentage: a }),
    );
    expect(computeCohortMetrics(list).attendanceBuckets.map((b) => b.count)).toEqual([1, 2, 2, 2]);
  });
});

describe('evaluation and viva performance', () => {
  const list = [
    { id: 'STU-010', name: 'C', evaluationScore: 50, vivaScore: 10 },
    { id: 'STU-002', name: 'A', evaluationScore: 90, vivaScore: 18 },
    { id: 'STU-003', name: 'B', evaluationScore: 70, vivaScore: null },
    { id: 'STU-004', name: 'D', evaluationScore: null, vivaScore: null },
    { id: 'STU-005', name: 'E', evaluationScore: 99, vivaScore: 20, status: 'INACTIVE' },
  ].map((s) => computeStudentMetrics(s));

  test('combined score averages evaluation % and viva %', () => {
    expect(combinedScore(90, 18)).toBe(90);
    expect(combinedScore(80, null)).toBe(80);
    expect(combinedScore(null, null)).toBeNull();
  });

  test('series uses active students with a mark, in natural ID order', () => {
    expect(performanceSeries(list).map((s) => s.id)).toEqual(['STU-002', 'STU-003', 'STU-010']);
  });

  test('stats skip missing marks instead of counting them as 0', () => {
    expect(scoreStats([90, 70, 50, null])).toEqual({ count: 3, average: 70, median: 70, min: 50, max: 90 });
    expect(scoreStats([18, 10])).toMatchObject({ average: 14, median: 14 });
    expect(scoreStats([]).average).toBeNull();
  });

  test('bands group evaluation (/100) and viva (/20) by percentage', () => {
    expect(scoreBands([90, 70, 50], 100).map((b) => b.count)).toEqual([1, 1, 1]);
    expect(scoreBands([16, 15.9, 12, 11.9], 20).map((b) => b.count)).toEqual([1, 2, 1]);
  });

  test('batch performance summary', () => {
    const b = batchPerformance(list);
    expect(b.evaluation).toMatchObject({ count: 3, average: 70, outOf: 100 });
    expect(b.viva).toMatchObject({ count: 2, average: 14, outOf: 20 });
  });
});
