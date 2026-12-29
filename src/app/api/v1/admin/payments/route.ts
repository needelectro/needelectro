import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminAuth, recordAuditLog } from "@/lib/apiAuth";
import { assertNoActiveSystemReset } from "@/lib/systemReset/lock";

export async function GET(req: NextRequest) {
  try {
    const auth = requireAdminAuth(req, 'finance:read');
    if (!auth.authorized) return auth.response!;

    const { searchParams } = new URL(req.url);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10)));
    const type = searchParams.get('type'); // 'PRODUCT_ORDER' | 'SERVICE_BOOKING' | 'EXPENSE' | 'INCOME' | null

    const fetchOrders = !type || type === 'PRODUCT_ORDER';
    const fetchBookings = !type || type === 'SERVICE_BOOKING';

    const [orders, bookings, ledgerEntries, payouts, purchasePayments] = await Promise.all([
      fetchOrders
        ? prisma.order.findMany({
            take: limit,
            include: {
              customer: {
                include: {
                  user: { select: { name: true, phone: true } },
                },
              },
            },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
      fetchBookings
        ? prisma.booking.findMany({
            take: limit,
            include: {
              customer: {
                include: {
                  user: { select: { name: true, phone: true } },
                },
              },
              service: { select: { name: true } },
            },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
      prisma.auditLog.findMany({
        where: { entity: 'ACCOUNTING_LEDGER' },
        take: 40,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.payoutRequest.findMany({
        take: 30,
        orderBy: { createdAt: 'desc' },
        include: {
          technician: { include: { user: { select: { name: true, phone: true } } } },
        },
      }),
      prisma.purchasePayment
        .findMany({
          where: { status: 'POSTED' },
          take: 40,
          orderBy: { paymentDate: 'desc' },
          include: {
            supplier: { select: { name: true, phone: true } },
            purchase: { select: { purchaseNumber: true } },
          },
        })
        .catch(() => []),
    ]);

    const manualEntries = ledgerEntries
      .map((entry: any) => {
        try {
          const parsed = JSON.parse(entry.newData || '{}');
          return {
            id: `ACC-${entry.id}`,
            type: parsed.entryType || 'INCOME',
            direction: parsed.entryType === 'EXPENSE' || parsed.entryType === 'SUPPLIER_PAYMENT' ? 'OUT' : 'IN',
            referenceNumber: parsed.referenceNumber || `LED-${entry.id.slice(-6).toUpperCase()}`,
            customerName: parsed.partyName || 'Manual Entry',
            customerPhone: parsed.partyPhone || parsed.category || 'Accounting',
            amount: Number(parsed.amount || 0),
            paymentMethod: parsed.paymentMethod || 'CASH',
            paymentStatus: 'PAID',
            transactionRef: parsed.transactionRef || null,
            notes: parsed.notes || '',
            date: entry.createdAt,
          };
        } catch {
          return null;
        }
      })
      .filter(Boolean);

    const payoutEntries = payouts.map((p: any) => ({
      id: `PAYOUT-${p.id}`,
      type: 'TECHNICIAN_PAYOUT',
      direction: 'OUT',
      referenceNumber: `PO-${p.id.slice(-6).toUpperCase()}`,
      customerName: p.technician?.user?.name || 'Technician',
      customerPhone: p.technician?.user?.phone || 'N/A',
      amount: p.amount,
      paymentMethod: p.paymentMethod,
      paymentStatus: p.status === 'PAID' ? 'PAID' : 'PENDING',
      transactionRef: p.trxId || null,
      date: p.createdAt,
    }));

    const purchasePaymentEntries = (purchasePayments || []).map((pp: any) => ({
      id: `PPAY-${pp.id}`,
      type: 'SUPPLIER_PAYMENT',
      direction: 'OUT',
      referenceNumber: pp.paymentNumber,
      customerName: pp.supplier?.name || 'Supplier',
      customerPhone: pp.supplier?.phone || pp.purchase?.purchaseNumber || 'Purchase',
      amount: pp.amount,
      paymentMethod: pp.paymentMethod,
      paymentStatus: 'PAID',
      transactionRef: pp.paymentReference || pp.purchase?.purchaseNumber || null,
      notes: pp.notes || `Purchase ${pp.purchase?.purchaseNumber || ''}`,
      date: pp.paymentDate,
    }));

    const transactions = [
      ...orders.map((o: any) => ({
        id: `ORD-${o.id}`,
        type: "PRODUCT_ORDER",
        direction: "IN",
        referenceNumber: o.orderNumber,
        customerName: o.customer?.user?.name || "Customer",
        customerPhone: o.customer?.user?.phone || "N/A",
        amount: o.totalAmount,
        paymentMethod: o.paymentMethod,
        paymentStatus: o.paymentStatus,
        transactionRef: o.paymentTrxId,
        date: o.createdAt,
      })),
      ...bookings.map((b: any) => ({
        id: `BKG-${b.id}`,
        type: "SERVICE_BOOKING",
        direction: "IN",
        referenceNumber: b.bookingNumber,
        customerName: b.customer?.user?.name || "Customer",
        customerPhone: b.customer?.user?.phone || "N/A",
        amount: b.totalAmount,
        paymentMethod: b.paymentMethod,
        paymentStatus: b.paymentStatus,
        transactionRef: null,
        date: b.createdAt,
      })),
      ...manualEntries,
      ...payoutEntries,
      ...purchasePaymentEntries,
    ]
      .sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, limit);

    return NextResponse.json({ success: true, transactions });
  } catch (error: any) {
    console.error("Failed to fetch payments:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const resetBlock = await assertNoActiveSystemReset();
    if (resetBlock) return resetBlock;

    const auth = requireAdminAuth(req, 'finance:read');
    if (!auth.authorized) return auth.response!;
    const session = auth.session!;

    const body = await req.json();
    const {
      entryType = 'INCOME', // INCOME | EXPENSE | CUSTOMER_PAYMENT | SUPPLIER_PAYMENT
      amount,
      paymentMethod = 'CASH',
      partyName = '',
      partyPhone = '',
      category = 'GENERAL',
      transactionRef = '',
      notes = '',
    } = body;

    const numericAmount = Number(amount);
    if (!numericAmount || numericAmount <= 0) {
      return NextResponse.json({ success: false, error: 'A positive BDT amount is required.' }, { status: 400 });
    }

    const referenceNumber = `ACC${new Date().toISOString().slice(0, 10).replace(/-/g, '')}${Math.floor(1000 + Math.random() * 9000)}`;

    await recordAuditLog({
      userId: session.id,
      userRole: session.role,
      action: `LEDGER_${String(entryType).toUpperCase()}`,
      entity: 'ACCOUNTING_LEDGER',
      entityId: referenceNumber,
      newData: {
        entryType,
        referenceNumber,
        amount: numericAmount,
        paymentMethod,
        partyName: partyName.trim() || category,
        partyPhone: partyPhone.trim(),
        category,
        transactionRef: transactionRef.trim() || null,
        notes: notes.trim(),
        recordedBy: session.name,
      },
    });

    return NextResponse.json({
      success: true,
      entry: {
        referenceNumber,
        entryType,
        amount: numericAmount,
        paymentMethod,
      },
    });
  } catch (error: any) {
    console.error("Failed to record accounting entry:", error);
    return NextResponse.json({ success: false, error: error.message || "Failed to record entry" }, { status: 500 });
  }
}
