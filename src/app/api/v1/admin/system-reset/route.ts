import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminAuth } from '@/lib/apiAuth';
import {
  PROTECTED_DATA_MANIFEST,
  RESET_OPERATION_LIST,
} from '@/lib/systemReset/dependencyMap';
import { listResetBackups } from '@/lib/systemReset/backup';
import { listResetHistory } from '@/lib/systemReset/executor';
import { getActiveResetLock } from '@/lib/systemReset/lock';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = requireAdminAuth(req, 'system:reset');
  if (!auth.authorized) return auth.response!;

  try {
    const [activeLock, history, backups, protectedSummary] = await Promise.all([
      getActiveResetLock(prisma),
      listResetHistory(50, prisma),
      listResetBackups(30, prisma),
      Promise.all(
        PROTECTED_DATA_MANIFEST.map(async (item) => {
          const delegate = (prisma as any)[item.prismaModel];
          const recordCount = delegate ? await delegate.count() : 0;
          return {
            table: item.table,
            category: item.category,
            recordCount,
            protectionNote: item.protectionNote,
          };
        })
      ),
    ]);

    // Summarize verified backup availability per reset type
    const latestBackupByType: Record<string, any> = {};
    for (const b of backups) {
      if (b.status === 'VERIFIED' && !latestBackupByType[b.resetType]) {
        latestBackupByType[b.resetType] = b;
      }
    }

    return NextResponse.json({
      success: true,
      operations: RESET_OPERATION_LIST.map(({ steps, ...rest }) => ({
        ...rest,
        stepCount: steps.length,
      })),
      protectedSummary,
      activeLock,
      history,
      backups,
      latestBackupByType,
    });
  } catch (error: any) {
    console.error('Failed to load System Reset Center overview:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load system reset overview.' },
      { status: 500 }
    );
  }
}
