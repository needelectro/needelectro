import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { recordAuditLog, requireAdminAuth } from '@/lib/apiAuth';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = requireAdminAuth(req, 'system:reset');
  if (!auth.authorized) return auth.response!;

  try {
    const { id } = await context.params;
    const backup = await prisma.resetBackup.findUnique({
      where: { id },
    });

    if (!backup) {
      return NextResponse.json(
        { success: false, error: 'Backup file not found.' },
        { status: 404 }
      );
    }

    const buffer = Buffer.isBuffer(backup.fileData)
      ? backup.fileData
      : Buffer.from(backup.fileData);

    const actualChecksum = crypto.createHash('sha256').update(buffer).digest('hex');
    if (actualChecksum !== backup.checksumSha256) {
      return NextResponse.json(
        {
          success: false,
          error: 'Backup file failed integrity checksum verification on download.',
        },
        { status: 500 }
      );
    }

    await recordAuditLog({
      userId: auth.session!.id,
      userRole: auth.session!.role,
      action: 'SYSTEM_RESET_BACKUP_DOWNLOADED',
      entity: 'ResetBackup',
      entityId: backup.id,
      newData: {
        backupCode: backup.backupCode,
        fileName: backup.fileName,
        fileSizeBytes: backup.fileSizeBytes,
      },
      ipAddress:
        req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
        req.headers.get('x-real-ip') ||
        undefined,
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type':
          backup.mimeType ||
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${backup.fileName}"`,
        'Content-Length': String(buffer.byteLength),
        'X-Backup-Code': backup.backupCode,
        'X-Backup-Checksum-SHA256': backup.checksumSha256,
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch (error: any) {
    console.error('Failed to download reset backup:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to download backup file.' },
      { status: 500 }
    );
  }
}
