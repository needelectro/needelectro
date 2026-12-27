import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAdminAuth, recordAuditLog } from '@/lib/apiAuth';
import { isValidResetType } from '@/lib/systemReset/config';
import { generateAndVerifyBackup } from '@/lib/systemReset/backup';

export async function POST(req: NextRequest) {
  const auth = requireAdminAuth(req, 'system:reset');
  if (!auth.authorized || !auth.session) return auth.response!;

  try {
    const body = await req.json();
    const { resetType } = body || {};

    if (!isValidResetType(resetType)) {
      return NextResponse.json(
        { success: false, error: 'Invalid or unsupported resetType.' },
        { status: 400 }
      );
    }

    const backup = await generateAndVerifyBackup(prisma, resetType, {
      id: auth.session.id,
      name: auth.session.name,
    });

    await recordAuditLog({
      userId: auth.session.id,
      userRole: auth.session.role,
      action: `SYSTEM_RESET_BACKUP_${resetType}`,
      entity: 'ResetBackup',
      entityId: backup.backupId,
      newData: {
        backupCode: backup.backupCode,
        fileName: backup.fileName,
        totalRecords: backup.totalRecords,
        sha256Checksum: backup.sha256Checksum,
        verified: backup.verified,
      },
      ipAddress: req.headers.get('x-forwarded-for') || undefined,
    });

    return NextResponse.json({ success: true, backup });
  } catch (error: any) {
    console.error('System reset backup error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to generate and verify Excel backup.' },
      { status: 500 }
    );
  }
}
