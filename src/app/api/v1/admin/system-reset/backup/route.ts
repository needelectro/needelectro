import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { recordAuditLog, requireAdminAuth } from '@/lib/apiAuth';
import { isValidResetOperationType } from '@/lib/systemReset/dependencyMap';
import { generateAndVerifyResetBackup } from '@/lib/systemReset/backup';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = requireAdminAuth(req, 'system:reset');
  if (!auth.authorized) return auth.response!;

  try {
    const body = await req.json();
    const { resetType } = body || {};

    if (!isValidResetOperationType(resetType)) {
      return NextResponse.json(
        { success: false, error: 'Invalid or unsupported resetType.' },
        { status: 400 }
      );
    }

    const backup = await generateAndVerifyResetBackup(
      {
        resetType,
        adminId: auth.session!.id,
        adminEmail: auth.session!.email,
      },
      prisma
    );

    await recordAuditLog({
      userId: auth.session!.id,
      userRole: auth.session!.role,
      action: 'SYSTEM_RESET_BACKUP_CREATED',
      entity: 'ResetBackup',
      entityId: backup.id,
      newData: {
        backupCode: backup.backupCode,
        resetType: backup.resetType,
        status: backup.status,
        totalRecords: backup.totalRecords,
        checksumSha256: backup.checksumSha256,
      },
      ipAddress:
        req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
        req.headers.get('x-real-ip') ||
        undefined,
    });

    if (backup.status !== 'VERIFIED') {
      return NextResponse.json(
        {
          success: false,
          error: 'Backup was generated but failed integrity verification. Reset cannot proceed.',
          backup,
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      success: true,
      backup,
    });
  } catch (error: any) {
    console.error('Failed to generate/verify reset backup:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to generate Excel backup.',
      },
      { status: 500 }
    );
  }
}
