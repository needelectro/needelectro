-- Permanent System Reset & Data Management Center
-- Non-destructive additive migration: creates isolated backup, audit log, and concurrency lock tables.
-- Does NOT modify or delete any existing business data.

CREATE TABLE IF NOT EXISTS "reset_backups" (
    "id" TEXT NOT NULL,
    "backupCode" TEXT NOT NULL,
    "resetType" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdByEmail" TEXT,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL DEFAULT 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    "fileSizeBytes" INTEGER NOT NULL,
    "checksumSha256" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "recordCountsJson" TEXT NOT NULL,
    "totalsJson" TEXT NOT NULL,
    "verificationJson" TEXT,
    "totalRecords" INTEGER NOT NULL DEFAULT 0,
    "fileData" BYTEA NOT NULL,
    "isProtectedLastBackup" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reset_backups_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "reset_logs" (
    "id" TEXT NOT NULL,
    "resetCode" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "resetType" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "adminEmail" TEXT,
    "adminRole" TEXT,
    "backupId" TEXT,
    "backupReference" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "affectedTablesJson" TEXT NOT NULL,
    "deletedCountsJson" TEXT NOT NULL,
    "preservedCountsJson" TEXT,
    "progressStateJson" TEXT,
    "verificationJson" TEXT,
    "errorDetails" TEXT,
    "ipAddress" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reset_logs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "system_reset_locks" (
    "id" TEXT NOT NULL DEFAULT 'GLOBAL_RESET_LOCK',
    "isLocked" BOOLEAN NOT NULL DEFAULT false,
    "resetId" TEXT,
    "resetType" TEXT,
    "lockedById" TEXT,
    "lockedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "system_reset_locks_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "reset_backups_backupCode_key" ON "reset_backups"("backupCode");
CREATE INDEX IF NOT EXISTS "reset_backups_resetType_createdAt_idx" ON "reset_backups"("resetType", "createdAt");
CREATE INDEX IF NOT EXISTS "reset_backups_status_idx" ON "reset_backups"("status");

CREATE UNIQUE INDEX IF NOT EXISTS "reset_logs_resetCode_key" ON "reset_logs"("resetCode");
CREATE UNIQUE INDEX IF NOT EXISTS "reset_logs_idempotencyKey_key" ON "reset_logs"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "reset_logs_resetType_createdAt_idx" ON "reset_logs"("resetType", "createdAt");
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
