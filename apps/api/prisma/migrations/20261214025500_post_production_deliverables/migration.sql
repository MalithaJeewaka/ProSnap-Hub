-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "DeliverableType" AS ENUM (
    'PHOTO_GALLERY',
    'HIGHLIGHT_VIDEO',
    'FULL_FILM',
    'WEDDING_ALBUM',
    'PRINTS',
    'RAW_BACKUP',
    'OTHER'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "DeliverableStage" AS ENUM (
    'RAW_BACKUP',
    'CULLING',
    'EDITING',
    'CLIENT_PROOFING',
    'ALBUM_PRINTING',
    'DELIVERED'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "deliverables" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "assigneeId" TEXT,
    "title" TEXT NOT NULL,
    "type" "DeliverableType" NOT NULL DEFAULT 'PHOTO_GALLERY',
    "stage" "DeliverableStage" NOT NULL DEFAULT 'RAW_BACKUP',
    "dueDate" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "deliveryUrl" TEXT,
    "notes" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "deliverables_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "deliverables_tenantId_projectId_idx" ON "deliverables"("tenantId", "projectId");
CREATE INDEX IF NOT EXISTS "deliverables_tenantId_stage_idx" ON "deliverables"("tenantId", "stage");
CREATE INDEX IF NOT EXISTS "deliverables_tenantId_assigneeId_idx" ON "deliverables"("tenantId", "assigneeId");
CREATE INDEX IF NOT EXISTS "deliverables_tenantId_dueDate_idx" ON "deliverables"("tenantId", "dueDate");

-- AddForeignKey
ALTER TABLE "deliverables" ADD CONSTRAINT "deliverables_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "deliverables" ADD CONSTRAINT "deliverables_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "deliverables" ADD CONSTRAINT "deliverables_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
