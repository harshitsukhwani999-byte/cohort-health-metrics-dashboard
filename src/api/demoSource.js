// Frontend-only data source (PRD: "for the frontend-only demo these
// operations can be implemented as JavaScript functions over the sample
// JSON"). It mirrors the API: same functions and the same shared metric
// functions. Batch C101 starts from src/data/samplecohort.json and every edit
// is saved in this browser's localStorage, so changes survive a refresh and a
// logout. "Reset data" in the navbar restores the original sample.

import {
  DEFAULT_THRESHOLDS,
  computeCohortMetrics,
  computeStudentMetrics,
  validateDataset,
  validateStudent,
} from '../utils/index.js';
import { ApiError } from './apiClient.js';

const STORE_KEY = 'chd-c101-data-v1';

// Loaded on demand so a load failure can be shown with a Retry button.
const loadSample = () => import('../data/samplecohort.json');

// Staff account for the frontend-only build. Only a salted SHA-256 hash of
// the password is stored here. Without a backend this cannot be fully secret
// (anyone can read browser code), so the API mode with JWT and bcrypt is the
// secure option; see README "Authentication".
export const DEMO_ACCOUNT = {
  loginId: 'admin',
  passwordHash: 'e58abfa5409cbb1517f7d50e595c4e7f49e97ad062ed378dac2f84e979fb34fc',
  user: { id: 'staff-admin', loginId: 'admin', name: 'Program Lead', email: 'admin@example.com', role: 'PROGRAM_LEAD', accessAll: true, cohortIds: ['C101'] },
};

async function sha256(text) {
  if (!globalThis.crypto?.subtle) throw new ApiError(0, 'INSECURE_CONTEXT', 'Login needs a secure page (https or localhost).');
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Checks an ID and password for the frontend-only build.
export async function verifyDemoLogin(loginId, password) {
  const id = String(loginId || '').trim().toLowerCase();
  const hash = await sha256(`cohort-health-c101:${id}:${password}`);
  if (id !== DEMO_ACCOUNT.loginId || hash !== DEMO_ACCOUNT.passwordHash) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Incorrect ID or password.');
  }
  return DEMO_ACCOUNT.user;
}

function readStore() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
  } catch {
    return null;
  }
}

function writeStore(state) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false; // storage full or blocked: keep working in memory
  }
}

// Restores the original sample data (removes all saved edits).
export function resetDemoData() {
  try {
    localStorage.removeItem(STORE_KEY);
  } catch {
    /* ignore */
  }
}

const delay = (ms = 120) => new Promise((r) => setTimeout(r, ms));
const forbidden = (msg = 'You do not have permission to do that.') => new ApiError(403, 'FORBIDDEN', msg);

export function createDemoSource({ user }) {
  let state = null;

  async function load() {
    if (state) return state;
    const saved = readStore();
    if (saved?.students) {
      state = saved;
      return state;
    }
    let json;
    try {
      json = (await loadSample()).default;
    } catch {
      throw new ApiError(0, 'SAMPLE_LOAD_FAILED', 'The sample cohort JSON could not be loaded.');
    }
    const { cohorts, students, errors } = validateDataset(json);
    if (cohorts.length === 0 && students.length === 0) {
      throw new ApiError(422, 'INVALID_DATA', `The sample data format is invalid. ${errors[0] || ''}`);
    }
    state = { cohorts, students, outreach: [], warnings: errors };
    writeStore(state);
    return state;
  }

  const save = () => writeStore(state);
  const canView = (cohortId) => user.accessAll || user.cohortIds.includes(cohortId);
  const isLead = () => user.role === 'PROGRAM_LEAD';
  const metricsOf = (s) => computeStudentMetrics(s, { thresholds: DEFAULT_THRESHOLDS });

  function requireCohort(cohortId) {
    const cohort = state.cohorts.find((c) => c.id === cohortId);
    if (!cohort) throw new ApiError(404, 'COHORT_NOT_FOUND', `Cohort ${cohortId} was not found.`);
    if (!canView(cohortId)) throw forbidden('You do not have access to this cohort.');
    return cohort;
  }

  function requireStudent(id) {
    const s = state.students.find((x) => x.id === id);
    if (!s) throw new ApiError(404, 'STUDENT_NOT_FOUND', `Student ${id} was not found.`);
    if (!canView(s.cohortId)) throw forbidden();
    return s;
  }

  return {
    mode: 'demo',
    // Restores the original sample (used by "Reset data").
    async reset() {
      resetDemoData();
      state = null;
    },
    async listCohorts() {
      await load();
      await delay();
      const cohorts = state.cohorts.filter((c) => canView(c.id));
      return {
        thresholds: DEFAULT_THRESHOLDS,
        warnings: state.warnings,
        cohorts: cohorts.map((c) => ({
          ...c,
          metrics: computeCohortMetrics(state.students.filter((s) => s.cohortId === c.id).map(metricsOf), c.id),
        })),
      };
    },
    async getStudents(cohortId) {
      await load();
      await delay();
      requireCohort(cohortId);
      return state.students.filter((s) => s.cohortId === cohortId).map(metricsOf);
    },
    async getMetrics(cohortId) {
      const students = await this.getStudents(cohortId);
      return computeCohortMetrics(students, cohortId);
    },
    async getStudentHistory(studentId) {
      await load();
      requireStudent(studentId);
      return { attendance: [], submissions: [] }; // sample JSON holds summaries only
    },
    async createStudent(data) {
      await load();
      if (!isLead()) throw forbidden('Only a Program Lead can enroll students.');
      const { valid, errors, value } = validateStudent(data);
      if (!valid) throw new ApiError(400, 'INVALID_STUDENT', 'Please fix the highlighted fields.', errors);
      requireCohort(value.cohortId);
      if (state.students.some((s) => s.id === value.id)) {
        throw new ApiError(400, 'DUPLICATE_STUDENT_ID', `Student ID ${value.id} already exists.`);
      }
      state.students.push(value);
      save();
      return metricsOf(value);
    },
    async updateStudent(id, patch) {
      await load();
      if (!isLead()) throw forbidden('Only a Program Lead can edit students.');
      const existing = requireStudent(id);
      const { valid, errors, value } = validateStudent({ ...existing, ...patch });
      if (!valid) throw new ApiError(400, 'INVALID_STUDENT', 'Please fix the highlighted fields.', errors);
      if (value.cohortId !== existing.cohortId) requireCohort(value.cohortId);
      if (value.id !== existing.id && state.students.some((s) => s.id === value.id)) {
        throw new ApiError(400, 'DUPLICATE_STUDENT_ID', `Student ID ${value.id} already exists.`);
      }
      // Keep outreach log entries linked when the student ID changes.
      if (value.id !== existing.id) {
        for (const log of state.outreach) if (log.studentId === existing.id) log.studentId = value.id;
      }
      Object.assign(existing, value);
      save();
      return metricsOf(existing);
    },
    async deleteStudent(id) {
      await load();
      if (!isLead()) throw forbidden('Only a Program Lead can remove students.');
      requireStudent(id);
      state.students = state.students.filter((s) => s.id !== id);
      save();
    },
    async importStudents(cohortId, rows) {
      await load();
      if (!isLead()) throw forbidden('Only a Program Lead can import rosters.');
      requireCohort(cohortId);
      const { students, errors } = validateDataset(rows.map((r) => ({ ...r, cohortId })));
      let created = 0;
      let updated = 0;
      const accepted = [];
      for (const s of students) {
        const existing = state.students.find((x) => x.id === s.id);
        if (existing) {
          Object.assign(existing, s);
          updated += 1;
          accepted.push(s);
        } else {
          state.students.push(s);
          created += 1;
          accepted.push(s);
        }
      }
      save();
      return { created, updated, skipped: rows.length - accepted.length, errors };
    },
    async listOutreach() {
      await load();
      return state.outreach.filter((l) => canView(l.cohortId));
    },
    async logOutreach(entries) {
      await load();
      const now = new Date().toISOString();
      const logs = entries.map((e) => {
        const s = requireStudent(e.studentId);
        return {
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          studentId: s.id,
          studentName: s.name,
          cohortId: s.cohortId,
          channel: e.channel,
          recipient: e.recipient,
          recipientType: e.recipientType,
          status: 'PENDING',
          createdAt: now,
          updatedAt: now,
        };
      });
      state.outreach = [...logs, ...state.outreach];
      save();
      return logs;
    },
    async updateOutreach(id, status) {
      await load();
      const log = state.outreach.find((l) => l.id === id);
      if (!log) throw new ApiError(404, 'OUTREACH_NOT_FOUND', 'That outreach entry was not found.');
      log.status = status;
      log.updatedAt = new Date().toISOString();
      save();
      return log;
    },
  };
}
