import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAdminAuth, recordAuditLog } from '@/lib/apiAuth';
import { assertNoActiveSystemReset } from '@/lib/systemReset/lock';
import { recordPurchasePayment } from '@/lib/purchases/purchaseEngine';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const resetBlock = await assertNoActiveSystemReset();
    if (resetBlock) return resetBlock;

    const auth = requireAdminAuth(req, 'purchases:pay');
    if (!auth.authorized) return auth.response!;
    const session = auth.session!;

    const { id } = await context.params;
    const body = await req.json();

    const result = await recordPurchasePayment(
      {
        purchaseId: id,
        amount: Number(body.amount),
        paymentMethod: body.paymentMethod || 'CASH',
        paymentSplits: body.paymentSplits,
        paymentReference: body.paymentReference,
        paymentDate: body.paymentDate,
        notes: body.notes,
        idempotencyKey: body.idempotencyKey,
        actorId: session.id,
        actorName: session.name,
      },
      prisma
    );

    if (!result.idempotentReplay) {
      await recordAuditLog({
        userId: session.id,
        userRole: session.role,
        action: 'PURCHASE_PAYMENT_RECORDED',
        entity: 'PurchasePayment',
        entityId: result.payment.id,
        newData: {
          paymentNumber: result.payment.paymentNumber,
          purchaseId: id,
          amount: result.payment.amount,
          paymentMethod: result.payment.paymentMethod,
          paymentStatus: result.purchase?.paymentStatus,
          remainingDue: result.purchase?.dueAmount,
        },
      });
    }

    return NextResponse.json(
      {
        success: true,
        idempotentReplay: result.idempotentReplay,
        payment: result.payment,
        purchase: result.purchase,
      },
      { status: result.idempotentReplay ? 200 : 201 }
    );
  } catch (error: any) {
    console.error('Record purchase payment error:', error);
    const isClientErr = /not found|CONFIRMED|fully paid|exceeds|greater than zero|invalid|unsupported|must equal/i.test(
      error?.message || ''
    );
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to record purchase payment.' },
      { status: isClientErr ? 400 : 500 }
    );
  }
}
