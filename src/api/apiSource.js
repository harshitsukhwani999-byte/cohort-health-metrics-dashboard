// Full-stack data source: talks to the Express API (JWT protected).
import { createApiClient } from './apiClient.js';

export function createApiSource({ token, onUnauthorized }) {
  const { request } = createApiClient({ token, onUnauthorized });
  const enc = encodeURIComponent;
  return {
    mode: 'api',
    listCohorts: () => request('/api/cohorts'),
    getStudents: async (cohortId) => (await request(`/api/cohorts/${enc(cohortId)}/students`)).students,
    getMetrics: (cohortId) => request(`/api/cohorts/${enc(cohortId)}/metrics`),
    async getStudentHistory(studentId) {
      const [a, s] = await Promise.all([
        request(`/api/students/${enc(studentId)}/attendance`),
        request(`/api/students/${enc(studentId)}/submissions`),
      ]);
      return { attendance: a.records, submissions: s.records };
    },
    createStudent: async (data) => (await request('/api/students', { method: 'POST', body: data })).student,
    updateStudent: async (id, patch) => (await request(`/api/students/${enc(id)}`, { method: 'PATCH', body: patch })).student,
    deleteStudent: (id) => request(`/api/students/${enc(id)}`, { method: 'DELETE' }),
    importStudents: (cohortId, students) => request(`/api/cohorts/${enc(cohortId)}/import`, { method: 'POST', body: { students } }),
    listOutreach: async () => (await request('/api/outreach')).logs,
    logOutreach: async (entries) => (await request('/api/outreach', { method: 'POST', body: { entries } })).logs,
    updateOutreach: async (id, status) => (await request(`/api/outreach/${enc(id)}`, { method: 'PATCH', body: { status } })).log,
  };
}
