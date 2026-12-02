// Frontend-only demo data source (PRD: "for the frontend-only demo these
// operations can be implemented as JavaScript functions over the sample
// JSON"). It mirrors the API: same functions, same permission rules, and the
// same shared metric functions. Changes live in sessionStorage only, so they
// survive a page refresh but are cleared on logout.

import {
  DEFAULT_THRESHOLDS,
  computeCohortMetrics,
  computeStudentMetrics,
  validateDataset,
  validateStudent,
} from '../utils/index.js';
import { ApiError } from './apiClient.js';

const STORE_KEY = 'chd-demo-store';

// Sample JSON files in src/data, loaded on demand so a load failure can be
// shown with a Retry button (PRD section 12).
export const DEMO_DATASETS = {
  demo: { label: 'Cohort dataset (2 cohorts, 75 learners)', load: () => import('../data/samplecohort.json') },
  prd: { label: 'PRD sample (1 cohort, 3 learners)', load: () => import('../data/prd-sample.json') },
};

export const DEMO_USERS = {
  PROGRAM_LEAD: { id: 'demo-lead', name: 'Demo Program Lead', email: 'lead@example.com', role: 'PROGRAM_LEAD', accessAll: true, cohortIds: [] },
  MENTOR: { id: 'demo-mentor', name: 'Demo Mentor', email: 'mentor@example.com', role: 'MENTOR', accessAll: false, cohortIds: ['C101'] },
};

function readStore() {
  try {
    return JSON.parse(sessionStorage.getItem(STORE_KEY) || 'null');
  } catch {
    return null;
  }
}

function writeStore(state) {
  try {
    sessionStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked: keep working in memory */
  }
}

export function clearDemoStore() {
  try {
    sessionStorage.removeItem(STORE_KEY);
  } catch {
    /* ignore */
  }
}

const delay = (ms = 120) => new Promise((r) => setTimeout(r, ms));
const forbidden = (msg = 'You do not have permission to do that.') => new ApiError(403, 'FORBIDDEN', msg);

export function createDemoSource({ user, datasetKey = 'demo' }) {
  let state = null;

  async function load() {
    if (state) return state;
    const saved = readStore();
    if (saved && saved.datasetKey === datasetKey) {
      state = saved;
      return state;
    }
    const dataset = DEMO_DATASETS[datasetKey] || DEMO_DATASETS.demo;
    let json;
    try {
      json = (await dataset.load()).default;
    } catch {
      throw new ApiError(0, 'SAMPLE_LOAD_FAILED', 'The sample cohort JSON could not be loaded.');
    }
    const { cohorts, students, errors } = validateDataset(json);
    if (cohorts.length === 0 && students.length === 0) {
      throw new ApiError(422, 'INVALID_DATA', `The sample data format is invalid. ${errors[0] || ''}`);
    }
    state = { datasetKey, cohorts, students, outreach: [], warnings: errors };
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
      const { valid, errors, value } = validateStudent({ ...existing, ...patch, id: existing.id });
      if (!valid) throw new ApiError(400, 'INVALID_STUDENT', 'Please fix the highlighted fields.', errors);
      if (value.cohortId !== existing.cohortId) requireCohort(value.cohortId);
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
        if (existing && existing.cohortId !== cohortId) {
          errors.push(`Student ${s.id}: already enrolled in another cohort, row skipped.`);
        } else if (existing) {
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
