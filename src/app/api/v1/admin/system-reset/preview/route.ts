import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminAuth } from '@/lib/apiAuth';
import { isValidResetOperationType } from '@/lib/systemReset/dependencyMap';
import { buildResetPreview } from '@/lib/systemReset/preview';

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

    const preview = await buildResetPreview(resetType, prisma);

    return NextResponse.json({
      success: true,
      preview,
    });
  } catch (error: any) {
    console.error('Failed to build reset preview:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to generate reset preview.',
      },
      { status: 500 }
    );
  }
}
