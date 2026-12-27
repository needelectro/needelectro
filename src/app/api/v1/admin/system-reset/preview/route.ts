import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAdminAuth } from '@/lib/apiAuth';
import { isValidResetType } from '@/lib/systemReset/config';
import { getResetPreview } from '@/lib/systemReset/engine';

export async function POST(req: NextRequest) {
  const auth = requireAdminAuth(req, 'system:reset');
  if (!auth.authorized) return auth.response!;

  try {
    const body = await req.json();
    const { resetType } = body || {};

    if (!isValidResetType(resetType)) {
      return NextResponse.json(
        { success: false, error: 'Invalid or unsupported resetType.' },
        { status: 400 }
      );
    }

    const preview = await getResetPreview(prisma, resetType);
    return NextResponse.json({ success: true, preview });
  } catch (error: any) {
    console.error('System reset preview error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to generate reset preview.' },
      { status: 500 }
    );
  }
}
