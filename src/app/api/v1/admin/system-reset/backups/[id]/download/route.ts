import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAdminAuth } from '@/lib/apiAuth';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = requireAdminAuth(req, 'system:reset');
  if (!auth.authorized) return auth.response!;

  try {
    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ success: false, error: 'Backup ID is required.' }, { status: 400 });
    }

    const backup = await prisma.resetBackup.findUnique({
      where: { id },
    });

    if (!backup) {
      return NextResponse.json({ success: false, error: 'Backup file not found.' }, { status: 404 });
    }

    const buffer = Buffer.from(backup.fileDataBase64, 'base64');
    const recomputedHash = crypto.createHash('sha256').update(buffer).digest('hex');

    if (recomputedHash !== backup.sha256Checksum) {
      return NextResponse.json(
        { success: false, error: 'Backup integrity check failed (SHA-256 mismatch).' },
        { status: 422 }
      );
    }

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': backup.mimeType,
        'Content-Disposition': `attachment; filename="${backup.fileName}"`,
        'Content-Length': String(buffer.length),
        'X-Backup-Code': backup.backupCode,
        'X-Backup-SHA256': backup.sha256Checksum,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error: any) {
    console.error('System reset backup download error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to download backup.' },
      { status: 500 }
    );
  }
}
