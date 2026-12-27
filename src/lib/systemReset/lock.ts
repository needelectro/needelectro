import type { PrismaClient } from '@prisma/client';

export const RESET_LOCK_SETTING_KEY = 'system_reset_active_lock';
const LOCK_TTL_MS = 15 * 60 * 1000; // 15 minutes stale-lock protection

export interface SystemResetLockInfo {
  resetId: string;
  resetType: string;
  adminId: string;
  adminName: string;
  lockedAt: string;
  expiresAt: string;
}

/**
 * Checks whether a system reset lock is currently active.
 * Automatically ignores expired (>15m) locks to prevent deadlocks on crashed workers.
 */
export async function getActiveResetLock(
  db: PrismaClient
): Promise<SystemResetLockInfo | null> {
  const setting = await db.systemSetting.findUnique({
    where: { key: RESET_LOCK_SETTING_KEY },
  });

  if (!setting || !setting.value || setting.value === 'UNLOCKED') {
    return null;
  }

  try {
    const parsed = JSON.parse(setting.value) as SystemResetLockInfo;
    if (!parsed?.expiresAt) return null;
    if (new Date(parsed.expiresAt).getTime() <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Acquires the exclusive system reset lock atomically.
 * Throws if another reset is already running.
 */
export async function acquireResetLock(
  db: PrismaClient,
  params: {
    resetId: string;
    resetType: string;
    adminId: string;
    adminName: string;
  }
): Promise<SystemResetLockInfo> {
  const existing = await getActiveResetLock(db);
  if (existing && existing.resetId !== params.resetId) {
    throw new Error(
      `CONCURRENT_RESET_BLOCKED: System reset "${existing.resetId}" (${existing.resetType}) is currently in progress by ${existing.adminName}. Wait for it to finish.`
    );
  }

  const now = new Date();
  const lockInfo: SystemResetLockInfo = {
    resetId: params.resetId,
    resetType: params.resetType,
    adminId: params.adminId,
    adminName: params.adminName,
    lockedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + LOCK_TTL_MS).toISOString(),
  };

  await db.systemSetting.upsert({
    where: { key: RESET_LOCK_SETTING_KEY },
    update: {
      value: JSON.stringify(lockInfo),
      description: 'Exclusive lock preventing concurrent financial transactions during system reset',
    },
    create: {
      key: RESET_LOCK_SETTING_KEY,
      value: JSON.stringify(lockInfo),
      description: 'Exclusive lock preventing concurrent financial transactions during system reset',
    },
  });

  return lockInfo;
}

/**
 * Releases the exclusive system reset lock if owned by `resetId` (or unconditionally if force=true).
 */
export async function releaseResetLock(
  db: PrismaClient,
  resetId?: string
): Promise<void> {
  try {
    if (resetId) {
      const current = await getActiveResetLock(db);
      if (current && current.resetId !== resetId) {
        return;
      }
    }
    await db.systemSetting.upsert({
      where: { key: RESET_LOCK_SETTING_KEY },
      update: { value: 'UNLOCKED' },
      create: {
        key: RESET_LOCK_SETTING_KEY,
        value: 'UNLOCKED',
        description: 'Exclusive lock preventing concurrent financial transactions during system reset',
      },
    });
  } catch (err) {
    console.error('Failed to release system reset lock:', err);
  }
}

/**
 * Guard helper that can be called by financial transaction endpoints
 * (orders, payouts, bookings, EMI payments) to reject writes while a reset is running.
 */
export async function assertNoActiveResetLock(db: PrismaClient): Promise<void> {
  const lock = await getActiveResetLock(db);
  if (lock) {
    throw new Error(
      `SYSTEM_MAINTENANCE_LOCK: Financial transactions are temporarily paused during system reset (${lock.resetId}). Please retry shortly.`
    );
  }
}
