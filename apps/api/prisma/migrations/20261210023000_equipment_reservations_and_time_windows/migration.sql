-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "AssignmentType" AS ENUM ('RESERVED', 'CHECKED_OUT');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- AlterTable
ALTER TABLE "equipment_assignments"
  ADD COLUMN IF NOT EXISTS "type" "AssignmentType" NOT NULL DEFAULT 'CHECKED_OUT',
  ADD COLUMN IF NOT EXISTS "startAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "endAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "equipment_assignments_equipmentId_startAt_endAt_idx"
  ON "equipment_assignments"("equipmentId", "startAt", "endAt");
