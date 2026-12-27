import crypto from 'crypto';
import type { PrismaClient } from '@prisma/client';
import { comparePassword } from '@/lib/auth';
import {
  RESET_OPERATIONS,
  type ResetOperationType,
  PROTECTED_DATA_CATEGORIES,
  assertNotProtectedModel,
  getRuleWhereClause,
  isValidResetType,
} from './config';
import { verifyStoredBackupIntegrity } from './backup';
import {
  acquireResetLock,
  getActiveResetLock,
  releaseResetLock,
  type SystemResetLockInfo,
} from './lock';

export interface TablePreviewItem {
  tableName: string;
  model: string;
  action: 'DELETE_ALL' | 'DELETE_FILTERED' | 'ZERO_FIELDS';
  estimatedRecords: number;
  description: string;
  filterDescription?: string;
  dependencyNote: string;
}

export interface ResetPreviewResult {
  resetType: ResetOperationType;
  title: string;
  severity: 'HIGH' | 'CRITICAL';
  description: string;
  confirmationPhrase: string;
  affectedTables: TablePreviewItem[];
  totalEstimatedRecordsToDelete: number;
  totalEstimatedRecordsToZero: number;
  estimatedRecordsToPreserve: Record<string, number>;
  totalPreservedRecords: number;
  latestVerifiedBackup: {
    id: string;
    backupCode: string;
    fileName: string;
    totalRecords: number;
    fileSizeBytes: number;
    sha256Checksum: string;
    createdAt: string;
    createdByName: string;
  } | null;
  relatedStorageObjects: string[];
  warnings: string[];
  protectedCategories: typeof PROTECTED_DATA_CATEGORIES;
  activeLock: SystemResetLockInfo | null;
  generatedAt: string;
}

export interface ExecuteResetParams {
  resetType: ResetOperationType;
  backupId: string;
  password: string;
  confirmationPhrase: string;
  idempotencyKey: string;
  admin: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
  ipAddress?: string;
}

export interface ResetExecutionReport {
  resetId: string;
  idempotencyKey: string;
  resetType: ResetOperationType;
  title: string;
  status: 'COMPLETED' | 'FAILED';
  replayedFromIdempotency?: boolean;
  adminId: string;
  adminName: string;
  adminEmail: string;
  backupId: string;
  backupCode: string;
  backupFileName: string;
  affectedTables: string[];
  deletedRecordCounts: Record<string, number>;
  totalDeletedRecords: number;
  updatedRecordCounts: Record<string, number>;
  totalUpdatedRecords: number;
  preservedBefore: Record<string, number>;
  preservedAfter: Record<string, number>;
  verificationResults: {
    passed: boolean;
    remainingTargetRecords: Record<string, number>;
    protectedDataIntact: boolean;
    inventoryZeroed?: boolean;
    checks: string[];
  };
  startedAt: string;
  completedAt: string;
  errorDetails?: string;
}

function makeResetId(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `RST-${y}${m}${d}-${rand}`;
}

async function countProtectedTables(db: PrismaClient): Promise<Record<string, number>> {
  const [
    products,
    productCategories,
    brands,
    parts,
    customers,
    addresses,
    sellers,
    technicians,
    users,
    settings,
    branches,
    services,
  ] = await Promise.all([
    db.product.count(),
    db.productCategory.count(),
    db.brand.count(),
    db.part.count(),
    db.customerProfile.count(),
    db.address.count(),
    db.sellerProfile.count(),
    db.technicianProfile.count(),
    db.user.count(),
    db.systemSetting.count(),
    db.branch.count(),
    db.service.count(),
  ]);

  return {
    Product: products,
    ProductCategory: productCategories,
    Brand: brands,
    Part: parts,
    CustomerProfile: customers,
    Address: addresses,
    SellerProfile: sellers,
    TechnicianProfile: technicians,
    User: users,
    SystemSetting: settings,
    Branch: branches,
    Service: services,
  };
}

/**
 * Generates a read-only detailed preview for the selected reset operation.
 * Never modifies or deletes any records.
 */
export async function getResetPreview(
  db: PrismaClient,
  resetType: ResetOperationType
): Promise<ResetPreviewResult> {
  if (!isValidResetType(resetType)) {
    throw new Error(`Invalid reset type: ${resetType}`);
  }

  const op = RESET_OPERATIONS[resetType];
  const affectedTables: TablePreviewItem[] = [];
  let totalEstimatedRecordsToDelete = 0;
  let totalEstimatedRecordsToZero = 0;

  for (const rule of op.tableRules) {
    const delegate = (db as any)[rule.model];
    if (!delegate || typeof delegate.count !== 'function') {
      throw new Error(`Missing Prisma model delegate for "${rule.model}"`);
    }

    let count = 0;
    if (rule.action === 'DELETE_ALL') {
      count = await delegate.count();
      totalEstimatedRecordsToDelete += count;
    } else if (rule.action === 'DELETE_FILTERED') {
      const where = getRuleWhereClause(resetType, rule.model);
      count = await delegate.count({ where });
      totalEstimatedRecordsToDelete += count;
    } else if (rule.action === 'ZERO_FIELDS') {
      count = await delegate.count();
      totalEstimatedRecordsToZero += count;
    }

    affectedTables.push({
      tableName: rule.tableName,
      model: rule.model,
      action: rule.action,
      estimatedRecords: count,
      description: rule.description,
      filterDescription: rule.filterDescription,
      dependencyNote: rule.dependencyNote,
    });
  }

  const [preservedCounts, latestBackup, activeLock] = await Promise.all([
    countProtectedTables(db),
    db.resetBackup.findFirst({
      where: { resetType, verified: true },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        backupCode: true,
        fileName: true,
        totalRecords: true,
        fileSizeBytes: true,
        sha256Checksum: true,
        createdAt: true,
        createdByName: true,
      },
    }),
    getActiveResetLock(db),
  ]);

  const totalPreservedRecords = Object.values(preservedCounts).reduce((a, b) => a + b, 0);

  return {
    resetType: op.type,
    title: op.title,
    severity: op.severity,
    description: op.description,
    confirmationPhrase: op.confirmationPhrase,
    affectedTables,
    totalEstimatedRecordsToDelete,
    totalEstimatedRecordsToZero,
    estimatedRecordsToPreserve: preservedCounts,
    totalPreservedRecords,
    latestVerifiedBackup: latestBackup
      ? {
          ...latestBackup,
          createdAt: latestBackup.createdAt.toISOString(),
        }
      : null,
    relatedStorageObjects: op.relatedStorageObjects,
    warnings: op.warnings,
    protectedCategories: PROTECTED_DATA_CATEGORIES,
    activeLock,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Executes a verified, password-reauthenticated, idempotent, FK-safe system reset
 * inside a PostgreSQL transaction with post-reset verification and permanent audit logging.
 */
export async function executeSystemReset(
  db: PrismaClient,
  params: ExecuteResetParams
): Promise<ResetExecutionReport> {
  const { resetType, backupId, password, confirmationPhrase, idempotencyKey, admin, ipAddress } = params;

  if (!isValidResetType(resetType)) {
    throw new Error(`INVALID_RESET_TYPE: Unknown reset type "${resetType}".`);
  }

  const op = RESET_OPERATIONS[resetType];

  // Gate 1: Explicit typed confirmation phrase
  if (!confirmationPhrase || confirmationPhrase.trim() !== op.confirmationPhrase) {
    throw new Error(
      `CONFIRMATION_MISMATCH: You must type "${op.confirmationPhrase}" exactly to confirm this reset.`
    );
  }

  // Gate 2: Idempotency key validation & duplicate execution prevention
  if (!idempotencyKey || idempotencyKey.trim().length < 8) {
    throw new Error('INVALID_IDEMPOTENCY_KEY: A unique idempotencyKey (>= 8 chars) is required.');
  }

  const existingLog = await db.resetLog.findUnique({
    where: { idempotencyKey },
  });

  if (existingLog) {
    if (existingLog.status === 'COMPLETED' && existingLog.executionReport) {
      const report = JSON.parse(existingLog.executionReport) as ResetExecutionReport;
      return { ...report, replayedFromIdempotency: true };
    }
    if (existingLog.status === 'IN_PROGRESS') {
      throw new Error(
        `DUPLICATE_EXECUTION: Reset "${existingLog.resetId}" is already in progress for this idempotency key.`
      );
    }
  }

  // Gate 3: Password reauthentication against live admin record
  if (!password || typeof password !== 'string') {
    throw new Error('PASSWORD_REQUIRED: Administrator password reauthentication is required.');
  }

  const adminUser = await db.user.findUnique({
    where: { id: admin.id },
    select: { id: true, passwordHash: true, status: true, role: true },
  });

  if (!adminUser || adminUser.status !== 'ACTIVE') {
    throw new Error('ADMIN_ACCOUNT_INVALID: Active administrator account not found.');
  }

  const passwordValid = await comparePassword(password, adminUser.passwordHash);
  if (!passwordValid) {
    throw new Error('INVALID_PASSWORD: Administrator password verification failed.');
  }

  // Gate 4: Mandatory verified backup integrity check (NEVER delete without verified backup)
  const backupCheck = await verifyStoredBackupIntegrity(db, backupId, resetType);
  if (!backupCheck.valid || !backupCheck.backup) {
    throw new Error(`BACKUP_VERIFICATION_REQUIRED: ${backupCheck.error}`);
  }
  const verifiedBackup = backupCheck.backup;

  // Gate 5: Acquire exclusive concurrency lock
  const resetId = existingLog?.resetId || makeResetId();
  await acquireResetLock(db, {
    resetId,
    resetType,
    adminId: admin.id,
    adminName: admin.name,
  });

  const startedAt = new Date();
  const preservedBefore = await countProtectedTables(db);
  const completedSteps: string[] = existingLog?.completedSteps
    ? JSON.parse(existingLog.completedSteps)
    : [];

  // Create or resume ResetLog record
  if (!existingLog) {
    await db.resetLog.create({
      data: {
        resetId,
        idempotencyKey,
        resetType,
        adminId: admin.id,
        adminName: admin.name,
        adminEmail: admin.email,
        status: 'IN_PROGRESS',
        affectedTables: JSON.stringify(op.tableRules.map((r) => r.tableName)),
        deletedRecordCounts: JSON.stringify({}),
        updatedRecordCounts: JSON.stringify({}),
        preservedRecordCounts: JSON.stringify(preservedBefore),
        backupId: verifiedBackup.id,
        backupReference: `${verifiedBackup.backupCode} (${verifiedBackup.fileName})`,
        progressStep: 'INITIALIZED',
        completedSteps: JSON.stringify(completedSteps),
        ipAddress: ipAddress || null,
        startedAt,
      },
    });
  } else {
    await db.resetLog.update({
      where: { id: existingLog.id },
      data: {
        status: 'IN_PROGRESS',
        progressStep: 'RESUMING',
        errorDetails: null,
      },
    });
  }

  const deletedRecordCounts: Record<string, number> = {};
  const updatedRecordCounts: Record<string, number> = {};

  try {
    // Gate 6: Execute FK-ordered deletions and zeroing updates inside a PostgreSQL transaction
    await db.$transaction(
      async (tx: any) => {
        for (const rule of op.tableRules) {
          const stepKey = `${rule.action}:${rule.model}`;
          if (completedSteps.includes(stepKey)) {
            continue;
          }

          const delegate = tx[rule.model];
          if (!delegate) {
            throw new Error(`Transaction delegate missing for model "${rule.model}"`);
          }

          if (rule.action === 'DELETE_ALL' || rule.action === 'DELETE_FILTERED') {
            // HARD-CODED BACKEND SAFEGUARD: Never permit deletion on protected tables
            assertNotProtectedModel(rule.model);

            // Extra FK safety: unlink ServiceWarranty.invoiceId before deleting ServiceInvoice during Accounting Reset
            if (resetType === 'ACCOUNTING_RESET' && rule.model === 'serviceInvoice') {
              await tx.serviceWarranty.updateMany({
                where: { invoiceId: { not: null } },
                data: { invoiceId: null },
              });
            }

            const where =
              rule.action === 'DELETE_FILTERED'
                ? getRuleWhereClause(resetType, rule.model)
                : undefined;

            const result = await delegate.deleteMany(where ? { where } : {});
            deletedRecordCounts[rule.tableName] =
              (deletedRecordCounts[rule.tableName] || 0) + (result?.count ?? 0);
          } else if (rule.action === 'ZERO_FIELDS' && rule.zeroFields) {
            // UPDATE only — NEVER deletes records
            const result = await delegate.updateMany({
              data: rule.zeroFields,
            });
            updatedRecordCounts[rule.tableName] =
              (updatedRecordCounts[rule.tableName] || 0) + (result?.count ?? 0);
          }

          completedSteps.push(stepKey);
        }
      },
      { maxWait: 15000, timeout: 60000 }
    );

    // Gate 7: Post-Reset Verification
    const remainingTargetRecords: Record<string, number> = {};
    const checks: string[] = [];
    let allTargetsCleared = true;

    for (const rule of op.tableRules) {
      const delegate = (db as any)[rule.model];
      if (rule.action === 'DELETE_ALL') {
        const remaining = await delegate.count();
        remainingTargetRecords[rule.tableName] = remaining;
        if (remaining !== 0) {
          allTargetsCleared = false;
          checks.push(`FAILED: ${rule.tableName} still has ${remaining} records.`);
        } else {
          checks.push(`OK: ${rule.tableName} cleared (0 remaining).`);
        }
      } else if (rule.action === 'DELETE_FILTERED') {
        const where = getRuleWhereClause(resetType, rule.model);
        const remaining = await delegate.count({ where });
        remainingTargetRecords[rule.tableName] = remaining;
        if (remaining !== 0) {
          allTargetsCleared = false;
          checks.push(`FAILED: ${rule.tableName} still has ${remaining} matching records.`);
        } else {
          checks.push(`OK: ${rule.tableName} matching records cleared (0 remaining).`);
        }
      }
    }

    // Verify inventory stock zeroed without deleting products
    let inventoryZeroed: boolean | undefined = undefined;
    if (resetType === 'INVENTORY_RESET' || resetType === 'COMPLETE_BUSINESS_RESET') {
      const [nonZeroProducts, nonZeroParts] = await Promise.all([
        db.product.count({ where: { stock: { not: 0 } } }),
        db.part.count({ where: { stock: { not: 0 } } }),
      ]);
      inventoryZeroed = nonZeroProducts === 0 && nonZeroParts === 0;
      checks.push(
        inventoryZeroed
          ? 'OK: All Product and Part stock quantities verified at 0.'
          : `FAILED: Found ${nonZeroProducts} products and ${nonZeroParts} parts with non-zero stock.`
      );
    }

    // Verify all protected tables preserved 100%
    const preservedAfter = await countProtectedTables(db);
    let protectedDataIntact = true;
    for (const [table, beforeCount] of Object.entries(preservedBefore)) {
      const afterCount = preservedAfter[table] ?? 0;
      // Note: SystemSetting count may increase by 1 if lock key was newly created
      if (table === 'SystemSetting') {
        if (afterCount < beforeCount) {
          protectedDataIntact = false;
          checks.push(`FAILED: Protected table SystemSetting decreased (${beforeCount} -> ${afterCount}).`);
        }
        continue;
      }
      if (afterCount !== beforeCount) {
        protectedDataIntact = false;
        checks.push(`FAILED: Protected table ${table} count changed (${beforeCount} -> ${afterCount}).`);
      }
    }
    if (protectedDataIntact) {
      checks.push('OK: All protected tables (Products, Categories, Brands, Customers, Suppliers, Admins, Settings) 100% preserved.');
    }

    const verificationPassed =
      allTargetsCleared && protectedDataIntact && (inventoryZeroed === undefined || inventoryZeroed);

    const completedAt = new Date();
    const totalDeletedRecords = Object.values(deletedRecordCounts).reduce((a, b) => a + b, 0);
    const totalUpdatedRecords = Object.values(updatedRecordCounts).reduce((a, b) => a + b, 0);

    const executionReport: ResetExecutionReport = {
      resetId,
      idempotencyKey,
      resetType,
      title: op.title,
      status: verificationPassed ? 'COMPLETED' : 'FAILED',
      adminId: admin.id,
      adminName: admin.name,
      adminEmail: admin.email,
      backupId: verifiedBackup.id,
      backupCode: verifiedBackup.backupCode,
      backupFileName: verifiedBackup.fileName,
      affectedTables: op.tableRules.map((r) => r.tableName),
      deletedRecordCounts,
      totalDeletedRecords,
      updatedRecordCounts,
      totalUpdatedRecords,
      preservedBefore,
      preservedAfter,
      verificationResults: {
        passed: verificationPassed,
        remainingTargetRecords,
        protectedDataIntact,
        inventoryZeroed,
        checks,
      },
      startedAt: startedAt.toISOString(),
      completedAt: completedAt.toISOString(),
    };

    await db.resetLog.update({
      where: { resetId },
      data: {
        status: verificationPassed ? 'COMPLETED' : 'FAILED',
        deletedRecordCounts: JSON.stringify(deletedRecordCounts),
        updatedRecordCounts: JSON.stringify(updatedRecordCounts),
        preservedRecordCounts: JSON.stringify(preservedAfter),
        verificationResults: JSON.stringify(executionReport.verificationResults),
        executionReport: JSON.stringify(executionReport),
        progressStep: verificationPassed ? 'VERIFIED_AND_COMPLETED' : 'VERIFICATION_FAILED',
        completedSteps: JSON.stringify(completedSteps),
        completedAt,
      },
    });

    await db.auditLog.create({
      data: {
        userId: admin.id,
        userRole: admin.role,
        action: `SYSTEM_RESET_${resetType}`,
        entity: 'SystemReset',
        entityId: resetId,
        newData: JSON.stringify({
          resetId,
          resetType,
          backupCode: verifiedBackup.backupCode,
          totalDeletedRecords,
          totalUpdatedRecords,
          verificationPassed,
        }),
        ipAddress: ipAddress || null,
      },
    });

    return executionReport;
  } catch (err: any) {
    const errorMessage = err?.message || String(err);
    await db.resetLog.update({
      where: { resetId },
      data: {
        status: 'FAILED',
        deletedRecordCounts: JSON.stringify(deletedRecordCounts),
        updatedRecordCounts: JSON.stringify(updatedRecordCounts),
        completedSteps: JSON.stringify(completedSteps),
        progressStep: 'FAILED',
        errorDetails: errorMessage,
        completedAt: new Date(),
      },
    });
    throw err;
  } finally {
    await releaseResetLock(db, resetId);
  }
}
