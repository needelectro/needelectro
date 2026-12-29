import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAdminAuth, recordAuditLog } from '@/lib/apiAuth';
import { assertNoActiveSystemReset } from '@/lib/systemReset/lock';

export async function GET(req: NextRequest) {
  try {
    const auth = requireAdminAuth(req, 'finance:emi');
    if (!auth.authorized) return auth.response!;

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');

    const whereClause: any = {};
    if (status && status !== 'ALL') {
      whereClause.status = status;
    }

    const [accounts, totalAccounts, activeAccounts] = await Promise.all([
      prisma.emiAccount.findMany({
        where: whereClause,
        include: {
          customer: { include: { user: { select: { name: true, phone: true, email: true } } } },
          product: { select: { name: true, sku: true, price: true } },
          installments: { orderBy: { installmentNo: 'asc' } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.emiAccount.count(),
      prisma.emiAccount.count({ where: { status: 'ACTIVE' } }),
    ]);

    const totalFinanced = accounts.reduce((sum: number, a: any) => sum + (a.financedAmount || 0), 0);
    const totalCollected = accounts.reduce((sum: number, a: any) => {
      const paid = a.installments
        .filter((i: any) => i.status === 'PAID')
        .reduce((iSum: number, i: any) => iSum + (i.paidAmount || i.amount || 0), 0);
      return sum + (a.downPayment || 0) + paid;
    }, 0);
    const totalPrincipal = accounts.reduce((sum: number, a: any) => sum + (a.totalPrice || 0), 0);

    return NextResponse.json({
      success: true,
      accounts,
      stats: {
        totalAccounts,
        activeAccounts,
        totalFinanced,
        totalCollected,
        outstandingBalance: Math.max(0, totalPrincipal - totalCollected),
      },
    });
  } catch (error) {
    console.error('EMI fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch EMI accounts' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const resetBlock = await assertNoActiveSystemReset();
    if (resetBlock) return resetBlock;

    const auth = requireAdminAuth(req, 'finance:emi');
    if (!auth.authorized) return auth.response!;
    const session = auth.session!;

    const body = await req.json();
    const { action } = body;

    // Record an installment payment atomically
    if (action === 'PAY_INSTALLMENT') {
      const { installmentId, transactionId, paymentMethod = 'CASH', notes } = body;
      if (!installmentId) {
        return NextResponse.json({ error: 'installmentId is required' }, { status: 400 });
      }

      const result = await prisma.$transaction(async (tx: any) => {
        const existing = await tx.emiInstallment.findUnique({ where: { id: installmentId } });
        if (!existing) throw new Error('Installment not found');
        if (existing.status === 'PAID') throw new Error('Installment has already been paid.');

        const paidAmount = Number(body.amount || existing.amount);
        const updated = await tx.emiInstallment.update({
          where: { id: installmentId },
          data: {
            status: 'PAID',
            paidDate: new Date(),
            paidAmount,
            transactionId: transactionId || null,
            paymentMethod,
            notes: notes || `Collected by ${session.name}`,
          },
        });

        // Check if all installments in this account are now paid
        const remaining = await tx.emiInstallment.count({
          where: { emiAccountId: existing.emiAccountId, status: { not: 'PAID' } },
        });
        if (remaining === 0) {
          await tx.emiAccount.update({
            where: { id: existing.emiAccountId },
            data: { status: 'COMPLETED' },
          });
        }

        return updated;
      });

      await recordAuditLog({
        userId: session.id,
        userRole: session.role,
        action: 'EMI_INSTALLMENT_COLLECTED',
        entity: 'EmiInstallment',
        entityId: installmentId,
        newData: { amount: result.paidAmount, paymentMethod, transactionId },
      });

      return NextResponse.json({ success: true, installment: result });
    }

    // Create a new EMI agreement
    const {
      customerId,
      productId,
      serialNumber,
      totalPrice,
      downPayment,
      tenureMonths = 6,
    } = body;

    const financedAmount = Math.max(0, Number(totalPrice) - Number(downPayment));
    const monthlyPayment = Math.round(financedAmount / Math.max(1, Number(tenureMonths)));

    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const accountNumber = `EMI${dateStr}${randomSuffix}`;

    const installmentsData = Array.from({ length: Number(tenureMonths) }).map((_, idx) => {
      const dueDate = new Date();
      dueDate.setMonth(dueDate.getMonth() + (idx + 1));
      return {
        installmentNo: idx + 1,
        dueDate,
        amount: monthlyPayment,
        status: 'PENDING',
      };
    });

    const emiAccount = await prisma.emiAccount.create({
      data: {
        accountNumber,
        customerId,
        productId,
        serialNumber,
        totalPrice: Number(totalPrice),
        downPayment: Number(downPayment),
        financedAmount,
        tenureMonths: Number(tenureMonths),
        monthlyPayment,
        status: 'ACTIVE',
        installments: {
          create: installmentsData,
        },
      },
      include: { installments: true },
    });

    await recordAuditLog({
      userId: session.id,
      userRole: session.role,
      action: 'EMI_ACCOUNT_CREATED',
      entity: 'EmiAccount',
      entityId: emiAccount.id,
      newData: { accountNumber, totalPrice, downPayment, financedAmount, tenureMonths },
    });

    return NextResponse.json({ success: true, emiAccount });
  } catch (error: any) {
    console.error('EMI action error:', error);
    return NextResponse.json({ error: error?.message || 'Failed to process EMI request' }, { status: 500 });
  }
}
