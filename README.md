# Cohort Health Metrics Dashboard (`PST_AD_055`)

A dashboard for the batch C101 program team to track attendance, assignment submissions, evaluation and viva scores, flag at-risk learners with clear rules, and follow up with students and parents.

It runs two ways:

1. **Frontend-only demo** (4-week milestone): React reads `src/data/samplecohort.json` (75 learners in batch C101) behind an ID and password login. Edits are saved in the browser, so no backend is needed, so it deploys to Vercel as is.
2. **Full PERN version** (10-week target): React + Express + PostgreSQL (Prisma), JWT login, access enforced on the backend.

Team: Akhil Anand Singh, Harshit Vikki Sukhawani. Mentor: Tanishka.

## Features

**Secure login**
- Staff log in with an ID and password and can log out from the navbar. The dashboard is not reachable without logging in, and the session expires after 8 hours.

**Executive KPIs for batch C101**
- Summary cards: total batch size, average attendance with a 75% benchmark bar, submission completion, average evaluation (/100) and viva (/20), at-risk count.
- Automatic risk detection: attendance below 75% or submissions below 60%, with every reason shown.
- Standing ratio donut (On-Track vs At-Risk %) and Attendance Spread bar chart (< 65%, 65–74%, 75–84%, 85%+). If the chart library fails, a table is shown instead.

**Evaluation and viva performance graph**
- One combined graph of every learner's evaluation (out of 100, left axis) and viva (out of 20, right axis), ordered by student ID or by score, with batch averages and ranges.
- Click the graph, a legend entry or a metric to open the detailed view: separate Evaluation and Viva graphs with the batch average line, median, range and score bands (80% and above, 60–79%, below 60%). Click a bar to open that student. A button switches back to the combined graph, with a smooth transition both ways.

**Learner directory**
- Instant search by name, student ID or parent name; sort by evaluation, attendance, submissions or name (click again to flip direction); Only At-Risk toggle; 15 learners per page.
- Enroll students (modal), view student and guardian details with score cards, edit metrics inline, and remove records.
- **Edit Details** in a student's view: change name, student ID, email, phone, status, guardian details, attendance/submission figures, and evaluation and viva marks, then Save or Cancel. Marks are validated (evaluation 0–100, viva 0–20) before saving, and changes appear everywhere at once (cards, graphs, directory, exports) and persist after a refresh.
- Each student's view has their own Evaluation and Viva graph showing the actual marks next to the batch average. It updates as soon as the marks change.
- Import rosters from `.json` or `.csv` (validated, bad rows listed and skipped). Export the current filtered view to CSV.

**Outreach and audit log**
- Contact menu on every learner: call (`tel:`) student or parent, WhatsApp (`wa.me`) progress message to parent or student, Auto-Mail warning (`mailto:`) to the student with the parent CC'd.
- **Notify All At-Risk** opens one pre-filled warning email with every at-risk student and parent in BCC.
- **Alerts & Calls** drawer logs every action with channel, recipient and timestamp; toggle Mark Answered / Answered ✓.
- Dark / Light mode toggle (navbar and drawer), remembered per browser.

**Other**
- Metric dictionary pop-up.
- Clear error states with Retry, empty states ("No students found."), and session-expiry handling.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, Bootstrap 5.3, Bootstrap Icons |
| Charts | Chart.js 4 via react-chartjs-2 |
| Data fetching | TanStack React Query 5 |
| Backend | Node.js 20+, Express 5 |
| Database | PostgreSQL with Prisma ORM (`server/schema.sql` has the same schema in plain SQL) |
| Auth | JWT (jsonwebtoken), bcrypt password hashes |
| Tests | Jest (+ Supertest for the API) |
| Lint | ESLint |

## Project structure

```text
cohort-health-metrics-dashboard/
├── index.html, vite.config.js, eslint.config.js, package.json   React app config
├── .env.example                 VITE_API_URL (empty = demo mode)
├── src/
│   ├── main.jsx, App.jsx, index.css, App.css
│   ├── data/                    samplecohort.json (75 learners), prd-sample.json (PRD example)
│   ├── utils/                   Metric rules, validation, CSV, outreach links, search/sort (+ tests)
│   ├── api/                     Demo (JSON) and API data sources
│   ├── context/                 Auth, theme, toasts
│   ├── hooks/                   React Query hooks, outreach actions
│   └── components/              Dashboard UI
├── server/
│   ├── index.js                 Starts the Express API (port 5000)
│   ├── schema.sql               PostgreSQL schema in plain SQL
│   ├── .env.example
│   ├── prisma/                  schema.prisma, migrations, seed.js
│   ├── src/                     app.js, config, routes, middleware, repositories
│   └── tests/                   API and role-isolation tests
└── docs/METRIC_DICTIONARY.md
```

The metric functions in `src/utils` are shared: the React app and the Express server import the same file, so every screen and endpoint calculates identically.

## Getting started

Requires Node.js 20 or newer.

### Option A: frontend-only demo

```bash
npm install
npm run dev
```

Open http://localhost:5173 and log in:

| Login ID | Password |
|---|---|
| admin | Admin@123 |

Demo edits are saved in the browser's local storage, so they survive a refresh and a logout. Use the reset button in the navbar to go back to the original sample data.

### Option B: API without a database

```bash
cd server
npm install
cp .env.example .env        # then set DATA_SOURCE=memory
npm run dev                 # http://localhost:5000
```

In the project root, create `.env` with `VITE_API_URL=http://localhost:5000` and run `npm run dev`.

### Option C: full PERN with PostgreSQL

```bash
createdb cohort_health
cd server
npm install
cp .env.example .env        # set DATABASE_URL, JWT_SECRET, DATA_SOURCE=prisma
npx prisma migrate deploy   # creates the tables
npm run seed                # batch C101, 75 learners, raw attendance/submission records, 1 staff account
npm run dev
```

Then run the frontend with `VITE_API_URL=http://localhost:5000` as in option B.

Seeded account (change the password before any public deployment):

| Login ID | Password | Role |
|---|---|---|
| admin | Admin@123 | Program Lead (batch C101) |

The API also accepts the account's email (`admin@example.com`) as the login ID.

### Tests, lint and build

```bash
npm test               # metrics, at-risk rules, eval/viva stats, validation, CSV, search/sort
npm run lint
npm run build
cd server && npm test  # login, API, batch access, CRUD, edit details, import, outreach
```

### Deployment

The frontend deploys to Vercel with the default Vite settings (demo mode). For the full version, set `VITE_API_URL` in Vercel and host `server/` on Render or Railway with a managed PostgreSQL (`DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`; run `npx prisma migrate deploy && npm run seed` once).

## Data model

```
User ──< CohortAccess >── Cohort ──< Student ──< Attendance
                                          │──< Submission
                                          └──< OutreachLog >── User (createdBy)
```

| Table | Key fields |
|---|---|
| User | id, loginId (unique), name, email (unique), passwordHash, role (PROGRAM_LEAD), accessAll |
| Cohort | id, name, startDate, endDate |
| CohortAccess | userId + cohortId (which batches an account may open) |
| Student | id, name, email, phone, guardianName/Phone/Email, cohortId, status, evaluationScore, vivaScore, plus optional summary fields (attendancePercentage, totalAssignments, submittedAssignments, lateAssignments) |
| Attendance | studentId, date, status (PRESENT / ABSENT / EXCUSED); unique (studentId, date) |
| Submission | studentId, assignmentId, week, status (SUBMITTED / PENDING / LATE), submittedAt; unique (studentId, assignmentId) |
| OutreachLog | studentId, studentName, cohortId, channel, recipient, recipientType, status (PENDING / ANSWERED), createdById, createdAt |

Indexes: Student(cohortId), Student(cohortId, status), Student(name), Attendance(studentId), Submission(studentId), Submission(week), CohortAccess(cohortId), OutreachLog(cohortId, createdAt).

When a student has raw attendance/submission records, metrics are computed from them. When they do not (for example a roster imported from CSV), the summary fields are used. In the seeded database every demo student has raw records, and a test checks the two paths give identical cohort metrics.

## API

All endpoints except health and login need `Authorization: Bearer <token>`. Errors always look like `{ "error": { "code": "INVALID_COHORT_ID", "message": "Please provide a valid cohort ID." } }`.

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | /api/health | API and database status | public |
| POST | /api/auth/login | Log in with `{ loginId, password }`, returns JWT + user | public |
| GET | /api/auth/me | Current user | logged in |
| GET | /api/cohorts | Permitted cohorts with summary metrics | logged in |
| GET | /api/cohorts/:id/metrics | Cohort summary metrics | logged in |
| GET | /api/cohorts/:id/students | Student metrics and at-risk status (`?q=&onlyAtRisk=true&sort=attendance&dir=asc`) | logged in |
| GET | /api/cohorts/:id/export | CSV export (same filters, same permissions) | logged in |
| POST | /api/cohorts/:id/import | Bulk import `{ students: [...] }` | logged in |
| GET | /api/students/:id | Student details, metrics, reasons | logged in |
| GET | /api/students/:id/attendance | Attendance history | logged in |
| GET | /api/students/:id/submissions | Submission history | logged in |
| POST | /api/students | Enroll a student | logged in |
| PATCH | /api/students/:id | Edit details or metrics | logged in |
| DELETE | /api/students/:id | Remove a student | logged in |
| GET | /api/outreach | Outreach log for permitted cohorts (`?cohortId=`) | logged in |
| POST | /api/outreach | Log actions `{ entries: [...] }` | logged in |
| PATCH | /api/outreach/:id | Set `status` to ANSWERED or PENDING | logged in |

Status codes: 400 invalid input or filter, 401 not logged in or token expired (`TOKEN_EXPIRED`), 403 no permission, 404 not found, 503 database unavailable, 500 unexpected.

## Access rules

The dashboard covers one batch, C101. Every endpoint except health and login needs a valid token, and the account must have access to the batch (`accessAll` or a `CohortAccess` row). Requests for any other batch ID return 404.

Checks run on the backend for every request (`server/src/lib/access.js`); The user is reloaded from the database on each request so revoked access applies at once.

## Metric definitions and at-risk rules

See [docs/METRIC_DICTIONARY.md](docs/METRIC_DICTIONARY.md). In short: attendance = present ÷ eligible (excused excluded); completion = completed ÷ expected (late counts, shown separately); cohort completion is a pooled ratio; at risk if attendance < 75% or completion < 60%, with all reasons shown; missing data is never treated as 0%.

## Data safety

- All sample data is fictional (`example.com` emails, made-up numbers).
- Passwords are bcrypt hashes; tokens, passwords and request bodies are never logged.
- Secrets come from environment variables; nothing secret is in the frontend.
- Imported and submitted data is validated (ranges, negative counts, submitted ≤ expected, unique IDs) on both client and server.
- CSV export guards against spreadsheet formula injection.
- Logout clears the session and cached queries. Demo edits stay saved in the browser until you press reset.
- In demo mode the password is checked against a SHA-256 hash in the browser. This keeps the password out of the code but is not real security, because anyone can read frontend code. Use the API mode (bcrypt + JWT) for real deployments.

## Design decisions and assumptions

- **Outreach does not send anything automatically.** The PRD lists automated messaging and alert delivery as out of scope, so call, WhatsApp and email buttons open the user's own dialer, WhatsApp or mail app with a pre-filled draft, and the user presses Send. "Notify All At-Risk" opens one BCC draft. The app only records that the action was opened.
- Fields beyond the PRD data model (phone, guardian details, evaluation and viva scores, outreach log) were added for the requested dashboard features.
- The combined graph puts evaluation and viva on their own axes (out of 100 and out of 20) so both show their real marks. The detailed views and the student graph compare them as a % of the maximum marks.
- The CSV report keeps a combined score column: evaluation % and viva % averaged equally.
- Inline editing of attendance/submissions applies to students whose metrics come from summary values. Where raw records exist, those numbers are computed and the inputs are disabled; evaluation and viva are always editable.
- Demo mode keeps edits in the browser's local storage, so they are per browser and not shared between devices.

## Screenshots and deployment link

_Add screenshots and the Vercel link here._

## Known limitations and future improvements

- Week filter and weekly progress summaries are not built yet (the data model has `Submission.week` ready).
- Thresholds are configurable by environment variable, not yet from the UI.
- No refresh tokens; users log in again when the token expires (2 hours by default).
- Outreach status is manual; there is no call or email delivery tracking.
- Possible next steps: a Python notebook that recomputes the same metrics, attendance entry screens, per-week trend charts, and pagination on the API for very large cohorts.
