// Turns the summary values of the demo dataset into raw attendance and
// submission records, so the database-backed version computes the same
// metrics from records (as the PRD requires) instead of reading
// precomputed percentages.
//
// Attendance values in samplecohort.json are whole numbers, so 100 eligible
// sessions reproduce them exactly. Every other student also gets one excused
// session, which Rule 1 excludes from the denominator.

const SESSIONS = 100;

function sessionDates(start, count) {
  const dates = [];
  const d = new Date(`${start || '2026-09-01'}T00:00:00Z`);
  while (dates.length < count) {
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) dates.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return dates;
}

export function buildRecords(student, index, cohortStart) {
  const attendance = [];
  if (typeof student.attendancePercentage === 'number') {
    const present = Math.round((student.attendancePercentage / 100) * SESSIONS);
    const withExcused = index % 2 === 1;
    const dates = sessionDates(cohortStart, SESSIONS + (withExcused ? 1 : 0));
    // Spread absences across the term rather than bunching them at the end.
    const absentSlots = new Set();
    const absences = SESSIONS - present;
    for (let k = 0; k < absences; k += 1) absentSlots.add(Math.floor(((k + 0.5) * SESSIONS) / absences));
    let slot = 0;
    dates.forEach((date, i) => {
      if (withExcused && i === 30) {
        attendance.push({ date, status: 'EXCUSED' });
        return;
      }
      attendance.push({ date, status: absentSlots.has(slot) ? 'ABSENT' : 'PRESENT' });
      slot += 1;
    });
  }

  const submissions = [];
  const total = student.totalAssignments ?? 0;
  const completed = student.submittedAssignments ?? 0;
  const late = student.lateAssignments ?? 0;
  const dates = sessionDates(cohortStart, 60);
  for (let week = 1; week <= total; week += 1) {
    let status = 'PENDING';
    if (week <= completed) status = week > completed - late ? 'LATE' : 'SUBMITTED';
    submissions.push({
      assignmentId: `A${String(week).padStart(2, '0')}`,
      week,
      status,
      submittedAt: status === 'PENDING' ? null : `${dates[week * 5 - 1]}T${status === 'LATE' ? '23:30' : '18:00'}:00Z`,
    });
  }
  return { attendance, submissions };
}
