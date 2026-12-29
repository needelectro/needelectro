import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAdminAuth, recordAuditLog } from '@/lib/apiAuth';
import { hasPermission } from '@/lib/permissions';
import { assertNoActiveSystemReset } from '@/lib/systemReset/lock';
import { round2 } from '@/lib/purchases/purchaseEngine';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const auth = requireAdminAuth(req, 'purchases:read');
    if (!auth.authorized) return auth.response!;
    const session = auth.session!;
    const canSeeFinance = hasPermission(session, 'suppliers:finance');

    const { searchParams } = new URL(req.url);
    const search = (searchParams.get('search') || '').trim();
    const activeOnly = searchParams.get('activeOnly') !== 'false';

    const where: any = {};
    if (activeOnly) where.isActive = true;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { companyName: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
      ];
    }

    const suppliers = await prisma.supplier.findMany({
      where,
      orderBy: [{ name: 'asc' }],
      include: {
        _count: { select: { purchases: true } },
      },
    });

    const sanitized = suppliers.map((s: any) => ({
      id: s.id,
      code: s.code,
      name: s.name,
      companyName: s.companyName,
      contactPerson: s.contactPerson,
      phone: s.phone,
      email: s.email,
      address: s.address,
      taxId: s.taxId,
      notes: s.notes,
      isActive: s.isActive,
      purchaseCount: s._count?.purchases || 0,
      ...(canSeeFinance
        ? {
            openingBalance: s.openingBalance,
            totalPurchased: s.totalPurchased,
            totalPaid: s.totalPaid,
            balanceDue: s.balanceDue,
          }
        : {}),
      createdAt: s.createdAt,
    }));

    return NextResponse.json({
      success: true,
      canSeeFinance,
      suppliers: sanitized,
    });
  } catch (error: any) {
    console.error('List suppliers error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load suppliers.' },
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
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    if (!name || !phone) {
      return NextResponse.json(
        { success: false, error: 'Supplier name and phone number are required.' },
        { status: 400 }
      );
    }

    const openingBalance = round2(Math.max(0, Number(body.openingBalance || 0)));
    const code = `SUP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const supplier = await prisma.$transaction(async (tx: any) => {
      const created = await tx.supplier.create({
        data: {
          code,
          name,
          companyName: body.companyName?.trim() || null,
          contactPerson: body.contactPerson?.trim() || null,
          phone,
          email: body.email?.trim() || null,
          address: body.address?.trim() || null,
          taxId: body.taxId?.trim() || null,
          openingBalance,
          balanceDue: openingBalance,
          notes: body.notes?.trim() || null,
          isActive: true,
        },
      });

      if (openingBalance > 0) {
        await tx.supplierLedgerEntry.create({
          data: {
            supplierId: created.id,
            entryType: 'OPENING_BALANCE',
            referenceNumber: `${code}-OPEN`,
            debit: 0,
            credit: openingBalance,
            runningBalance: openingBalance,
            notes: 'Opening payable balance',
            actorId: session.id,
          },
        });
      }

      return created;
    });

    await recordAuditLog({
      userId: session.id,
      userRole: session.role,
      action: 'SUPPLIER_CREATED',
      entity: 'Supplier',
      entityId: supplier.id,
      newData: { code: supplier.code, name: supplier.name, phone: supplier.phone, openingBalance },
    });

    return NextResponse.json({ success: true, supplier }, { status: 201 });
  } catch (error: any) {
    console.error('Create supplier error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to create supplier.' },
      { status: 500 }
    );
  }
}
