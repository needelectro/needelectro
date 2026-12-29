import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAdminAuth, recordAuditLog } from '@/lib/apiAuth';
import { assertNoActiveSystemReset } from '@/lib/systemReset/lock';
import { confirmPurchase } from '@/lib/purchases/purchaseEngine';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const resetBlock = await assertNoActiveSystemReset();
    if (resetBlock) return resetBlock;

    const auth = requireAdminAuth(req, 'purchases:confirm');
    if (!auth.authorized) return auth.response!;
    const session = auth.session!;

    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));

    const result = await confirmPurchase(
      {
        purchaseId: id,
        paidAmount: body.paidAmount !== undefined ? Number(body.paidAmount) : undefined,
        paymentMethod: body.paymentMethod,
        paymentSplits: body.paymentSplits,
        paymentReference: body.paymentReference,
        actorId: session.id,
        actorName: session.name,
      },
      prisma
    );

    if (!result.idempotentReplay) {
      await recordAuditLog({
        userId: session.id,
        userRole: session.role,
        action: 'PURCHASE_CONFIRMED',
        entity: 'Purchase',
        entityId: result.purchase.id,
        newData: {
          purchaseNumber: result.purchase.purchaseNumber,
          totalAmount: result.purchase.totalAmount,
          paidAmount: result.purchase.paidAmount,
          dueAmount: result.purchase.dueAmount,
          warehouseId: result.purchase.warehouseId,
        },
      });
    }

    return NextResponse.json({
      success: true,
      idempotentReplay: result.idempotentReplay,
      purchase: result.purchase,
    });
  } catch (error: any) {
    console.error('Confirm purchase error:', error);
    const isClientErr = /not found|cancelled|cannot|exceed|invalid|unsupported/i.test(
      error?.message || ''
    );
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to confirm purchase.' },
      { status: isClientErr ? 400 : 500 }
    );
  }
}
