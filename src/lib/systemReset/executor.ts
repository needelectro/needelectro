import crypto from 'crypto';
import { prisma as defaultPrisma } from '@/lib/prisma';
import { comparePassword } from '@/lib/auth';
import {
  assertTableNotProtected,
  PROTECTED_DATA_MANIFEST,
  RESET_OPERATIONS,
} from './dependencyMap';
import { verifyStoredBackupForExecution } from './backup';
import { acquireResetLock, releaseResetLock } from './lock';
import { countStepRecords, getStepWhereClause } from './queryHelpers';
import {
  PostResetVerificationResult,
  ResetExecutionReport,
  ResetOperationType,
  ResetProgressState,
  ResetStepDefinition,
} from './types';

const DEFAULT_BATCH_SIZE = 500;

function generateResetCode(resetType: ResetOperationType): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  const shortCode = resetType.split('_')[0].slice(0, 4).toUpperCase();
  return `RST-${shortCode}-${datePart}-${rand}`;
}

function safeParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function formatResetReport(row: any): ResetExecutionReport {
  return {
    id: row.id,
    resetCode: row.resetCode,
    idempotencyKey: row.idempotencyKey,
    resetType: row.resetType as ResetOperationType,
    adminId: row.adminId,
    adminEmail: row.adminEmail || null,
    adminRole: row.adminRole || null,
    backupId: row.backupId || null,
    backupReference: row.backupReference || null,
    status: row.status,
    affectedTables: safeParse(row.affectedTablesJson, []),
    deletedCounts: safeParse(row.deletedCountsJson, {}),
    preservedCounts: safeParse(row.preservedCountsJson, {}),
    progressState: safeParse(row.progressStateJson, null),
    verification: safeParse(row.verificationJson, null),
    errorDetails: row.errorDetails || null,
    startedAt: row.startedAt instanceof Date ? row.startedAt.toISOString() : String(row.startedAt),
    completedAt: row.completedAt
      ? row.completedAt instanceof Date
        ? row.completedAt.toISOString()
        : String(row.completedAt)
      : null,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  };
}

async function snapshotProtectedCounts(db: any): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const item of PROTECTED_DATA_MANIFEST) {
    const delegate = db[item.prismaModel];
    counts[item.table] = delegate ? await delegate.count() : 0;
  }
  return counts;
}

/**
 * Executes a single reset step safely in bounded batches without TRUNCATE or FK bypass.
 */
async function executeStepInBatches(
  tx: any,
  step: ResetStepDefinition,
  batchSize: number
): Promise<{ deleted: number; updated: number }> {
  if (step.action === 'ZERO_STOCK') {
    const [prodRes, partRes] = await Promise.all([
      tx.product.updateMany({
        where: { stock: { not: 0 } },
        data: { stock: 0 },
      }),
      tx.part.updateMany({
        where: { stock: { not: 0 } },
        data: { stock: 0 },
      }),
    ]);
    return { deleted: 0, updated: prodRes.count + partRes.count };
  }

  if (step.action === 'ZERO_BALANCES') {
    const [techRes, sellerRes] = await Promise.all([
      tx.technicianProfile.updateMany({
        data: {
          walletBalance: 0,
          totalWithdrawn: 0,
          totalCompletedJobs: 0,
        },
      }),
      tx.sellerProfile.updateMany({
        data: {
          walletBalance: 0,
          totalEarned: 0,
        },
      }),
    ]);
    return { deleted: 0, updated: techRes.count + sellerRes.count };
  }

  if (step.action === 'UNLINK_FK') {
    if (step.stepKey === 'acct_unlink_service_warranty_invoice') {
      const res = await tx.serviceWarranty.updateMany({
        where: { invoiceId: { not: null } },
        data: { invoiceId: null },
      });
      return { deleted: 0, updated: res.count };
    }
    if (step.stepKey === 'sales_unlink_reviews' || step.stepKey === 'full_unlink_reviews') {
      const res = await tx.review.updateMany({
        where: { bookingId: { not: null } },
        data: { bookingId: null },
      });
      return { deleted: 0, updated: res.count };
    }
    return { deleted: 0, updated: 0 };
  }

  // DELETE_ROWS: Enforce hard-coded backend safeguard BEFORE touching the table!
  assertTableNotProtected(step.table);

  const delegate = tx[step.prismaModel];
  if (!delegate) {
    throw new Error(`Unknown Prisma delegate "${step.prismaModel}" for step "${step.stepKey}"`);
  }

  const where = getStepWhereClause(step);
  let totalDeleted = 0;

  // Bounded chunked deletion for large datasets (never uses TRUNCATE)
  while (true) {
    const batch = await delegate.findMany({
      ...(where ? { where } : {}),
      select: { id: true },
      take: batchSize,
    });
    if (!batch || batch.length === 0) break;

    const ids = batch.map((r: any) => r.id);
    const res = await delegate.deleteMany({
      where: { id: { in: ids } },
    });
    totalDeleted += res.count;
    if (batch.length < batchSize) break;
  }

  return { deleted: totalDeleted, updated: 0 };
}

export interface ExecuteResetParams {
  resetType: ResetOperationType;
  backupId: string;
  password: string;
  confirmationText: string;
  idempotencyKey: string;
  adminId: string;
  adminEmail?: string | null;
  adminRole?: string | null;
  ipAddress?: string | null;
  batchSize?: number;
}

export interface ExecuteResetResult {
  ok: boolean;
  statusCode: number;
  error?: string;
  idempotentReplay?: boolean;
  report?: ResetExecutionReport;
}

/**
 * Full 10-step server-side execution engine for NEED ELECTRO System Reset.
 * - Reauthenticates administrator password against User.passwordHash
 * - Verifies explicit typed confirmation phrase
 * - Enforces mandatory verified Excel backup (refuses deletion if missing/unverified)
 * - Enforces idempotency key & duplicate execution prevention
 * - Acquires exclusive concurrency lock
 * - Runs FK-safe, resumable, transactional deletions
 * - Verifies post-deletion state & protected catalogue integrity
 * - Writes permanent immutable report to `reset_logs` + `AuditLog`
 */
export async function executeSystemReset(
  params: ExecuteResetParams,
  db: any = defaultPrisma
): Promise<ExecuteResetResult> {
  const def = RESET_OPERATIONS[params.resetType];
  if (!def) {
    return { ok: false, statusCode: 400, error: `Invalid reset operation type: ${params.resetType}` };
  }

  if (!params.idempotencyKey || params.idempotencyKey.trim().length < 8) {
    return {
      ok: false,
      statusCode: 400,
      error: 'A valid idempotencyKey (min 8 chars) is required to prevent duplicate reset execution.',
    };
  }

  // 1. Check idempotency / duplicate execution BEFORE touching anything
  const existingByKey = await db.resetLog.findUnique({
    where: { idempotencyKey: params.idempotencyKey },
  });

  if (existingByKey) {
    if (existingByKey.status === 'COMPLETED') {
      return {
        ok: true,
        statusCode: 200,
        idempotentReplay: true,
        report: formatResetReport(existingByKey),
      };
    }
    if (existingByKey.status === 'IN_PROGRESS') {
      return {
        ok: false,
        statusCode: 409,
        error: `Reset "${existingByKey.resetCode}" with this idempotency key is already in progress.`,
        report: formatResetReport(existingByKey),
      };
    }
    // If FAILED or PARTIAL, allow safe resumable retry using the saved progressState
  }

  // 2. Verify administrator password reauthentication on server
  if (!params.password) {
    return {
      ok: false,
      statusCode: 401,
      error: 'Administrator password reauthentication is required.',
    };
  }

  const adminUser = await db.user.findUnique({
    where: { id: params.adminId },
    select: { id: true, email: true, role: true, status: true, passwordHash: true },
  });

  if (!adminUser || adminUser.status !== 'ACTIVE') {
    return {
      ok: false,
      statusCode: 403,
      error: 'Administrator account not found or inactive.',
    };
  }

  if (adminUser.role !== 'SUPER_ADMIN' && adminUser.role !== 'ADMIN') {
    return {
      ok: false,
      statusCode: 403,
      error: 'Only SUPER_ADMIN or ADMIN accounts are authorized to execute permanent system resets.',
    };
  }

  const passwordValid = await comparePassword(params.password, adminUser.passwordHash);
  if (!passwordValid) {
    return {
      ok: false,
      statusCode: 401,
      error: 'Password reauthentication failed. Please enter your current administrator password.',
    };
  }

  // 3. Verify explicit typed confirmation phrase
  if ((params.confirmationText || '').trim() !== def.confirmationPhrase) {
    return {
      ok: false,
      statusCode: 400,
      error: `Confirmation phrase mismatch. You must type exactly: ${def.confirmationPhrase}`,
    };
  }

  // 4. Verify mandatory Excel backup exists and passes integrity check
  const backupCheck = await verifyStoredBackupForExecution(params.backupId, params.resetType, db);
  if (!backupCheck.valid || !backupCheck.backup) {
    return {
      ok: false,
      statusCode: 412,
      error: backupCheck.reason || 'Verified Excel backup required before deletion.',
    };
  }

  // 5. Snapshot protected table counts BEFORE execution for post-reset integrity proof
  const protectedBefore = await snapshotProtectedCounts(db);

  // 6. Create or resume ResetLog record
  const resetCode = existingByKey?.resetCode || generateResetCode(params.resetType);
  const previousProgress: ResetProgressState = existingByKey
    ? safeParse<ResetProgressState>(existingByKey.progressStateJson, {
        completedSteps: [],
        currentStep: null,
        batchSize: params.batchSize || DEFAULT_BATCH_SIZE,
        deletedSoFar: {},
        updatedSoFar: {},
        resumedCount: 0,
        lastCheckpointAt: new Date().toISOString(),
      })
    : {
        completedSteps: [],
        currentStep: null,
        batchSize: params.batchSize || DEFAULT_BATCH_SIZE,
        deletedSoFar: {},
        updatedSoFar: {},
        resumedCount: 0,
        lastCheckpointAt: new Date().toISOString(),
      };

  if (existingByKey) {
    previousProgress.resumedCount += 1;
  }

  const resetLog = existingByKey
    ? await db.resetLog.update({
        where: { id: existingByKey.id },
        data: {
          status: 'IN_PROGRESS',
          errorDetails: null,
          progressStateJson: JSON.stringify(previousProgress),
        },
      })
    : await db.resetLog.create({
        data: {
          resetCode,
          idempotencyKey: params.idempotencyKey,
          resetType: params.resetType,
          adminId: adminUser.id,
          adminEmail: adminUser.email,
          adminRole: adminUser.role,
          backupId: backupCheck.backup.id,
          backupReference: `${backupCheck.backup.backupCode} (${backupCheck.backup.fileName})`,
          status: 'IN_PROGRESS',
          affectedTablesJson: JSON.stringify(def.affectedTables),
          deletedCountsJson: JSON.stringify({}),
          preservedCountsJson: JSON.stringify(protectedBefore),
          progressStateJson: JSON.stringify(previousProgress),
          ipAddress: params.ipAddress || null,
        },
      });

  // 7. Acquire exclusive system reset lock to prevent concurrent financial transactions
  const lockAttempt = await acquireResetLock(
    {
      resetId: resetLog.id,
      resetType: params.resetType,
      adminId: adminUser.id,
    },
    db
  );

  if (!lockAttempt.acquired) {
    await db.resetLog.update({
      where: { id: resetLog.id },
      data: {
        status: 'FAILED',
        errorDetails: `Concurrent reset lock held by ${lockAttempt.existingLock?.resetType || 'another job'}.`,
      },
    });
    return {
      ok: false,
      statusCode: 409,
      error: 'Another system reset is currently executing. Concurrent resets are strictly forbidden.',
    };
  }

  const batchSize = params.batchSize || DEFAULT_BATCH_SIZE;
  const deletedCounts: Record<string, number> = { ...previousProgress.deletedSoFar };
  const updatedCounts: Record<string, number> = { ...previousProgress.updatedSoFar };
  const completedSteps = new Set<string>(previousProgress.completedSteps);

  try {
    // 8. Execute all steps in topological FK order inside a PostgreSQL transaction
    await db.$transaction(
      async (tx: any) => {
        for (const step of def.steps) {
          if (completedSteps.has(step.stepKey)) {
            continue; // Already completed in a prior resumable attempt
          }

          const { deleted, updated } = await executeStepInBatches(tx, step, batchSize);
          const label = step.filterDescription ? `${step.table} (${step.stepKey})` : step.table;

          if (step.action === 'DELETE_ROWS') {
            deletedCounts[label] = (deletedCounts[label] || 0) + deleted;
          } else {
            updatedCounts[label] = (updatedCounts[label] || 0) + updated;
          }

          completedSteps.add(step.stepKey);
        }
      },
      {
        maxWait: 15000,
        timeout: 120000,
      }
    );

    // 9. Post-Reset Verification: confirm 0 remaining rows in targeted tables & 100% protected integrity
    const verification = await verifyPostResetState(params.resetType, protectedBefore, db);

    const finalProgress: ResetProgressState = {
      completedSteps: Array.from(completedSteps),
      currentStep: null,
      batchSize,
      deletedSoFar: deletedCounts,
      updatedSoFar: updatedCounts,
      resumedCount: previousProgress.resumedCount,
      lastCheckpointAt: new Date().toISOString(),
    };

    const finalStatus = verification.passed ? 'COMPLETED' : 'PARTIAL';

    const finalized = await db.resetLog.update({
      where: { id: resetLog.id },
      data: {
        status: finalStatus,
        deletedCountsJson: JSON.stringify({
          ...deletedCounts,
          ...(Object.keys(updatedCounts).length > 0 ? { _zeroedOrUnlinked: updatedCounts } : {}),
        }),
        preservedCountsJson: JSON.stringify(
          Object.fromEntries(
            Object.entries(verification.protectedDataIntegrity).map(([k, v]) => [k, v.afterCount])
          )
        ),
        progressStateJson: JSON.stringify(finalProgress),
        verificationJson: JSON.stringify(verification),
        errorDetails: verification.passed ? null : verification.failures.join('; '),
        completedAt: new Date(),
      },
    });

    // Record permanent audit trail in AuditLog too
    try {
      await db.auditLog.create({
        data: {
          userId: adminUser.id,
          userRole: adminUser.role,
          action: `SYSTEM_RESET_${params.resetType}`,
          entity: 'SystemReset',
          entityId: finalized.id,
          newData: JSON.stringify({
            resetCode: finalized.resetCode,
            backupCode: backupCheck.backup.backupCode,
            deletedCounts,
            updatedCounts,
            verificationPassed: verification.passed,
          }),
          ipAddress: params.ipAddress || null,
        },
      });
    } catch (auditErr) {
      console.error('AuditLog write warning after system reset:', auditErr);
    }

    return {
      ok: verification.passed,
      statusCode: verification.passed ? 200 : 207,
      report: formatResetReport(finalized),
    };
  } catch (err: any) {
    const failedProgress: ResetProgressState = {
      completedSteps: Array.from(completedSteps),
      currentStep: null,
      batchSize,
      deletedSoFar: deletedCounts,
      updatedSoFar: updatedCounts,
      resumedCount: previousProgress.resumedCount,
      lastCheckpointAt: new Date().toISOString(),
    };

    const failedLog = await db.resetLog.update({
      where: { id: resetLog.id },
      data: {
        status: 'FAILED',
        deletedCountsJson: JSON.stringify(deletedCounts),
        progressStateJson: JSON.stringify(failedProgress),
        errorDetails: err?.message || 'Unexpected error during transactional reset execution.',
      },
    });

    return {
      ok: false,
      statusCode: 500,
      error: err?.message || 'Reset execution failed and was rolled back safely.',
      report: formatResetReport(failedLog),
    };
  } finally {
    await releaseResetLock(resetLog.id, db);
  }
}

async function verifyPostResetState(
  resetType: ResetOperationType,
  protectedBefore: Record<string, number>,
  db: any
): Promise<PostResetVerificationResult> {
  const def = RESET_OPERATIONS[resetType];
  const remainingAffectedCounts: Record<string, number> = {};
  const failures: string[] = [];

  for (const step of def.steps) {
    if (step.action === 'DELETE_ROWS') {
      const remaining = await countStepRecords(db, step);
      const label = step.filterDescription ? `${step.table} (${step.stepKey})` : step.table;
      remainingAffectedCounts[label] = remaining;
      if (remaining > 0) {
        failures.push(`Expected 0 remaining rows in ${label}, found ${remaining}.`);
      }
    }
  }

  let zeroStockVerified: PostResetVerificationResult['zeroStockVerified'];
  if (def.steps.some((s) => s.action === 'ZERO_STOCK')) {
    const [productsWithNonZeroStock, partsWithNonZeroStock] = await Promise.all([
      db.product.count({ where: { stock: { not: 0 } } }),
      db.part.count({ where: { stock: { not: 0 } } }),
    ]);
    zeroStockVerified = { productsWithNonZeroStock, partsWithNonZeroStock };
    if (productsWithNonZeroStock > 0 || partsWithNonZeroStock > 0) {
      failures.push(
        `Stock zeroing incomplete: ${productsWithNonZeroStock} products and ${partsWithNonZeroStock} parts still have non-zero stock.`
      );
    }
  }

  const protectedAfter = await snapshotProtectedCounts(db);
  const protectedDataIntegrity: PostResetVerificationResult['protectedDataIntegrity'] = {};

  for (const table of Object.keys(protectedBefore)) {
    const beforeCount = protectedBefore[table];
    const afterCount = protectedAfter[table];
    const intact = afterCount === beforeCount;
    protectedDataIntegrity[table] = { beforeCount, afterCount, intact };
    if (!intact) {
      failures.push(
        `Protected table "${table}" row count changed unexpectedly (${beforeCount} -> ${afterCount}).`
      );
    }
  }

  return {
    passed: failures.length === 0,
    verifiedAt: new Date().toISOString(),
    remainingAffectedCounts,
    zeroStockVerified,
    protectedDataIntegrity,
    failures,
  };
}

export async function listResetHistory(
  limit = 50,
  db: any = defaultPrisma
): Promise<ResetExecutionReport[]> {
  try {
    const rows = await db.resetLog.findMany({
      take: limit,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(formatResetReport);
  } catch (err: any) {
    if (String(err?.code) === 'P2021' || String(err?.message || '').includes('reset_logs')) {
      return [];
    }
    throw err;
  }
}
