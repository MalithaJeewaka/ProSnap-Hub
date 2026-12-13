-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "ExpenseStatus" AS ENUM ('PENDING', 'PAID');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- AlterTable: shoots
ALTER TABLE "shoots"
  ADD COLUMN IF NOT EXISTS "locationMapUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "callSheetToken" TEXT,
  ADD COLUMN IF NOT EXISTS "callSheetEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "callSheetNotes" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "shoots_callSheetToken_key" ON "shoots"("callSheetToken");

-- AlterTable: expenses
ALTER TABLE "expenses"
  ADD COLUMN IF NOT EXISTS "status" "ExpenseStatus" NOT NULL DEFAULT 'PAID',
  ADD COLUMN IF NOT EXISTS "payeeName" TEXT;

-- Drop & re-add FK for ON DELETE SET NULL
ALTER TABLE "expenses" DROP CONSTRAINT IF EXISTS "expenses_projectId_fkey";
ALTER TABLE "expenses"
  ADD CONSTRAINT "expenses_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "expenses_tenantId_projectId_idx" ON "expenses"("tenantId", "projectId");
