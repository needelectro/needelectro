import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAdminAuth } from '@/lib/apiAuth';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = requireAdminAuth(req, 'suppliers:finance');
    if (!auth.authorized) return auth.response!;

    const { id } = await context.params;
    const supplier = await prisma.supplier.findUnique({
      where: { id },
      include: {
        ledgerEntries: {
          orderBy: { createdAt: 'desc' },
          take: 100,
          include: {
            purchase: {
              select: { id: true, purchaseNumber: true, supplierInvoiceNo: true, status: true, paymentStatus: true },
            },
            payment: {
              select: { id: true, paymentNumber: true, paymentMethod: true, paymentReference: true, status: true },
            },
          },
        },
        purchases: {
          orderBy: { createdAt: 'desc' },
          take: 30,
          select: {
            id: true,
            purchaseNumber: true,
            supplierInvoiceNo: true,
            purchaseDate: true,
            status: true,
            paymentStatus: true,
            totalAmount: true,
            paidAmount: true,
            dueAmount: true,
          },
        },
      },
    });

    if (!supplier) {
      return NextResponse.json({ success: false, error: 'Supplier not found.' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      supplier: {
        id: supplier.id,
        code: supplier.code,
        name: supplier.name,
        companyName: supplier.companyName,
        contactPerson: supplier.contactPerson,
        phone: supplier.phone,
        email: supplier.email,
        address: supplier.address,
        openingBalance: supplier.openingBalance,
        totalPurchased: supplier.totalPurchased,
        totalPaid: supplier.totalPaid,
        balanceDue: supplier.balanceDue,
      },
      ledgerEntries: supplier.ledgerEntries,
      purchases: supplier.purchases,
    });
  } catch (error: any) {
    console.error('Get supplier ledger error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load supplier ledger.' },
      { status: 500 }
    );
  }
}
