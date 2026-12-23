import { NextResponse } from 'next/server';
import { prisma as defaultPrisma } from '@/lib/prisma';
import { ResetLockStatus } from './types';

const LOCK_ROW_ID = 'GLOBAL_RESET_LOCK';
const DEFAULT_LOCK_TTL_MS = 15 * 60 * 1000; // 15 minutes stale-lock protection

function isMissingTableError(err: any): boolean {
  const msg = String(err?.message || '');
  const code = String(err?.code || '');
  return (
    code === 'P2021' ||
    msg.includes('system_reset_locks') ||
    msg.includes('does not exist') ||
    msg.includes('no such table')
  );
}

export async function getActiveResetLock(db: any = defaultPrisma): Promise<ResetLockStatus> {
  try {
    const lock = await db.systemResetLock.findUnique({
      where: { id: LOCK_ROW_ID },
    });

    if (!lock || !lock.isLocked) {
      return {
        isLocked: false,
        resetId: null,
        resetType: null,
        lockedById: null,
        lockedAt: null,
        expiresAt: null,
      };
    }

    // Auto-expire stale locks if a process crashed unexpectedly
    if (lock.expiresAt && new Date(lock.expiresAt).getTime() < Date.now()) {
      await db.systemResetLock.update({
        where: { id: LOCK_ROW_ID },
        data: {
          isLocked: false,
          resetId: null,
          resetType: null,
          lockedById: null,
          lockedAt: null,
          expiresAt: null,
        },
      });
      return {
        isLocked: false,
        resetId: null,
        resetType: null,
        lockedById: null,
        lockedAt: null,
        expiresAt: null,
      };
    }

    return {
      isLocked: true,
      resetId: lock.resetId,
      resetType: lock.resetType,
      lockedById: lock.lockedById,
      lockedAt: lock.lockedAt ? new Date(lock.lockedAt).toISOString() : null,
      expiresAt: lock.expiresAt ? new Date(lock.expiresAt).toISOString() : null,
    };
  } catch (err) {
    if (isMissingTableError(err)) {
      return {
        isLocked: false,
        resetId: null,
        resetType: null,
        lockedById: null,
        lockedAt: null,
        expiresAt: null,
      };
    }
    throw err;
  }
}

export async function acquireResetLock(
  params: { resetId: string; resetType: string; adminId: string; ttlMs?: number },
  db: any = defaultPrisma
): Promise<{ acquired: boolean; existingLock?: ResetLockStatus }> {
  const existing = await getActiveResetLock(db);
  if (existing.isLocked && existing.resetId !== params.resetId) {
    return { acquired: false, existingLock: existing };
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + (params.ttlMs || DEFAULT_LOCK_TTL_MS));

  await db.systemResetLock.upsert({
    where: { id: LOCK_ROW_ID },
    update: {
      isLocked: true,
      resetId: params.resetId,
      resetType: params.resetType,
      lockedById: params.adminId,
      lockedAt: now,
      expiresAt,
    },
    create: {
      id: LOCK_ROW_ID,
      isLocked: true,
      resetId: params.resetId,
      resetType: params.resetType,
      lockedById: params.adminId,
      lockedAt: now,
      expiresAt,
    },
  });

  return { acquired: true };
}

export async function releaseResetLock(
  resetId?: string,
  db: any = defaultPrisma
): Promise<void> {
  try {
    const existing = await db.systemResetLock.findUnique({
      where: { id: LOCK_ROW_ID },
    });
    if (!existing) return;
    if (resetId && existing.resetId && existing.resetId !== resetId) {
      return; // Do not release another reset's lock
    }
    await db.systemResetLock.update({
      where: { id: LOCK_ROW_ID },
      data: {
        isLocked: false,
        resetId: null,
        resetType: null,
        lockedById: null,
        lockedAt: null,
        expiresAt: null,
      },
    });
  } catch (err) {
    if (!isMissingTableError(err)) {
      console.error('Failed to release system reset lock:', err);
    }
  }
}

/**
 * Guard for financial write endpoints (orders, payments, payouts, EMI, inventory adjustments).
 * Returns a 503 NextResponse if a System Reset is actively executing, otherwise null.
 */
export async function assertNoActiveSystemReset(
  db: any = defaultPrisma
): Promise<NextResponse | null> {
  const lock = await getActiveResetLock(db);
  if (lock.isLocked) {
    return NextResponse.json(
      {
        success: false,
        error:
          'Financial and inventory write operations are temporarily paused while an authorized System Reset is in progress. Please retry in a moment.',
        code: 'SYSTEM_RESET_IN_PROGRESS',
        activeResetType: lock.resetType,
      },
      { status: 503 }
    );
  }
  return null;
}
