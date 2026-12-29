import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { verifyToken } from '@/lib/auth';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const cookieStore = await cookies();
    const token = cookieStore.get('need_electro_token')?.value;
    const session = token ? verifyToken(token) : null;

    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { status, trackingNumber, paymentStatus, paymentMethod, paymentTrxId } = await req.json();

    if (!status && !paymentStatus) {
      return NextResponse.json({ error: 'Status or paymentStatus is required' }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { id },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // Only admin/staff can change to processing/shipped/delivered or update payment; customer can only cancel if placed
    if (session.role === 'CUSTOMER') {
      if (status !== 'CANCELLED' || order.status !== 'PLACED' || paymentStatus) {
        return NextResponse.json({ error: 'Customers can only cancel placed orders' }, { status: 403 });
      }
    }

    const updateData: any = {};
    if (status) {
      updateData.status = status;
      if (status === 'DELIVERED') {
        updateData.paymentStatus = 'PAID';
      }
    }
    if (paymentStatus && session.role !== 'CUSTOMER') {
      updateData.paymentStatus = paymentStatus;
    }
    if (paymentMethod && session.role !== 'CUSTOMER') {
      updateData.paymentMethod = paymentMethod;
    }
    if (paymentTrxId && session.role !== 'CUSTOMER') {
      updateData.paymentTrxId = String(paymentTrxId).trim();
    }
    if (trackingNumber) {
      updateData.notes = order.notes ? `${order.notes} | Tracking: ${trackingNumber}` : `Tracking: ${trackingNumber}`;
    }

    const updated = await prisma.order.update({
      where: { id },
      data: updateData,
    });

    await prisma.auditLog.create({
      data: {
        userId: session.id,
        userRole: session.role,
        action: status ? `ORDER_${status}` : `ORDER_PAYMENT_${paymentStatus}`,
        entity: 'Order',
        entityId: id,
        newData: JSON.stringify({ status, paymentStatus, paymentMethod, paymentTrxId, trackingNumber }),
      },
    });

    return NextResponse.json({ success: true, order: updated });
  } catch (error) {
    console.error('Update order status error:', error);
    return NextResponse.json({ error: 'Failed to update order status' }, { status: 500 });
  }
}
