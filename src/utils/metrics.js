// Metric calculations (PRD section 10). Every screen and every API endpoint
// uses these functions so that the numbers are always consistent.

import {
  ATTENDANCE_BUCKETS,
  DEFAULT_THRESHOLDS,
  POLICY,
  SCORE_LIMITS,
  STANDING,
  STUDENT_STATUS,
} from './config.js';
import { isValidNumber, mean, percentage, round1 } from './math.js';

// Rule 1: Attendance % = present sessions / eligible sessions x 100.
// Excused sessions are removed from the denominator. Duplicate records for the
// same date are counted once (the first record wins) and reported.
export function attendanceFromRecords(records = [], policy = POLICY) {
  const seen = new Set();
  let present = 0;
  let absent = 0;
  let excused = 0;
  let duplicates = 0;
  let invalid = 0;
  for (const record of records) {
    const day = record?.date ? String(record.date).slice(0, 10) : null;
    const status = String(record?.status || '').toUpperCase();
    if (!day || !['PRESENT', 'ABSENT', 'EXCUSED'].includes(status)) {
      invalid += 1;
      continue;
    }
    if (seen.has(day)) {
      duplicates += 1;
      continue;
    }
    seen.add(day);
    if (status === 'PRESENT') present += 1;
    else if (status === 'ABSENT') absent += 1;
    else excused += 1;
  }
  const eligible = policy.excludeExcusedFromAttendance
    ? present + absent
    : present + absent + excused;
  return {
    present,
    absent,
    excused,
    eligible,
    duplicates,
    invalid,
    percentage: round1(percentage(present, eligible)),
  };
}

// Rule 2: Submission % = completed / expected x 100. Late counts as completed
// but is reported separately.
export function submissionFromRecords(records = [], policy = POLICY) {
  const seen = new Set();
  let submitted = 0;
  let late = 0;
  let pending = 0;
  let duplicates = 0;
  for (const record of records) {
    const key = record?.assignmentId;
    const status = String(record?.status || '').toUpperCase();
    if (!key || !['SUBMITTED', 'LATE', 'PENDING'].includes(status)) continue;
    if (seen.has(key)) {
      duplicates += 1;
      continue;
    }
    seen.add(key);
    if (status === 'SUBMITTED') submitted += 1;
    else if (status === 'LATE') late += 1;
    else pending += 1;
  }
  const expected = submitted + late + pending;
  const completed = policy.lateCountsAsCompleted ? submitted + late : submitted;
  return {
    expected,
    completed,
    submittedOnTime: submitted,
    late,
    pending,
    duplicates,
    percentage: round1(percentage(completed, expected)),
  };
}

// Combined performance: evaluation (/100) and viva (/20) are both converted
// to percentages and averaged with equal weight (shown in the CSV report).
export function combinedScore(evaluationScore, vivaScore) {
  const parts = [];
  if (isValidNumber(evaluationScore)) parts.push((evaluationScore / SCORE_LIMITS.evaluation) * 100);
  if (isValidNumber(vivaScore)) parts.push((vivaScore / SCORE_LIMITS.viva) * 100);
  if (parts.length === 0) return null;
  return round1(mean(parts));
}

// Rule 3: at risk if attendance < 75% OR completion < 60%. All triggered
// reasons are listed. Missing data is never treated as 0%.
export function evaluateRisk(attendancePct, submissionPct, thresholds = DEFAULT_THRESHOLDS) {
  const reasons = [];
  const notes = [];
  if (isValidNumber(attendancePct)) {
    if (attendancePct < thresholds.attendance) {
      reasons.push(`Attendance below ${thresholds.attendance}%`);
    }
  } else {
    notes.push('Attendance data unavailable');
  }
  if (isValidNumber(submissionPct)) {
    if (submissionPct < thresholds.submission) {
      reasons.push(`Submission completion below ${thresholds.submission}%`);
    }
  } else {
    notes.push('Submission data unavailable (N/A)');
  }
  let standing = STANDING.ON_TRACK;
  if (reasons.length > 0) standing = STANDING.AT_RISK;
  else if (!isValidNumber(attendancePct) && !isValidNumber(submissionPct)) standing = STANDING.NO_DATA;
  return { atRisk: reasons.length > 0, standing, reasons, notes };
}

// Builds the full metric profile of one student. If raw attendance/submission
// records are supplied they are used (full-stack mode). Otherwise the
// precomputed summary fields from the sample JSON are used (demo mode).
export function computeStudentMetrics(student, options = {}) {
  const thresholds = options.thresholds || DEFAULT_THRESHOLDS;
  const attendanceRecords = options.attendanceRecords ?? student.attendanceRecords;
  const submissionRecords = options.submissionRecords ?? student.submissionRecords;

  let attendance;
  if (Array.isArray(attendanceRecords) && attendanceRecords.length > 0) {
    attendance = { source: 'records', ...attendanceFromRecords(attendanceRecords) };
  } else {
    const pct = isValidNumber(student.attendancePercentage) ? round1(student.attendancePercentage) : null;
    attendance = { source: 'summary', percentage: pct };
  }

  let submission;
  if (Array.isArray(submissionRecords) && submissionRecords.length > 0) {
    submission = { source: 'records', ...submissionFromRecords(submissionRecords) };
  } else {
    const expected = isValidNumber(student.totalAssignments) ? student.totalAssignments : null;
    const completed = isValidNumber(student.submittedAssignments) ? student.submittedAssignments : null;
    const late = isValidNumber(student.lateAssignments) ? student.lateAssignments : 0;
    submission = {
      source: 'summary',
      expected,
      completed,
      late,
      submittedOnTime: completed !== null ? Math.max(completed - late, 0) : null,
      pending: expected !== null && completed !== null ? expected - completed : null,
      percentage: expected !== null && completed !== null ? round1(percentage(completed, expected)) : null,
    };
  }

  const evaluationScore = isValidNumber(student.evaluationScore) ? student.evaluationScore : null;
  const vivaScore = isValidNumber(student.vivaScore) ? student.vivaScore : null;
  const risk = evaluateRisk(attendance.percentage, submission.percentage, thresholds);

  return {
    id: student.id,
    name: student.name,
    email: student.email ?? null,
    phone: student.phone ?? null,
    guardianName: student.guardianName ?? null,
    guardianPhone: student.guardianPhone ?? null,
    guardianEmail: student.guardianEmail ?? null,
    cohortId: student.cohortId ?? null,
    status: student.status || STUDENT_STATUS.ACTIVE,
    evaluationScore,
    vivaScore,
    combinedScore: combinedScore(evaluationScore, vivaScore),
    attendance,
    submission,
    ...risk,
  };
}

function isEligible(s) {
  return (s.status || STUDENT_STATUS.ACTIVE) === STUDENT_STATUS.ACTIVE;
}

export function attendanceBuckets(studentMetrics) {
  const counts = ATTENDANCE_BUCKETS.map((b) => ({ key: b.key, label: b.label, count: 0 }));
  for (const s of studentMetrics) {
    const pct = s.attendance?.percentage;
    if (!isValidNumber(pct)) continue;
    const index = ATTENDANCE_BUCKETS.findIndex((b) => pct >= b.min && pct < b.max);
    if (index >= 0) counts[index].count += 1;
  }
  return counts;
}

// Cohort-level metrics (Rules 4 and 5, metric dictionary).
export function computeCohortMetrics(studentMetrics, cohortId = null) {
  const eligible = studentMetrics.filter(isEligible);
  const attendanceValues = eligible.map((s) => s.attendance?.percentage).filter(isValidNumber);

  // Rule 5: pooled ratio, not an average of individual percentages.
  let expected = 0;
  let completed = 0;
  let late = 0;
  let excludedSubmission = 0;
  for (const s of eligible) {
    if (isValidNumber(s.submission?.expected) && isValidNumber(s.submission?.completed) && s.submission.expected > 0) {
      expected += s.submission.expected;
      completed += s.submission.completed;
      late += s.submission.late || 0;
    } else {
      excludedSubmission += 1;
    }
  }

  const atRiskCount = eligible.filter((s) => s.atRisk).length;
  const noDataCount = eligible.filter((s) => s.standing === STANDING.NO_DATA).length;
  const onTrackCount = eligible.length - atRiskCount - noDataCount;
  const rated = atRiskCount + onTrackCount;

  return {
    cohortId,
    totalStudents: eligible.length,
    inactiveStudents: studentMetrics.length - eligible.length,
    averageAttendance: round1(mean(attendanceValues)),
    excludedAttendanceRecords: eligible.length - attendanceValues.length,
    submissionCompletion: round1(percentage(completed, expected)),
    totalExpectedSubmissions: expected,
    totalCompletedSubmissions: completed,
    lateSubmissions: late,
    excludedSubmissionRecords: excludedSubmission,
    averageEvaluation: round1(mean(eligible.map((s) => s.evaluationScore))),
    averageViva: round1(mean(eligible.map((s) => s.vivaScore))),
    atRiskCount,
    onTrackCount,
    noDataCount,
    standingRatio: {
      onTrack: rated ? round1((onTrackCount / rated) * 100) : null,
      atRisk: rated ? round1((atRiskCount / rated) * 100) : null,
    },
    attendanceBuckets: attendanceBuckets(eligible),
  };
}

// Summary statistics for one score series (used by the performance graphs).
// Missing scores are skipped, never counted as 0.
export function scoreStats(values) {
  const valid = values.filter(isValidNumber).sort((a, b) => a - b);
  if (valid.length === 0) return { count: 0, average: null, median: null, min: null, max: null };
  const mid = Math.floor(valid.length / 2);
  const median = valid.length % 2 ? valid[mid] : (valid[mid - 1] + valid[mid]) / 2;
  return {
    count: valid.length,
    average: round1(mean(valid)),
    median: round1(median),
    min: valid[0],
    max: valid[valid.length - 1],
  };
}

// Performance bands as a share of the maximum mark, so evaluation (/100)
// and viva (/20) are grouped the same way.
export const SCORE_BANDS = Object.freeze([
  { key: 'high', label: '80% and above', min: 80, max: Infinity },
  { key: 'mid', label: '60–79%', min: 60, max: 80 },
  { key: 'low', label: 'Below 60%', min: -Infinity, max: 60 },
]);

export function scoreBands(values, maxMark) {
  const counts = SCORE_BANDS.map((b) => ({ key: b.key, label: b.label, count: 0 }));
  for (const v of values) {
    if (!isValidNumber(v)) continue;
    const pct = (v / maxMark) * 100;
    const i = SCORE_BANDS.findIndex((b) => pct >= b.min && pct < b.max);
    counts[i].count += 1;
  }
  return counts;
}

// Evaluation and viva scores of every active student who has at least one
// mark, in student ID order. This is the data behind the batch graphs.
export function performanceSeries(studentMetrics) {
  return studentMetrics
    .filter((s) => isEligible(s) && (isValidNumber(s.evaluationScore) || isValidNumber(s.vivaScore)))
    .map((s) => ({ id: s.id, name: s.name, evaluationScore: s.evaluationScore, vivaScore: s.vivaScore }))
    .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
}

// Batch-level evaluation and viva summary for the performance panel.
export function batchPerformance(studentMetrics) {
  const series = performanceSeries(studentMetrics);
  const evaluations = series.map((s) => s.evaluationScore);
  const vivas = series.map((s) => s.vivaScore);
  return {
    series,
    evaluation: { ...scoreStats(evaluations), outOf: SCORE_LIMITS.evaluation, bands: scoreBands(evaluations, SCORE_LIMITS.evaluation) },
    viva: { ...scoreStats(vivas), outOf: SCORE_LIMITS.viva, bands: scoreBands(vivas, SCORE_LIMITS.viva) },
  };
}
