// Seeds PostgreSQL with the fictional demo cohorts, students, raw attendance
// and submission records, and demo users.  Run: npm run seed -w server
import { readFileSync } from 'node:fs';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { validateDataset } from '../../src/utils/index.js';
import { buildRecords } from '../src/lib/sampleRecords.js';
import { DEMO_USERS } from '../src/repos/demoUsers.js';

const prisma = new PrismaClient();
const dataset = JSON.parse(readFileSync(new URL('../../src/data/samplecohort.json', import.meta.url), 'utf8'));

async function main() {
  const { cohorts, students, errors } = validateDataset(dataset);
  if (errors.length) console.warn('Dataset warnings:\n' + errors.join('\n'));

  await prisma.$transaction([
    prisma.outreachLog.deleteMany(),
    prisma.attendance.deleteMany(),
    prisma.submission.deleteMany(),
    prisma.student.deleteMany(),
    prisma.cohortAccess.deleteMany(),
    prisma.cohort.deleteMany(),
    prisma.user.deleteMany(),
  ]);

  for (const c of cohorts) {
    await prisma.cohort.create({
      data: { id: c.id, name: c.name, startDate: c.startDate ? new Date(c.startDate) : null, endDate: c.endDate ? new Date(c.endDate) : null },
    });
  }

  for (const [i, s] of students.entries()) {
    const cohort = cohorts.find((c) => c.id === s.cohortId);
    const { attendance, submissions } = buildRecords(s, i, cohort?.startDate);
    await prisma.student.create({
      data: {
        ...s,
        attendance: { create: attendance.map((a) => ({ date: new Date(a.date), status: a.status })) },
        submissions: {
          create: submissions.map((r) => ({ ...r, submittedAt: r.submittedAt ? new Date(r.submittedAt) : null })),
        },
      },
    });
  }

  for (const u of DEMO_USERS) {
    await prisma.user.create({
      data: {
        loginId: u.loginId,
        name: u.name,
        email: u.email,
        role: u.role,
        accessAll: u.accessAll,
        passwordHash: await bcrypt.hash(u.password, 10),
        cohorts: { create: u.cohortIds.map((cohortId) => ({ cohortId })) },
      },
    });
  }
  console.log(`Seeded ${cohorts.length} cohorts, ${students.length} students and ${DEMO_USERS.length} users.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
