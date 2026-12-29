import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAdminAuth, recordAuditLog } from '@/lib/apiAuth';
import { hasPermission } from '@/lib/permissions';
import { assertNoActiveSystemReset } from '@/lib/systemReset/lock';
import { createPurchase, ensureDefaultWarehouses } from '@/lib/purchases/purchaseEngine';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const auth = requireAdminAuth(req, 'purchases:read');
    if (!auth.authorized) return auth.response!;
    const session = auth.session!;
    const canSeeFinance = hasPermission(session, 'suppliers:finance');

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status') || 'all';
    const paymentStatus = searchParams.get('paymentStatus') || 'all';
    const supplierId = searchParams.get('supplierId') || '';
    const warehouseId = searchParams.get('warehouseId') || '';
    const search = (searchParams.get('search') || '').trim();
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10)));

    const where: any = {};
    if (status !== 'all') where.status = status;
    if (paymentStatus !== 'all') where.paymentStatus = paymentStatus;
    if (supplierId) where.supplierId = supplierId;
    if (warehouseId) where.warehouseId = warehouseId;
    if (search) {
      where.OR = [
        { purchaseNumber: { contains: search, mode: 'insensitive' } },
        { supplierInvoiceNo: { contains: search, mode: 'insensitive' } },
        { supplier: { name: { contains: search, mode: 'insensitive' } } },
        { supplier: { phone: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [purchases, warehouses, branches, statsAgg] = await Promise.all([
      prisma.purchase.findMany({
        where,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          supplier: {
            select: {
              id: true,
              code: true,
              name: true,
              companyName: true,
              phone: true,
              ...(canSeeFinance ? { balanceDue: true } : {}),
            },
          },
          warehouse: { select: { id: true, code: true, name: true, branchId: true } },
          branch: { select: { id: true, name: true } },
          items: true,
          payments: { orderBy: { paymentDate: 'desc' } },
        },
      }),
      ensureDefaultWarehouses(prisma),
      prisma.branch.findMany({
        orderBy: [{ isHeadquarters: 'desc' }, { name: 'asc' }],
        select: { id: true, name: true, slug: true, isHeadquarters: true, isActive: true },
      }),
      prisma.purchase.groupBy({
        by: ['status'],
        _count: { id: true },
        _sum: { totalAmount: true, paidAmount: true, dueAmount: true },
      }),
    ]);

    const confirmedRow = statsAgg.find((r: any) => r.status === 'CONFIRMED');
    const draftCount = statsAgg.find((r: any) => r.status === 'DRAFT')?._count?.id || 0;
    const pendingCount = statsAgg.find((r: any) => r.status === 'PENDING')?._count?.id || 0;
    const confirmedCount = confirmedRow?._count?.id || 0;
    const cancelledCount = statsAgg.find((r: any) => r.status === 'CANCELLED')?._count?.id || 0;

    return NextResponse.json({
      success: true,
      purchases,
      warehouses,
      branches,
      stats: {
        totalCount: draftCount + pendingCount + confirmedCount + cancelledCount,
        draftCount,
        pendingCount,
        confirmedCount,
        cancelledCount,
        confirmedTotalAmount: confirmedRow?._sum?.totalAmount || 0,
        confirmedPaidAmount: confirmedRow?._sum?.paidAmount || 0,
        confirmedDueAmount: confirmedRow?._sum?.dueAmount || 0,
      },
    });
  } catch (error: any) {
    console.error('Failed to list purchases:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load purchases.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const resetBlock = await assertNoActiveSystemReset();
    if (resetBlock) return resetBlock;

    const auth = requireAdminAuth(req, 'purchases:create');
    if (!auth.authorized) return auth.response!;
    const session = auth.session!;

    const body = await req.json();
    const targetStatus = String(body.status || 'DRAFT').toUpperCase();

    if (targetStatus === 'CONFIRMED' && !hasPermission(session, 'purchases:confirm')) {
      return NextResponse.json(
        {
          success: false,
          error: 'Forbidden. You can save as Draft or Pending, but lack purchases:confirm permission.',
        },
        { status: 403 }
      );
    }

    if (Number(body.paidAmount || 0) > 0 && targetStatus === 'CONFIRMED') {
      if (!hasPermission(session, 'purchases:pay') && !hasPermission(session, 'purchases:confirm')) {
        return NextResponse.json(
          { success: false, error: 'Forbidden. Missing permission to record purchase payment.' },
          { status: 403 }
        );
      }
    }

    const result = await createPurchase(
      {
        supplierId: body.supplierId,
        warehouseId: body.warehouseId,
        branchId: body.branchId || null,
        supplierInvoiceNo: body.supplierInvoiceNo || null,
        purchaseDate: body.purchaseDate || null,
        status: targetStatus as 'DRAFT' | 'PENDING' | 'CONFIRMED',
        items: body.items,
        discountAmount: body.discountAmount,
        taxAmount: body.taxAmount,
        additionalCharges: body.additionalCharges,
        paidAmount: body.paidAmount,
        paymentMethod: body.paymentMethod,
        paymentSplits: body.paymentSplits,
        paymentReference: body.paymentReference,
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
        action: targetStatus === 'CONFIRMED' ? 'PURCHASE_CONFIRMED' : `PURCHASE_${targetStatus}_CREATED`,
        entity: 'Purchase',
        entityId: result.purchase.id,
        newData: {
          purchaseNumber: result.purchase.purchaseNumber,
          status: result.purchase.status,
          paymentStatus: result.purchase.paymentStatus,
          totalAmount: result.purchase.totalAmount,
          paidAmount: result.purchase.paidAmount,
          dueAmount: result.purchase.dueAmount,
          warehouseId: result.purchase.warehouseId,
          itemCount: result.purchase.items?.length || 0,
        },
      });
    }

    return NextResponse.json(
      {
        success: true,
        idempotentReplay: result.idempotentReplay,
        purchase: result.purchase,
      },
      { status: result.idempotentReplay ? 200 : 201 }
    );
  } catch (error: any) {
    console.error('Create purchase error:', error);
    const isValidation =
      error?.message &&
      /(required|invalid|negative|cannot|must|not found|exceed|unsupported|imbalance)/i.test(
        error.message
      );
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to create purchase.' },
      { status: isValidation ? 400 : 500 }
    );
  }
}
