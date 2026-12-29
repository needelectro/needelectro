import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAdminAuth, recordAuditLog } from '@/lib/apiAuth';
import { assertNoActiveSystemReset } from '@/lib/systemReset/lock';
import {
  normalizeAndMergeItems,
  round2,
  validatePaymentSplits,
} from '@/lib/purchases/purchaseEngine';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = requireAdminAuth(req, 'purchases:read');
    if (!auth.authorized) return auth.response!;

    const { id } = await context.params;
    const purchase = await prisma.purchase.findUnique({
      where: { id },
      include: {
        supplier: true,
        warehouse: { include: { branch: { select: { id: true, name: true } } } },
        branch: { select: { id: true, name: true } },
        items: true,
        payments: { orderBy: { paymentDate: 'desc' } },
        ledgerEntries: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (!purchase) {
      return NextResponse.json({ success: false, error: 'Purchase not found.' }, { status: 404 });
    }

    const [stockMovements, accountingEntries] = await Promise.all([
      prisma.stockMovement.findMany({
        where: {
          referenceType: 'PURCHASE_ORDER',
          referenceId: purchase.purchaseNumber,
        },
        include: {
          product: { select: { id: true, name: true, sku: true } },
          warehouse: { select: { id: true, name: true, code: true } },
        },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.accountingEntry.findMany({
        where: {
          OR: [
            { sourceId: purchase.id },
            {
              sourceId: {
                in: purchase.payments.map((p: any) => p.id),
              },
            },
          ],
        },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    return NextResponse.json({
      success: true,
      purchase,
      stockMovements,
      accountingEntries: accountingEntries.map((e: any) => ({
        ...e,
        lines: (() => {
          try {
            return JSON.parse(e.linesJson);
          } catch {
            return [];
          }
        })(),
      })),
    });
  } catch (error: any) {
    console.error('Get purchase detail error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load purchase details.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const resetBlock = await assertNoActiveSystemReset();
    if (resetBlock) return resetBlock;

    const auth = requireAdminAuth(req, 'purchases:create');
    if (!auth.authorized) return auth.response!;
    const session = auth.session!;

    const { id } = await context.params;
    const body = await req.json();

    const updated = await prisma.$transaction(async (tx: any) => {
      const existing = await tx.purchase.findUnique({ where: { id } });
      if (!existing) throw new Error('Purchase not found.');
      if (existing.status !== 'DRAFT' && existing.status !== 'PENDING') {
        throw new Error(`Only DRAFT or PENDING purchases can be edited (current status: ${existing.status}).`);
      }

      const mergedItems = normalizeAndMergeItems(body.items);
      const discountAmount = round2(Math.max(0, Number(body.discountAmount || 0)));
      const taxAmount = round2(Math.max(0, Number(body.taxAmount || 0)));
      const additionalCharges = round2(Math.max(0, Number(body.additionalCharges || 0)));
      const subtotal = round2(mergedItems.reduce((s, i) => s + i.totalCost, 0));
      if (discountAmount > subtotal) {
        throw new Error(`Order discount cannot exceed subtotal.`);
      }
      const totalAmount = Math.max(0, round2(subtotal - discountAmount + taxAmount + additionalCharges));
      const paidAmount = round2(Math.max(0, Number(body.paidAmount || 0)));
      if (paidAmount > totalAmount + 0.01) {
        throw new Error('Planned paid amount cannot exceed purchase total.');
      }
      validatePaymentSplits(body.paymentMethod, paidAmount, body.paymentSplits);

      const productIds = mergedItems.map((i) => i.productId);
      const dbProducts = await tx.product.findMany({
        where: { id: { in: productIds } },
        include: { category: { select: { name: true } } },
      });
      const prodMap = new Map<string, any>(dbProducts.map((p: any) => [p.id, p]));
      for (const item of mergedItems) {
        if (!prodMap.has(item.productId)) {
          throw new Error(`Product ${item.productId} does not exist.`);
        }
      }

      const nextStatus =
        body.status === 'DRAFT' || body.status === 'PENDING' ? body.status : existing.status;

      await tx.purchaseItem.deleteMany({ where: { purchaseId: id } });

      return tx.purchase.update({
        where: { id },
        data: {
          supplierId: body.supplierId || existing.supplierId,
          warehouseId: body.warehouseId || existing.warehouseId,
          branchId: body.branchId !== undefined ? body.branchId : existing.branchId,
          supplierInvoiceNo:
            body.supplierInvoiceNo !== undefined
              ? body.supplierInvoiceNo?.trim() || null
              : existing.supplierInvoiceNo,
          purchaseDate: body.purchaseDate ? new Date(body.purchaseDate) : existing.purchaseDate,
          status: nextStatus,
          subtotal,
          discountAmount,
          taxAmount,
          additionalCharges,
          totalAmount,
          paidAmount,
          dueAmount: round2(totalAmount - paidAmount),
          paymentMethod: paidAmount > 0 ? String(body.paymentMethod || 'CASH').toUpperCase() : null,
          paymentReference:
            body.paymentReference !== undefined
              ? body.paymentReference?.trim() || null
              : existing.paymentReference,
          notes: body.notes !== undefined ? body.notes?.trim() || null : existing.notes,
          items: {
            create: mergedItems.map((i) => {
              const p = prodMap.get(i.productId);
              return {
                productId: p.id,
                productName: p.name,
                sku: p.sku,
                barcode: p.barcode || null,
                categoryName: p.category?.name || null,
                quantity: i.quantity,
                receivedQty: 0,
                unitCost: i.unitCost,
                discount: i.discount,
                totalCost: i.totalCost,
              };
            }),
          },
        },
        include: { supplier: true, warehouse: true, branch: true, items: true, payments: true },
      });
    });

    await recordAuditLog({
      userId: session.id,
      userRole: session.role,
      action: 'PURCHASE_DRAFT_UPDATED',
      entity: 'Purchase',
      entityId: updated.id,
      newData: { purchaseNumber: updated.purchaseNumber, totalAmount: updated.totalAmount, status: updated.status },
    });

    return NextResponse.json({ success: true, purchase: updated });
  } catch (error: any) {
    console.error('Update draft purchase error:', error);
    const isClientErr = /Only DRAFT|not found|required|invalid|cannot|exceed/i.test(
      error?.message || ''
    );
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to update purchase.' },
      { status: isClientErr ? 400 : 500 }
    );
  }
}
