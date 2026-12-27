-- Non-destructive additive migration for Permanent System Reset & Data Management Center
-- Creates reset_backups and reset_logs tables without modifying or deleting any existing business data.

CREATE TABLE IF NOT EXISTS "reset_backups" (
    "id" TEXT NOT NULL,
    "backupCode" TEXT NOT NULL,
    "resetType" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL DEFAULT 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    "fileSizeBytes" INTEGER NOT NULL,
    "sha256Checksum" TEXT NOT NULL,
    "fileDataBase64" TEXT NOT NULL,
    "affectedTables" TEXT NOT NULL,
    "recordCounts" TEXT NOT NULL,
    "financialTotals" TEXT NOT NULL,
    "totalRecords" INTEGER NOT NULL DEFAULT 0,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "verificationNotes" TEXT,
    "createdById" TEXT NOT NULL,
    "createdByName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reset_backups_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "reset_logs" (
    "id" TEXT NOT NULL,
    "resetId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "resetType" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "adminName" TEXT NOT NULL,
    "adminEmail" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "affectedTables" TEXT NOT NULL,
    "deletedRecordCounts" TEXT NOT NULL,
    "updatedRecordCounts" TEXT,
    "preservedRecordCounts" TEXT,
    "backupId" TEXT,
    "backupReference" TEXT,
    "verificationResults" TEXT,
    "executionReport" TEXT,
    "progressStep" TEXT,
    "completedSteps" TEXT,
    "errorDetails" TEXT,
    "ipAddress" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "reset_logs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "reset_backups_backupCode_key" ON "reset_backups"("backupCode");
CREATE INDEX IF NOT EXISTS "reset_backups_resetType_createdAt_idx" ON "reset_backups"("resetType", "createdAt");
CREATE INDEX IF NOT EXISTS "reset_backups_createdAt_idx" ON "reset_backups"("createdAt");

CREATE UNIQUE INDEX IF NOT EXISTS "reset_logs_resetId_key" ON "reset_logs"("resetId");
CREATE UNIQUE INDEX IF NOT EXISTS "reset_logs_idempotencyKey_key" ON "reset_logs"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "reset_logs_resetType_startedAt_idx" ON "reset_logs"("resetType", "startedAt");
CREATE INDEX IF NOT EXISTS "reset_logs_adminId_idx" ON "reset_logs"("adminId");
CREATE INDEX IF NOT EXISTS "reset_logs_status_idx" ON "reset_logs"("status");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'reset_logs_backupId_fkey'
  ) THEN
    ALTER TABLE "reset_logs"
      ADD CONSTRAINT "reset_logs_backupId_fkey"
      FOREIGN KEY ("backupId") REFERENCES "reset_backups"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
