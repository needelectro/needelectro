import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAdminAuth } from '@/lib/apiAuth';
import {
  RESET_OPERATION_LIST,
  PROTECTED_DATA_CATEGORIES,
} from '@/lib/systemReset/config';
import { getActiveResetLock } from '@/lib/systemReset/lock';

export async function GET(req: NextRequest) {
  const auth = requireAdminAuth(req, 'system:reset');
  if (!auth.authorized) return auth.response!;

  try {
    let resetLogs: any[] = [];
    let backups: any[] = [];
    let migrationRequired = false;

    const activeLock = await getActiveResetLock(prisma);

    try {
      const [rawLogs, rawBackups] = await Promise.all([
        prisma.resetLog.findMany({
          orderBy: { startedAt: 'desc' },
          take: 50,
          include: {
            backup: {
              select: {
                id: true,
                backupCode: true,
                fileName: true,
                fileSizeBytes: true,
                totalRecords: true,
                verified: true,
                sha256Checksum: true,
                createdAt: true,
              },
            },
          },
        }),
        prisma.resetBackup.findMany({
          orderBy: { createdAt: 'desc' },
          take: 50,
          select: {
            id: true,
            backupCode: true,
            resetType: true,
            fileName: true,
            fileSizeBytes: true,
            sha256Checksum: true,
            affectedTables: true,
            recordCounts: true,
            financialTotals: true,
            totalRecords: true,
            verified: true,
            verificationNotes: true,
            createdById: true,
            createdByName: true,
            createdAt: true,
          },
        }),
      ]);

      resetLogs = rawLogs.map((log) => ({
        ...log,
        affectedTables: JSON.parse(log.affectedTables || '[]'),
        deletedRecordCounts: JSON.parse(log.deletedRecordCounts || '{}'),
        updatedRecordCounts: log.updatedRecordCounts ? JSON.parse(log.updatedRecordCounts) : {},
        preservedRecordCounts: log.preservedRecordCounts ? JSON.parse(log.preservedRecordCounts) : {},
        verificationResults: log.verificationResults ? JSON.parse(log.verificationResults) : null,
        executionReport: log.executionReport ? JSON.parse(log.executionReport) : null,
      }));

      backups = rawBackups.map((b) => ({
        ...b,
        affectedTables: JSON.parse(b.affectedTables || '[]'),
        recordCounts: JSON.parse(b.recordCounts || '{}'),
        financialTotals: JSON.parse(b.financialTotals || '{}'),
      }));
    } catch (tableErr: any) {
      // Gracefully surface if migration has not yet been applied in production
      if (tableErr?.code === 'P2021' || String(tableErr?.message || '').includes('does not exist')) {
        migrationRequired = true;
      } else {
        throw tableErr;
      }
    }

    return NextResponse.json({
      success: true,
      migrationRequired,
      operations: RESET_OPERATION_LIST,
      protectedCategories: PROTECTED_DATA_CATEGORIES,
      activeLock,
      resetLogs,
      backups,
    });
  } catch (error: any) {
    console.error('System reset overview error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load system reset center.' },
      { status: 500 }
    );
  }
}
