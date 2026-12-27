import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAdminAuth } from '@/lib/apiAuth';
import { isValidResetType, ProtectedTableViolationError } from '@/lib/systemReset/config';
import { executeSystemReset } from '@/lib/systemReset/engine';

export async function POST(req: NextRequest) {
  const auth = requireAdminAuth(req, 'system:reset');
  if (!auth.authorized || !auth.session) return auth.response!;

  try {
    const body = await req.json();
    const {
      resetType,
      backupId,
      password,
      confirmationPhrase,
      idempotencyKey,
    } = body || {};

    if (!isValidResetType(resetType)) {
      return NextResponse.json(
        { success: false, error: 'Invalid or unsupported resetType.' },
        { status: 400 }
      );
    }

    const report = await executeSystemReset(prisma, {
      resetType,
      backupId,
      password,
      confirmationPhrase,
      idempotencyKey,
      admin: {
        id: auth.session.id,
        name: auth.session.name,
        email: auth.session.email,
        role: auth.session.role,
      },
      ipAddress: req.headers.get('x-forwarded-for') || undefined,
    });

    return NextResponse.json({ success: true, report });
  } catch (error: any) {
    const msg = error?.message || 'Reset execution failed.';
    let status = 500;

    if (error instanceof ProtectedTableViolationError) {
      status = 403;
    } else if (msg.startsWith('PASSWORD_REQUIRED') || msg.startsWith('INVALID_PASSWORD') || msg.startsWith('ADMIN_ACCOUNT_INVALID')) {
      status = 401;
    } else if (msg.startsWith('CONFIRMATION_MISMATCH') || msg.startsWith('INVALID_RESET_TYPE') || msg.startsWith('INVALID_IDEMPOTENCY_KEY')) {
      status = 400;
    } else if (msg.startsWith('BACKUP_VERIFICATION_REQUIRED')) {
      status = 422;
    } else if (msg.startsWith('CONCURRENT_RESET_BLOCKED') || msg.startsWith('DUPLICATE_EXECUTION')) {
      status = 409;
    }

    console.error('System reset execution error:', error);
    return NextResponse.json({ success: false, error: msg }, { status });
  }
}
