-- Staff now sign in with an ID (e.g. "admin") and there is a single batch
-- managed by program leads, so mentor accounts are removed.

-- 1. Add the login ID, filled from the email for existing accounts.
ALTER TABLE "User" ADD COLUMN "loginId" TEXT;
UPDATE "User" SET "loginId" = split_part("email", '@', 1);

-- 2. Hand any outreach logged by mentor accounts to the first program lead,
--    then remove the mentor accounts (their CohortAccess rows cascade).
UPDATE "OutreachLog"
SET "createdById" = (SELECT "id" FROM "User" WHERE "role" = 'PROGRAM_LEAD' ORDER BY "createdAt" LIMIT 1)
WHERE "createdById" IN (SELECT "id" FROM "User" WHERE "role" = 'MENTOR')
  AND EXISTS (SELECT 1 FROM "User" WHERE "role" = 'PROGRAM_LEAD');
DELETE FROM "OutreachLog" WHERE "createdById" IN (SELECT "id" FROM "User" WHERE "role" = 'MENTOR');
DELETE FROM "User" WHERE "role" = 'MENTOR';

ALTER TABLE "User" ALTER COLUMN "loginId" SET NOT NULL;
CREATE UNIQUE INDEX "User_loginId_key" ON "User"("loginId");

-- 3. Drop the MENTOR value from the Role enum.
CREATE TYPE "Role_new" AS ENUM ('PROGRAM_LEAD');
ALTER TABLE "User" ALTER COLUMN "role" TYPE "Role_new" USING ("role"::text::"Role_new");
ALTER TYPE "Role" RENAME TO "Role_old";
ALTER TYPE "Role_new" RENAME TO "Role";
DROP TYPE "Role_old";
