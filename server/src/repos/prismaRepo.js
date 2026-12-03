// PostgreSQL repository through Prisma. Same interface as memoryRepo.js.

import { PrismaClient } from '@prisma/client';

const STUDENT_COLUMNS = [
  'name', 'email', 'phone', 'guardianName', 'guardianPhone', 'guardianEmail', 'cohortId', 'status',
  'evaluationScore', 'vivaScore', 'attendancePercentage', 'totalAssignments', 'submittedAssignments', 'lateAssignments',
];

function pickStudent(data) {
  const out = {};
  if (data.id !== undefined) out.id = data.id; // ID changes cascade to records
  for (const key of STUDENT_COLUMNS) if (data[key] !== undefined) out[key] = data[key];
  return out;
}

const day = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : d);
const iso = (d) => (d instanceof Date ? d.toISOString() : d);

function mapStudent(s) {
  if (!s) return null;
  const { attendance = [], submissions = [], ...rest } = s;
  return {
    ...rest,
    attendanceRecords: attendance.map((a) => ({ ...a, date: day(a.date) })),
    submissionRecords: submissions.map((r) => ({ ...r, submittedAt: iso(r.submittedAt) })),
  };
}

function mapUser(u) {
  if (!u) return null;
  const { cohorts = [], ...rest } = u;
  return { ...rest, cohortIds: cohorts.map((c) => c.cohortId) };
}

const mapLog = (l) => ({ ...l, createdAt: iso(l.createdAt), updatedAt: iso(l.updatedAt) });
const mapCohort = (c) => c && { id: c.id, name: c.name, startDate: day(c.startDate), endDate: day(c.endDate) };

export function createPrismaRepo(prisma = new PrismaClient()) {
  const includeRecords = {
    attendance: { select: { id: true, date: true, status: true } },
    submissions: { select: { id: true, assignmentId: true, week: true, status: true, submittedAt: true } },
  };
  return {
    kind: 'prisma',
    prisma,
    async ping() {
      await prisma.$queryRaw`SELECT 1`;
      return true;
    },
    async findUserByLogin(login) {
      const key = String(login).trim();
      return mapUser(
        await prisma.user.findFirst({
          where: { OR: [{ loginId: { equals: key, mode: 'insensitive' } }, { email: key.toLowerCase() }] },
          include: { cohorts: true },
        }),
      );
    },
    async getUserById(id) {
      return mapUser(await prisma.user.findUnique({ where: { id }, include: { cohorts: true } }));
    },
    async listCohorts() {
      return (await prisma.cohort.findMany({ orderBy: { id: 'asc' } })).map(mapCohort);
    },
    async getCohort(id) {
      return mapCohort(await prisma.cohort.findUnique({ where: { id } }));
    },
    async listStudents(cohortIds) {
      const rows = await prisma.student.findMany({ where: { cohortId: { in: cohortIds } }, include: includeRecords, orderBy: { id: 'asc' } });
      return rows.map(mapStudent);
    },
    async getStudent(id) {
      return mapStudent(await prisma.student.findUnique({ where: { id }, include: includeRecords }));
    },
    async getAttendance(studentId) {
      const rows = await prisma.attendance.findMany({ where: { studentId }, orderBy: { date: 'asc' } });
      return rows.map((r) => ({ ...r, date: day(r.date) }));
    },
    async getSubmissions(studentId) {
      const rows = await prisma.submission.findMany({ where: { studentId }, orderBy: { week: 'asc' } });
      return rows.map((r) => ({ ...r, submittedAt: iso(r.submittedAt) }));
    },
    async createStudent(data) {
      return mapStudent(await prisma.student.create({ data: pickStudent(data), include: includeRecords }));
    },
    async updateStudent(id, data) {
      return mapStudent(await prisma.student.update({ where: { id }, data: pickStudent(data), include: includeRecords }));
    },
    async deleteStudent(id) {
      await prisma.student.delete({ where: { id } });
    },
    async upsertStudents(students) {
      const existing = new Set(
        (await prisma.student.findMany({ where: { id: { in: students.map((s) => s.id) } }, select: { id: true } })).map((s) => s.id),
      );
      await prisma.$transaction(
        students.map((s) =>
          prisma.student.upsert({ where: { id: s.id }, create: pickStudent(s), update: pickStudent(s) }),
        ),
      );
      const updated = students.filter((s) => existing.has(s.id)).length;
      return { created: students.length - updated, updated };
    },
    async listOutreach(cohortIds) {
      const rows = await prisma.outreachLog.findMany({ where: { cohortId: { in: cohortIds } }, orderBy: { createdAt: 'desc' }, take: 500 });
      return rows.map(mapLog);
    },
    async getOutreach(id) {
      const row = await prisma.outreachLog.findUnique({ where: { id } });
      return row ? mapLog(row) : null;
    },
    async createOutreach(entries) {
      const rows = await prisma.$transaction(entries.map((data) => prisma.outreachLog.create({ data })));
      return rows.map(mapLog);
    },
    async updateOutreach(id, data) {
      return mapLog(await prisma.outreachLog.update({ where: { id }, data }));
    },
  };
}
