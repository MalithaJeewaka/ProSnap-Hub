-- Phase 3: Schema Parity, Partial Unique Soft-Delete Indexes, Sequential Invoices & Performance Indexes

-- 1. Ensure missing Role enum value exists idempotently
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'FREELANCER';

-- 2. Add per-studio atomic invoice sequence counter on tenants
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "invoiceSeq" INTEGER NOT NULL DEFAULT 0;

-- 3. Add soft-delete and optimistic version columns to financial tables
ALTER TABLE "invoices"
  ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1,
  ALTER COLUMN "subtotal" TYPE DECIMAL(12,2),
  ALTER COLUMN "taxAmount" TYPE DECIMAL(12,2),
  ALTER COLUMN "discount" TYPE DECIMAL(12,2),
  ALTER COLUMN "total" TYPE DECIMAL(12,2),
  ALTER COLUMN "balanceDue" TYPE DECIMAL(12,2);

ALTER TABLE "invoice_items"
  ALTER COLUMN "unitPrice" TYPE DECIMAL(12,2),
  ALTER COLUMN "total" TYPE DECIMAL(12,2);

ALTER TABLE "payments"
  ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3),
  ALTER COLUMN "amount" TYPE DECIMAL(12,2);

ALTER TABLE "expenses"
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1,
  ALTER COLUMN "amount" TYPE DECIMAL(12,2);

-- 4. Replace full-table unique indexes on soft-deleted models with Partial Unique Indexes (WHERE "deletedAt" IS NULL)
--    so deleted user emails, equipment serial numbers, and voided/deleted invoice numbers can be reused cleanly.
DROP INDEX IF EXISTS "users_tenantId_email_key";
CREATE UNIQUE INDEX IF NOT EXISTS "users_tenantId_email_active_key"
  ON "users"("tenantId", LOWER("email"))
  WHERE "deletedAt" IS NULL;
CREATE INDEX IF NOT EXISTS "users_tenantId_email_idx" ON "users"("tenantId", "email");
CREATE INDEX IF NOT EXISTS "users_tenantId_idx" ON "users"("tenantId");

DROP INDEX IF EXISTS "equipment_tenantId_serialNumber_key";
CREATE UNIQUE INDEX IF NOT EXISTS "equipment_tenantId_serialNumber_active_key"
  ON "equipment"("tenantId", "serialNumber")
  WHERE "deletedAt" IS NULL AND "serialNumber" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "equipment_tenantId_serialNumber_idx" ON "equipment"("tenantId", "serialNumber");
CREATE INDEX IF NOT EXISTS "equipment_tenantId_status_idx" ON "equipment"("tenantId", "status");

CREATE UNIQUE INDEX IF NOT EXISTS "invoices_tenantId_number_active_key"
  ON "invoices"("tenantId", "number")
  WHERE "deletedAt" IS NULL;

-- 5. Add missing composite and foreign-key performance indexes across core & finance tables
CREATE INDEX IF NOT EXISTS "clients_tenantId_status_idx" ON "clients"("tenantId", "status");
CREATE INDEX IF NOT EXISTS "projects_tenantId_status_idx" ON "projects"("tenantId", "status");
CREATE INDEX IF NOT EXISTS "projects_clientId_idx" ON "projects"("clientId");
CREATE INDEX IF NOT EXISTS "shoots_startsAt_endsAt_idx" ON "shoots"("startsAt", "endsAt");
CREATE INDEX IF NOT EXISTS "assignments_shootId_idx" ON "assignments"("shootId");
CREATE INDEX IF NOT EXISTS "checklists_shootId_idx" ON "checklists"("shootId");
CREATE INDEX IF NOT EXISTS "sessions_expiresAt_idx" ON "sessions"("expiresAt");
CREATE INDEX IF NOT EXISTS "audit_logs_tenantId_createdAt_idx" ON "audit_logs"("tenantId", "createdAt");
DROP INDEX IF EXISTS "notifications_isRead_idx";
CREATE INDEX IF NOT EXISTS "notifications_userId_isRead_createdAt_idx" ON "notifications"("userId", "isRead", "createdAt");
CREATE INDEX IF NOT EXISTS "tasks_shootId_idx" ON "tasks"("shootId");
CREATE INDEX IF NOT EXISTS "tasks_tenantId_status_idx" ON "tasks"("tenantId", "status");
CREATE INDEX IF NOT EXISTS "kit_items_equipmentId_idx" ON "kit_items"("equipmentId");
CREATE INDEX IF NOT EXISTS "equipment_assignments_equipmentId_checkedInAt_idx" ON "equipment_assignments"("equipmentId", "checkedInAt");

CREATE INDEX IF NOT EXISTS "invoices_tenantId_idx" ON "invoices"("tenantId");
CREATE INDEX IF NOT EXISTS "invoices_tenantId_number_idx" ON "invoices"("tenantId", "number");
CREATE INDEX IF NOT EXISTS "invoices_tenantId_status_dueDate_idx" ON "invoices"("tenantId", "status", "dueDate");
CREATE INDEX IF NOT EXISTS "invoices_clientId_idx" ON "invoices"("clientId");
CREATE INDEX IF NOT EXISTS "invoices_projectId_idx" ON "invoices"("projectId");
CREATE INDEX IF NOT EXISTS "invoice_items_invoiceId_idx" ON "invoice_items"("invoiceId");
CREATE INDEX IF NOT EXISTS "payments_tenantId_idx" ON "payments"("tenantId");
CREATE INDEX IF NOT EXISTS "payments_invoiceId_idx" ON "payments"("invoiceId");
CREATE INDEX IF NOT EXISTS "payments_tenantId_date_idx" ON "payments"("tenantId", "date");
CREATE INDEX IF NOT EXISTS "expenses_tenantId_idx" ON "expenses"("tenantId");
CREATE INDEX IF NOT EXISTS "expenses_projectId_idx" ON "expenses"("projectId");
CREATE INDEX IF NOT EXISTS "expenses_tenantId_date_idx" ON "expenses"("tenantId", "date");
