# Cohort Health Metrics Dashboard (`PST_AD_055`)

A dashboard for academic mentors and program leads to track attendance, assignment submissions, evaluation and viva scores, flag at-risk learners with clear rules, and follow up with students and parents.

It runs two ways:

1. **Frontend-only demo** (4-week milestone): React reads `src/data/samplecohort.json` (75 learners in 2 cohorts) with predefined demo roles. No backend needed, so it deploys to Vercel as is.
2. **Full PERN version** (10-week target): React + Express + PostgreSQL (Prisma), JWT login, roles enforced on the backend.

Team: Akhil Anand Singh, Harshit Vikki Sukhawani. Mentor: Tanishka.

## Features

**Executive KPIs and cohort analytics**
- Summary cards: total cohort size, average attendance with a 75% benchmark bar, submission completion, average evaluation (/100) and viva (/20), at-risk count.
- Automatic risk detection: attendance below 75% or submissions below 60%, with every reason shown.
- Standing ratio donut (On-Track vs At-Risk %) and Attendance Spread bar chart (< 65%, 65–74%, 75–84%, 85%+). If the chart library fails, a table is shown instead.

**Leaderboards**
- Top 3 performers by combined evaluation + viva score.
- Priority Attention: the 3 most urgent at-risk learners by lowest attendance, with guardian name, number and a one-click call button.

**Learner directory**
- Instant search by name, student ID or parent name; sort by evaluation, attendance, submissions or name (click again to flip direction); Only At-Risk toggle; 15 learners per page.
- Program Leads can enroll students (modal), view student and guardian details with score cards, edit metrics inline, and remove records.
- Import rosters from `.json` or `.csv` (validated, bad rows listed and skipped). Export the current filtered view to CSV.

**Outreach and audit log**
- Contact menu on every learner: call (`tel:`) student or parent, WhatsApp (`wa.me`) progress message to parent or student, Auto-Mail warning (`mailto:`) to the student with the parent CC'd.
- **Notify All At-Risk** opens one pre-filled warning email with every at-risk student and parent in BCC.
- **Alerts & Calls** drawer logs every action with channel, recipient and timestamp; toggle Mark Answered / Answered ✓.
- Dark / Light mode toggle (navbar and drawer), remembered per browser.

**Other**
- Program Lead cohort comparison table; metric dictionary pop-up.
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

Open http://localhost:5173, choose the dataset, and continue as Program Lead or Mentor. Demo edits are kept for the browser tab session and cleared on logout.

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
npm run seed                # 2 cohorts, 75 learners, raw attendance/submission records, 3 users
npm run dev
```

Then run the frontend with `VITE_API_URL=http://localhost:5000` as in option B.

Seeded accounts (fictional, change before any public deployment):

| Email | Password | Role | Access |
|---|---|---|---|
| lead@example.com | Lead@123 | Program Lead | All cohorts |
| mentor@example.com | Mentor@123 | Mentor | C101 only |
| mentor2@example.com | Mentor@123 | Mentor | C102 only |

### Tests, lint and build

```bash
npm test               # 32 tests: metrics, at-risk rules, validation, CSV, search/sort
npm run lint
npm run build
cd server && npm test  # 22 tests: auth, API, role isolation, CRUD, import, outreach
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
| User | id, name, email (unique), passwordHash, role (MENTOR / PROGRAM_LEAD), accessAll |
| Cohort | id, name, startDate, endDate |
| CohortAccess | userId + cohortId (mentor assignment / lead permissions) |
| Student | id, name, email, phone, guardianName/Phone/Email, cohortId, status, evaluationScore, vivaScore, plus optional summary fields (attendancePercentage, totalAssignments, submittedAssignments, lateAssignments) |
| Attendance | studentId, date, status (PRESENT / ABSENT / EXCUSED); unique (studentId, date) |
| Submission | studentId, assignmentId, week, status (SUBMITTED / PENDING / LATE), submittedAt; unique (studentId, assignmentId) |
| OutreachLog | studentId, studentName, cohortId, channel, recipient, recipientType, status (PENDING / ANSWERED), createdById, createdAt |

Indexes: Student(cohortId), Student(cohortId, status), Student(name), Attendance(studentId), Submission(studentId), Submission(week), CohortAccess(cohortId), OutreachLog(cohortId, createdAt).

When a student has raw attendance/submission records, metrics are computed from them. When they do not (for example a roster imported from CSV), the summary fields are used. In the seeded database every demo student has raw records, and a test checks the two paths give identical cohort metrics.

## API

All endpoints except health and login need `Authorization: Bearer <token>`. Errors always look like `{ "error": { "code": "INVALID_COHORT_ID", "message": "Please provide a valid cohort ID." } }`.

| Method | Endpoint | Purpose | Roles |
|---|---|---|---|
| GET | /api/health | API and database status | public |
| POST | /api/auth/login | Log in, returns JWT + user | public |
| GET | /api/auth/me | Current user | any |
| GET | /api/cohorts | Permitted cohorts with summary metrics | any |
| GET | /api/cohorts/:id/metrics | Cohort summary metrics | any with access |
| GET | /api/cohorts/:id/students | Student metrics and at-risk status (`?q=&onlyAtRisk=true&sort=attendance&dir=asc`) | any with access |
| GET | /api/cohorts/:id/export | CSV export (same filters, same permissions) | any with access |
| POST | /api/cohorts/:id/import | Bulk import `{ students: [...] }` | Program Lead |
| GET | /api/students/:id | Student details, metrics, reasons | any with access |
| GET | /api/students/:id/attendance | Attendance history | any with access |
| GET | /api/students/:id/submissions | Submission history | any with access |
| POST | /api/students | Enroll a student | Program Lead |
| PATCH | /api/students/:id | Edit details or metrics | Program Lead |
| DELETE | /api/students/:id | Remove a student | Program Lead |
| GET | /api/outreach | Outreach log for permitted cohorts (`?cohortId=`) | any |
| POST | /api/outreach | Log actions `{ entries: [...] }` | any with access |
| PATCH | /api/outreach/:id | Set `status` to ANSWERED or PENDING | any with access |

Status codes: 400 invalid input or filter, 401 not logged in or token expired (`TOKEN_EXPIRED`), 403 no permission, 404 not found, 503 database unavailable, 500 unexpected.

## Roles and access rules

| | Mentor | Program Lead |
|---|---|---|
| Cohorts visible | Only assigned (CohortAccess) | All if `accessAll`, otherwise assigned |
| View metrics, students, export | Assigned cohorts | Permitted cohorts |
| Enroll / edit / delete / import | No (403) | Yes, in permitted cohorts |
| Outreach and log follow-up | Yes, in assigned cohorts | Yes |
| Cohort comparison table | No | Yes |

Checks run on the backend for every request (`server/src/lib/access.js`); the frontend only hides buttons for convenience. The user is reloaded from the database on each request so revoked access applies at once.

## Metric definitions and at-risk rules

See [docs/METRIC_DICTIONARY.md](docs/METRIC_DICTIONARY.md). In short: attendance = present ÷ eligible (excused excluded); completion = completed ÷ expected (late counts, shown separately); cohort completion is a pooled ratio; at risk if attendance < 75% or completion < 60%, with all reasons shown; missing data is never treated as 0%.

## Data safety

- All sample data is fictional (`example.com` emails, made-up numbers).
- Passwords are bcrypt hashes; tokens, passwords and request bodies are never logged.
- Secrets come from environment variables; nothing secret is in the frontend.
- Imported and submitted data is validated (ranges, negative counts, submitted ≤ expected, unique IDs) on both client and server.
- CSV export guards against spreadsheet formula injection.
- Logout clears the session, demo data and cached queries.

## Design decisions and assumptions

- **Outreach does not send anything automatically.** The PRD lists automated messaging and alert delivery as out of scope, so call, WhatsApp and email buttons open the user's own dialer, WhatsApp or mail app with a pre-filled draft, and the user presses Send. "Notify All At-Risk" opens one BCC draft. The app only records that the action was opened.
- Fields beyond the PRD data model (phone, guardian details, evaluation and viva scores, outreach log) were added for the requested dashboard features.
- Combined score for the leaderboard weights evaluation and viva equally after converting both to percentages.
- Inline editing of attendance/submissions applies to students whose metrics come from summary values. Where raw records exist, those numbers are computed and the inputs are disabled; evaluation and viva are always editable.
- In demo mode there is no real authentication (PRD-approved demo limitation) and changes last only for the browser tab session.

## Screenshots and deployment link

_Add screenshots and the Vercel link here._

## Known limitations and future improvements

- Week filter and weekly progress summaries are not built yet (the data model has `Submission.week` ready).
- Thresholds are configurable by environment variable, not yet from the UI.
- No refresh tokens; users log in again when the token expires (2 hours by default).
- Outreach status is manual; there is no call or email delivery tracking.
- Possible next steps: a Python notebook that recomputes the same metrics, attendance entry screens, per-week trend charts, and pagination on the API for very large cohorts.
