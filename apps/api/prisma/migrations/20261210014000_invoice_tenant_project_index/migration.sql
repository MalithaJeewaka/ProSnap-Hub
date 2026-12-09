-- CreateIndex
CREATE INDEX IF NOT EXISTS "invoices_tenantId_projectId_idx" ON "invoices"("tenantId", "projectId");
