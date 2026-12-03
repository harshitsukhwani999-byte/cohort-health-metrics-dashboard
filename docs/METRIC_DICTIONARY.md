# Metric dictionary

All metrics are calculated by one shared module, `src/utils/metrics.js`, which the React app, the Express API and the tests all import. That keeps every screen and every endpoint consistent (PRD risk: "metric definitions are ambiguous").

| Metric | Formula / definition | Missing or edge data | Used for |
|---|---|---|---|
| Total students | Count of **active** students in batch C101 | Inactive students are listed but not counted | Cohort size card |
| Attendance % (student) | `present ÷ eligible × 100`, where eligible = present + absent | Excused sessions are removed from the denominator. Duplicate records for the same day count once and are reported. No eligible sessions → `null` (shown as N/A) | Directory, risk rule |
| Average attendance (cohort) | Mean of valid student attendance percentages | Students with missing attendance are excluded and the excluded count is shown on the card | Attendance card, benchmark bar (75%) |
| Submission completion (student) | `completed ÷ expected × 100`. Completed = submitted + late | Late is counted as completed but shown separately. No expected assignments → N/A | Directory, risk rule |
| Submission completion (cohort) | `Σ completed ÷ Σ expected × 100` (pooled ratio) | Not an average of student percentages. Students with no expected assignments are excluded | Submission card |
| Evaluation score | Out of 100, entered by a Program Lead | Missing → N/A, excluded from the average | Evaluation card, performance graphs |
| Viva score | Out of 20, entered by a Program Lead | Missing → N/A, excluded from the average | Evaluation card, performance graphs |
| Combined score | Mean of `evaluation %` and `viva ÷ 20 × 100` | If only one score exists it is used alone | CSV report column |
| At-risk flag | Attendance **< 75%** OR submission completion **< 60%** | Missing data is never treated as 0%. A student with no data in either metric is "No data", not at risk | At-risk card, badges, directory filter |
| At-risk reasons | Every triggered rule, e.g. "Attendance below 75%" | A student meeting both conditions has one entry with both reasons | Detail view, CSV |
| Standing ratio | On-track ÷ (on-track + at-risk), and at-risk ÷ the same | "No data" students are left out of the ratio | Donut chart |
| Attendance spread | Brackets `< 65%`, `65–74%`, `75–84%`, `85%+` (upper bound exclusive: 74.9 is in 65–74) | Missing attendance is not bucketed | Bar chart |
| Evaluation / viva statistics | Average, median, min and max of recorded marks for active students | Students without a mark are skipped and the count of students with marks is shown | Combined and detailed performance graphs |
| Score bands | Mark as a % of the maximum: `80% and above`, `60–79%`, `below 60%` (upper bound exclusive) | Missing marks are not banded | Detailed evaluation and viva graphs |
| Student performance graph | The student's evaluation ÷ 100 and viva ÷ 20 as %, next to the batch averages | A missing mark shows as no bar | Student details |

## Rounding

Percentages are rounded to one decimal place at the end of the calculation (`79` stays `79`, `73.333` becomes `73.3`).

## Thresholds

The 75% and 60% thresholds live in `src/utils/config.js` (`DEFAULT_THRESHOLDS`). The API can override them with `AT_RISK_ATTENDANCE` and `AT_RISK_SUBMISSION`. They are initial project rules, not validated predictions, and a flag is a prompt for human review.

## Verified example (PRD sample data)

| Student | Attendance | Submitted / expected | Completion | Standing |
|---|---|---|---|---|
| S001 Aarav Sharma | 92% | 9 / 10 | 90% | On Track |
| S002 Diya Patel | 65% | 5 / 10 | 50% | At Risk (both reasons) |
| S003 Kabir Mehta | 80% | 7 / 10 | 70% | On Track |

Average attendance = (92 + 65 + 80) ÷ 3 = **79%**. Cohort completion = (9 + 5 + 7) ÷ 30 = **70%**. At-risk count = **1**. These are asserted in `src/utils/metrics.test.js` and `server/tests/api.test.js`.
