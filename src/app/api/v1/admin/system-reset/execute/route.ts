import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminAuth } from '@/lib/apiAuth';
import { isValidResetOperationType } from '@/lib/systemReset/dependencyMap';
import { executeSystemReset } from '@/lib/systemReset/executor';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = requireAdminAuth(req, 'system:reset');
  if (!auth.authorized) return auth.response!;

  try {
    const body = await req.json();
    const {
      resetType,
      backupId,
      password,
      confirmationText,
      idempotencyKey,
    } = body || {};

    if (!isValidResetOperationType(resetType)) {
      return NextResponse.json(
        { success: false, error: 'Invalid or unsupported resetType.' },
        { status: 400 }
      );
    }

    const ipAddress =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      null;

    const result = await executeSystemReset(
      {
        resetType,
        backupId: String(backupId || ''),
        password: String(password || ''),
        confirmationText: String(confirmationText || ''),
        idempotencyKey: String(idempotencyKey || ''),
        adminId: auth.session!.id,
        adminEmail: auth.session!.email,
        adminRole: auth.session!.role,
        ipAddress,
      },
      prisma
    );

    return NextResponse.json(
      {
        success: result.ok,
        idempotentReplay: Boolean(result.idempotentReplay),
        report: result.report || null,
        error: result.error || null,
      },
      { status: result.statusCode }
    );
  } catch (error: any) {
    console.error('System reset execution endpoint error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'System reset execution failed.',
      },
      { status: 500 }
    );
  }
}
