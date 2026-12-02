// Single source of truth for the business-rule thresholds (PRD section 10).
// They are initial project rules, not validated predictions, so they are kept
// configurable: the server can override them through environment variables.

export const DEFAULT_THRESHOLDS = Object.freeze({
  attendance: 75, // Rule 3: attendance below 75% => at risk
  submission: 60, // Rule 3: submission completion below 60% => at risk
});

// Policy decisions documented in the metric dictionary.
export const POLICY = Object.freeze({
  excludeExcusedFromAttendance: true, // Rule 1
  lateCountsAsCompleted: true, // Rule 2
});

export const SCORE_LIMITS = Object.freeze({
  evaluation: 100, // evaluation score is out of 100
  viva: 20, // viva score is out of 20
});

// Attendance spread brackets used by the bar chart.
export const ATTENDANCE_BUCKETS = Object.freeze([
  { key: 'lt65', label: '< 65%', min: -Infinity, max: 65 },
  { key: '65to74', label: '65–74%', min: 65, max: 75 },
  { key: '75to84', label: '75–84%', min: 75, max: 85 },
  { key: '85plus', label: '85%+', min: 85, max: Infinity },
]);

export const STUDENT_STATUS = Object.freeze({ ACTIVE: 'ACTIVE', INACTIVE: 'INACTIVE' });

export const STANDING = Object.freeze({
  AT_RISK: 'AT_RISK',
  ON_TRACK: 'ON_TRACK',
  NO_DATA: 'NO_DATA',
});

export const PAGE_SIZE = 15;

// The dashboard manages a single batch.
export const BATCH_ID = 'C101';
