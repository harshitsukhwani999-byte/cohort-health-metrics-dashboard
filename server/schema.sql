-- PostgreSQL schema for the Cohort Health Metrics Dashboard (PST_AD_055).
--
-- This is the same schema Prisma creates from prisma/schema.prisma (see
-- prisma/migrations). Normally you run `npx prisma migrate deploy` instead.
-- This file is kept for reference, for the SQL learning goal, and for anyone
-- who wants to create the tables by hand:  psql -d cohort_health -f schema.sql
--
-- Tables: User (staff accounts with login ID), Cohort (batch C101),
-- CohortAccess (which accounts see which batch), Student,
-- Attendance (one row per student per day), Submission (one row per student
-- per assignment), OutreachLog (calls / WhatsApp / emails opened by staff).
-- Metrics are NOT stored: they are calculated from these rows by
-- src/utils/metrics.js so every screen uses the same formulas.

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('PROGRAM_LEAD');

-- CreateEnum
CREATE TYPE "StudentStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "AttendanceStatus" AS ENUM ('PRESENT', 'ABSENT', 'EXCUSED');

-- CreateEnum
CREATE TYPE "SubmissionStatus" AS ENUM ('SUBMITTED', 'PENDING', 'LATE');

-- CreateEnum
CREATE TYPE "OutreachChannel" AS ENUM ('CALL', 'WHATSAPP', 'EMAIL', 'BULK_EMAIL');

-- CreateEnum
CREATE TYPE "OutreachStatus" AS ENUM ('PENDING', 'ANSWERED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "loginId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "accessAll" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Cohort" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Cohort_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CohortAccess" (
    "userId" TEXT NOT NULL,
    "cohortId" TEXT NOT NULL,

    CONSTRAINT "CohortAccess_pkey" PRIMARY KEY ("userId","cohortId")
);

-- CreateTable
CREATE TABLE "Student" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "guardianName" TEXT,
    "guardianPhone" TEXT,
    "guardianEmail" TEXT,
    "cohortId" TEXT NOT NULL,
    "status" "StudentStatus" NOT NULL DEFAULT 'ACTIVE',
    "evaluationScore" DOUBLE PRECISION,
    "vivaScore" DOUBLE PRECISION,
    "attendancePercentage" DOUBLE PRECISION,
    "totalAssignments" INTEGER,
    "submittedAssignments" INTEGER,
    "lateAssignments" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Student_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Attendance" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "status" "AttendanceStatus" NOT NULL,

    CONSTRAINT "Attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Submission" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "week" INTEGER NOT NULL,
    "status" "SubmissionStatus" NOT NULL,
    "submittedAt" TIMESTAMP(3),

    CONSTRAINT "Submission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OutreachLog" (
    "id" TEXT NOT NULL,
    "studentId" TEXT,
    "studentName" TEXT NOT NULL,
    "cohortId" TEXT NOT NULL,
    "channel" "OutreachChannel" NOT NULL,
    "recipient" TEXT NOT NULL,
    "recipientType" TEXT NOT NULL,
    "status" "OutreachStatus" NOT NULL DEFAULT 'PENDING',
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OutreachLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_loginId_key" ON "User"("loginId");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "CohortAccess_cohortId_idx" ON "CohortAccess"("cohortId");

-- CreateIndex
CREATE INDEX "Student_cohortId_idx" ON "Student"("cohortId");

-- CreateIndex
CREATE INDEX "Student_cohortId_status_idx" ON "Student"("cohortId", "status");

-- CreateIndex
CREATE INDEX "Student_name_idx" ON "Student"("name");

-- CreateIndex
CREATE INDEX "Attendance_studentId_idx" ON "Attendance"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "Attendance_studentId_date_key" ON "Attendance"("studentId", "date");

-- CreateIndex
CREATE INDEX "Submission_studentId_idx" ON "Submission"("studentId");

-- CreateIndex
CREATE INDEX "Submission_week_idx" ON "Submission"("week");

-- CreateIndex
CREATE UNIQUE INDEX "Submission_studentId_assignmentId_key" ON "Submission"("studentId", "assignmentId");

-- CreateIndex
CREATE INDEX "OutreachLog_cohortId_createdAt_idx" ON "OutreachLog"("cohortId", "createdAt");

-- AddForeignKey
ALTER TABLE "CohortAccess" ADD CONSTRAINT "CohortAccess_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CohortAccess" ADD CONSTRAINT "CohortAccess_cohortId_fkey" FOREIGN KEY ("cohortId") REFERENCES "Cohort"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Student" ADD CONSTRAINT "Student_cohortId_fkey" FOREIGN KEY ("cohortId") REFERENCES "Cohort"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutreachLog" ADD CONSTRAINT "OutreachLog_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutreachLog" ADD CONSTRAINT "OutreachLog_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Example query: at-risk check straight from raw records (the API uses the
-- shared JavaScript functions, this is only to show the same rule in SQL).
-- Attendance % = present / (present + absent); excused is excluded.
-- Completion % = (submitted + late) / expected.
SELECT
    s."id",
    s."name",
    ROUND(100.0 * COUNT(*) FILTER (WHERE a."status" = 'PRESENT')
          / NULLIF(COUNT(*) FILTER (WHERE a."status" IN ('PRESENT', 'ABSENT')), 0), 1) AS attendance_pct,
    (SELECT ROUND(100.0 * COUNT(*) FILTER (WHERE sub."status" IN ('SUBMITTED', 'LATE')) / NULLIF(COUNT(*), 0), 1)
       FROM "Submission" sub WHERE sub."studentId" = s."id") AS completion_pct
FROM "Student" s
LEFT JOIN "Attendance" a ON a."studentId" = s."id"
WHERE s."cohortId" = 'C101' AND s."status" = 'ACTIVE'
GROUP BY s."id", s."name"
ORDER BY attendance_pct ASC NULLS LAST;
