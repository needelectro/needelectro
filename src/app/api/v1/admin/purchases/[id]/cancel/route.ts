import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAdminAuth, recordAuditLog } from '@/lib/apiAuth';
import { assertNoActiveSystemReset } from '@/lib/systemReset/lock';
import { cancelPurchase } from '@/lib/purchases/purchaseEngine';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const resetBlock = await assertNoActiveSystemReset();
    if (resetBlock) return resetBlock;

    const auth = requireAdminAuth(req, 'purchases:cancel');
    if (!auth.authorized) return auth.response!;
    const session = auth.session!;

    const { id } = await context.params;
    const body = await req.json();

    const result = await cancelPurchase(
      {
        purchaseId: id,
        reason: String(body.reason || ''),
        actorId: session.id,
        actorName: session.name,
      },
      prisma
    );

    if (!result.idempotentReplay) {
      await recordAuditLog({
        userId: session.id,
        userRole: session.role,
        action: 'PURCHASE_CANCELLED_REVERSED',
        entity: 'Purchase',
        entityId: result.purchase.id,
        newData: {
          purchaseNumber: result.purchase.purchaseNumber,
          cancelReason: result.purchase.cancelReason,
          status: result.purchase.status,
          paymentStatus: result.purchase.paymentStatus,
        },
      });
    }

    return NextResponse.json({
      success: true,
      idempotentReplay: result.idempotentReplay,
      purchase: result.purchase,
    });
  } catch (error: any) {
    console.error('Cancel purchase error:', error);
    const isConflict = /Cannot reverse purchase/i.test(error?.message || '');
    const isClientErr = /reason|not found/i.test(error?.message || '');
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to cancel purchase.' },
      { status: isConflict ? 409 : isClientErr ? 400 : 500 }
    );
  }
}
