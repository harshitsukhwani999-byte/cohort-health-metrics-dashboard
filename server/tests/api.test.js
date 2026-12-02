import { readFileSync } from 'node:fs';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { createMemoryRepo } from '../src/repos/memoryRepo.js';

const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  corsOrigins: ['http://localhost:5173'],
  thresholds: { attendance: 75, submission: 60 },
};
const demo = JSON.parse(readFileSync(new URL('../../src/data/samplecohort.json', import.meta.url)));
const prdSample = JSON.parse(readFileSync(new URL('../../src/data/prd-sample.json', import.meta.url)));

function setup(dataset = demo, opts = {}) {
  const repo = createMemoryRepo({ dataset, ...opts });
  return { repo, app: createApp({ repo, config }) };
}

async function login(app, loginId, password) {
  const res = await request(app).post('/api/auth/login').send({ loginId, password });
  return res.body.token;
}

describe('health and login', () => {
  const { app } = setup();

  test('GET /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('login with ID and password, never returning the password hash', async () => {
    const res = await request(app).post('/api/auth/login').send({ loginId: 'admin', password: 'Admin@123' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.loginId).toBe('admin');
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash/);
  });

  test('wrong password or unknown ID gives 401 with the standard error shape', async () => {
    const wrong = await request(app).post('/api/auth/login').send({ loginId: 'admin', password: 'nope' });
    expect(wrong.status).toBe(401);
    expect(wrong.body).toEqual({ error: { code: 'INVALID_CREDENTIALS', message: 'Incorrect ID or password.' } });
    const unknown = await request(app).post('/api/auth/login').send({ loginId: 'someone', password: 'Admin@123' });
    expect(unknown.status).toBe(401);
  });

  test('missing ID or password gives 400', async () => {
    expect((await request(app).post('/api/auth/login').send({ password: 'x' })).status).toBe(400);
  });

  test.each([
    ['get', '/api/cohorts'],
    ['get', '/api/cohorts/C101/metrics'],
    ['get', '/api/cohorts/C101/students'],
    ['get', '/api/cohorts/C101/export'],
    ['get', '/api/students/STU-001'],
    ['patch', '/api/students/STU-001'],
    ['delete', '/api/students/STU-001'],
    ['get', '/api/outreach'],
  ])('%s %s without logging in gives 401', async (method, url) => {
    const res = await request(app)[method](url);
    expect(res.status).toBe(401);
  });

  test('expired token is reported as TOKEN_EXPIRED', async () => {
    const token = jwt.sign({ sub: 'x', role: 'PROGRAM_LEAD' }, config.jwtSecret, { expiresIn: -10 });
    const res = await request(app).get('/api/cohorts').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_EXPIRED');
  });

  test('a forged token is rejected', async () => {
    const token = jwt.sign({ sub: 'x', role: 'PROGRAM_LEAD' }, 'not-the-secret');
    const res = await request(app).get('/api/cohorts').set('Authorization', `Bearer ${token}`);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
  });
});

describe('metrics from the database layer match the PRD sample', () => {
  test('GET /api/cohorts/C101/metrics returns 3 / 79 / 70 / 1', async () => {
    const { app } = setup(prdSample, { withRecords: false });
    const token = await login(app, 'admin', 'Admin@123');
    const res = await request(app).get('/api/cohorts/C101/metrics').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ cohortId: 'C101', totalStudents: 3, averageAttendance: 79, submissionCompletion: 70, atRiskCount: 1 });
  });

  test('records-based metrics equal the summary values of the demo data', async () => {
    const withRecords = setup(demo, { withRecords: true }).app;
    const summaryOnly = setup(demo, { withRecords: false }).app;
    const a = await login(withRecords, 'admin', 'Admin@123');
    const b = await login(summaryOnly, 'admin', 'Admin@123');
    const r1 = await request(withRecords).get('/api/cohorts/C101/metrics').set('Authorization', `Bearer ${a}`);
    const r2 = await request(summaryOnly).get('/api/cohorts/C101/metrics').set('Authorization', `Bearer ${b}`);
    expect(r1.status).toBe(200);
    expect(r1.body.totalStudents).toBe(75);
    expect(r1.body).toEqual(r2.body);
  });
});

describe('single batch C101', () => {
  const { app } = setup();
  let auth;
  beforeAll(async () => {
    auth = { Authorization: `Bearer ${await login(app, 'admin', 'Admin@123')}` };
  });

  test('only batch C101 exists, with all 75 learners', async () => {
    const res = await request(app).get('/api/cohorts').set(auth);
    expect(res.body.cohorts.map((c) => c.id)).toEqual(['C101']);
    expect(res.body.cohorts[0].metrics.totalStudents).toBe(75);
  });

  test('invalid and unknown IDs give 400 and 404', async () => {
    expect((await request(app).get('/api/cohorts/bad%20id!/metrics').set(auth)).body.error.code).toBe('INVALID_COHORT_ID');
    expect((await request(app).get('/api/cohorts/C102/metrics').set(auth)).status).toBe(404);
    expect((await request(app).get('/api/students/S999').set(auth)).status).toBe(404);
  });
});

describe('student CRUD, import, export and outreach', () => {
  const { app } = setup();
  let auth;
  beforeAll(async () => {
    auth = { Authorization: `Bearer ${await login(app, 'admin', 'Admin@123')}` };
  });

  test('create, validate, update and delete a student', async () => {
    const bad = await request(app).post('/api/students').set(auth).send({ id: 'S900', name: 'New', cohortId: 'C101', attendancePercentage: 140 });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details).toContain('Attendance percentage must be between 0 and 100.');

    const created = await request(app)
      .post('/api/students')
      .set(auth)
      .send({ id: 'S900', name: 'New Learner', cohortId: 'C101', attendancePercentage: 70, totalAssignments: 10, submittedAssignments: 8 });
    expect(created.status).toBe(201);
    expect(created.body.student.reasons).toEqual(['Attendance below 75%']);

    const dup = await request(app).post('/api/students').set(auth).send({ id: 'S900', name: 'Again', cohortId: 'C101' });
    expect(dup.body.error.code).toBe('DUPLICATE_STUDENT_ID');

    const tooMany = await request(app).patch('/api/students/S900').set(auth).send({ submittedAssignments: 11 });
    expect(tooMany.status).toBe(400);

    const updated = await request(app).patch('/api/students/S900').set(auth).send({ attendancePercentage: 90, evaluationScore: 88 });
    expect(updated.body.student.atRisk).toBe(false);
    expect(updated.body.student.evaluationScore).toBe(88);

    expect((await request(app).delete('/api/students/S900').set(auth)).status).toBe(204);
    expect((await request(app).get('/api/students/S900').set(auth)).status).toBe(404);
  });

  test('import validates rows and reports skipped ones', async () => {
    const res = await request(app)
      .post('/api/cohorts/C101/import')
      .set(auth)
      .send({ students: [{ id: 'S950', name: 'Imported', attendancePercentage: '81' }, { id: 'S951', name: '', attendancePercentage: 50 }] });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ created: 1, updated: 0, skipped: 1 });
    expect(res.body.errors.length).toBe(1);
  });

  test('edit details: change ID, name, email and marks; records follow the new ID', async () => {
    const before = await request(app).get('/api/students/STU-002/attendance').set(auth);
    const res = await request(app)
      .patch('/api/students/STU-002')
      .set(auth)
      .send({ id: 'STU-102', name: 'Renamed Learner', email: 'renamed@example.com', evaluationScore: 91, vivaScore: 18.5 });
    expect(res.status).toBe(200);
    expect(res.body.student).toMatchObject({ id: 'STU-102', name: 'Renamed Learner', evaluationScore: 91, vivaScore: 18.5 });
    expect((await request(app).get('/api/students/STU-002').set(auth)).status).toBe(404);
    const after = await request(app).get('/api/students/STU-102/attendance').set(auth);
    expect(after.body.records.length).toBe(before.body.records.length);
  });

  test('edit details: rejects out-of-range marks and duplicate IDs', async () => {
    const viva = await request(app).patch('/api/students/STU-003').set(auth).send({ vivaScore: 21 });
    expect(viva.status).toBe(400);
    expect(viva.body.error.details).toContain('Viva score must be between 0 and 20.');
    const evalRes = await request(app).patch('/api/students/STU-003').set(auth).send({ evaluationScore: -1 });
    expect(evalRes.status).toBe(400);
    const dup = await request(app).patch('/api/students/STU-003').set(auth).send({ id: 'STU-004' });
    expect(dup.body.error.code).toBe('DUPLICATE_STUDENT_ID');
  });

  test('student list filters and export returns CSV', async () => {
    const list = await request(app).get('/api/cohorts/C101/students?onlyAtRisk=true&sort=attendance&dir=asc').set(auth);
    expect(list.body.students.every((s) => s.atRisk)).toBe(true);
    const att = list.body.students.map((s) => s.attendance.percentage).filter((v) => v !== null);
    expect(att).toEqual([...att].sort((a, b) => a - b));

    const csv = await request(app).get('/api/cohorts/C101/export?onlyAtRisk=true').set(auth);
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.text.split('\r\n').length).toBe(list.body.students.length + 1);

    const empty = await request(app).get('/api/cohorts/C101/export?q=zzzzzz').set(auth);
    expect(empty.body.error.code).toBe('NO_DATA_TO_EXPORT');
    expect((await request(app).get('/api/cohorts/C101/students?sort=bogus').set(auth)).status).toBe(400);
  });

  test('outreach log: create and mark answered', async () => {
    const created = await request(app)
      .post('/api/outreach')
      .set(auth)
      .send({ entries: [{ studentId: 'STU-007', channel: 'CALL', recipient: '+91 90001 20246', recipientType: 'GUARDIAN' }] });
    expect(created.status).toBe(201);
    const id = created.body.logs[0].id;
    expect(created.body.logs[0]).toMatchObject({ status: 'PENDING', cohortId: 'C101', channel: 'CALL' });
    const patched = await request(app).patch(`/api/outreach/${id}`).set(auth).send({ status: 'ANSWERED' });
    expect(patched.body.log.status).toBe('ANSWERED');
    const list = await request(app).get('/api/outreach').set(auth);
    expect(list.body.logs.map((l) => l.id)).toContain(id);
  });
});
