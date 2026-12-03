// In-memory repository with the same interface as the Prisma repository.
// Used for automated tests and for running the API without PostgreSQL.

import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { validateDataset } from '../../../src/utils/index.js';
import { buildRecords } from '../lib/sampleRecords.js';
import { DEMO_USERS } from './demoUsers.js';

const clone = (v) => structuredClone(v);

export function createMemoryRepo({ dataset, users = DEMO_USERS, withRecords = true } = {}) {
  const state = { users: [], cohorts: [], students: [], attendance: new Map(), submissions: new Map(), outreach: [] };

  for (const u of users) {
    state.users.push({
      id: u.id || randomUUID(),
      loginId: u.loginId,
      name: u.name,
      email: u.email.toLowerCase(),
      passwordHash: u.passwordHash || bcrypt.hashSync(u.password, 8),
      role: u.role,
      accessAll: Boolean(u.accessAll),
      cohortIds: [...(u.cohortIds || [])],
    });
  }

  if (dataset) {
    const { cohorts, students } = validateDataset(dataset);
    state.cohorts = cohorts.map((c) => ({ id: c.id, name: c.name, startDate: c.startDate, endDate: c.endDate }));
    students.forEach((s, i) => {
      const cohort = state.cohorts.find((c) => c.id === s.cohortId);
      state.students.push({ ...s });
      if (withRecords) {
        const { attendance, submissions } = buildRecords(s, i, cohort?.startDate);
        state.attendance.set(s.id, attendance.map((r) => ({ id: randomUUID(), studentId: s.id, ...r })));
        state.submissions.set(s.id, submissions.map((r) => ({ id: randomUUID(), studentId: s.id, ...r })));
      }
    });
  }

  const withRecordsOf = (s) => ({
    ...clone(s),
    attendanceRecords: clone(state.attendance.get(s.id) || []),
    submissionRecords: clone(state.submissions.get(s.id) || []),
  });

  return {
    kind: 'memory',
    async ping() {
      return true;
    },
    async findUserByLogin(login) {
      const key = String(login).toLowerCase();
      return clone(state.users.find((u) => u.loginId.toLowerCase() === key || u.email === key) || null);
    },
    async getUserById(id) {
      return clone(state.users.find((u) => u.id === id) || null);
    },
    async listCohorts() {
      return clone(state.cohorts);
    },
    async getCohort(id) {
      return clone(state.cohorts.find((c) => c.id === id) || null);
    },
    async listStudents(cohortIds) {
      return state.students.filter((s) => cohortIds.includes(s.cohortId)).map(withRecordsOf);
    },
    async getStudent(id) {
      const s = state.students.find((x) => x.id === id);
      return s ? withRecordsOf(s) : null;
    },
    async getAttendance(studentId) {
      return clone(state.attendance.get(studentId) || []).sort((a, b) => a.date.localeCompare(b.date));
    },
    async getSubmissions(studentId) {
      return clone(state.submissions.get(studentId) || []).sort((a, b) => a.week - b.week);
    },
    async createStudent(data) {
      state.students.push({ ...data });
      return withRecordsOf(data);
    },
    async updateStudent(id, data) {
      const s = state.students.find((x) => x.id === id);
      Object.assign(s, data);
      if (data.id && data.id !== id) {
        // Student ID changed: move the student's records and log entries too.
        for (const map of [state.attendance, state.submissions]) {
          if (map.has(id)) {
            map.set(data.id, map.get(id).map((r) => ({ ...r, studentId: data.id })));
            map.delete(id);
          }
        }
        for (const log of state.outreach) if (log.studentId === id) log.studentId = data.id;
      }
      return withRecordsOf(s);
    },
    async deleteStudent(id) {
      state.students = state.students.filter((s) => s.id !== id);
      state.attendance.delete(id);
      state.submissions.delete(id);
      for (const log of state.outreach) if (log.studentId === id) log.studentId = null;
    },
    async upsertStudents(students) {
      let created = 0;
      let updated = 0;
      for (const s of students) {
        const existing = state.students.find((x) => x.id === s.id);
        if (existing) {
          Object.assign(existing, s);
          updated += 1;
        } else {
          state.students.push({ ...s });
          created += 1;
        }
      }
      return { created, updated };
    },
    async listOutreach(cohortIds) {
      return clone(state.outreach.filter((l) => cohortIds.includes(l.cohortId))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async getOutreach(id) {
      return clone(state.outreach.find((l) => l.id === id) || null);
    },
    async createOutreach(entries) {
      const now = new Date().toISOString();
      const created = entries.map((e) => ({ id: randomUUID(), status: 'PENDING', createdAt: now, updatedAt: now, ...e }));
      state.outreach.push(...created);
      return clone(created);
    },
    async updateOutreach(id, data) {
      const log = state.outreach.find((l) => l.id === id);
      Object.assign(log, data, { updatedAt: new Date().toISOString() });
      return clone(log);
    },
  };
}
