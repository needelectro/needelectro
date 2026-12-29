import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireAdminAuth, recordAuditLog } from "@/lib/apiAuth";
import { assertNoActiveSystemReset } from "@/lib/systemReset/lock";

export async function GET(req: NextRequest) {
  try {
    const auth = requireAdminAuth(req, 'customers:read');
    if (!auth.authorized) return auth.response!;

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10)));
    const search = searchParams.get('search')?.trim() || '';
    const status = searchParams.get('status')?.trim() || '';

    const where: any = {};
    if (search) {
      where.OR = [
        { user: { name: { contains: search, mode: 'insensitive' } } },
        { user: { email: { contains: search, mode: 'insensitive' } } },
        { user: { phone: { contains: search, mode: 'insensitive' } } },
      ];
    }
    if (status && status !== 'ALL') {
      where.user = { ...(where.user || {}), status };
    }

    const [total, customers] = await Promise.all([
      prisma.customerProfile.count({ where }),
      prisma.customerProfile.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              status: true,
              createdAt: true,
            },
          },
          orders: {
            select: {
              id: true,
              orderNumber: true,
              totalAmount: true,
              paymentStatus: true,
              paymentMethod: true,
              status: true,
              createdAt: true,
            },
            orderBy: { createdAt: 'desc' },
          },
          bookings: {
            select: {
              id: true,
              bookingNumber: true,
              status: true,
              totalAmount: true,
              paymentStatus: true,
              createdAt: true,
            },
            orderBy: { createdAt: 'desc' },
          },
          emiAccounts: {
            select: {
              id: true,
              accountNumber: true,
              financedAmount: true,
              status: true,
            },
          },
          addresses: true,
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const transformed = customers.map((c: any) => {
      const totalOrderSpent = c.orders.reduce((sum: number, o: any) => sum + (o.totalAmount || 0), 0);
      const totalServiceSpent = c.bookings.reduce((sum: number, b: any) => sum + (b.totalAmount || 0), 0);
      const paidOrders = c.orders
        .filter((o: any) => o.paymentStatus === 'PAID')
        .reduce((sum: number, o: any) => sum + (o.totalAmount || 0), 0);
      const dueOrders = c.orders
        .filter((o: any) => o.paymentStatus !== 'PAID' && o.status !== 'CANCELLED')
        .reduce((sum: number, o: any) => sum + (o.totalAmount || 0), 0);

      return {
        id: c.id,
        userId: c.userId,
        name: c.user?.name || "Customer",
        email: c.user?.email,
        phone: c.user?.phone || c.alternativePhone || "N/A",
        status: c.user?.status || "ACTIVE",
        totalOrders: c.orders.length,
        totalBookings: c.bookings.length,
        lifetimeSpend: totalOrderSpent + totalServiceSpent,
        totalPaid: paidOrders,
        balanceDue: dueOrders,
        orders: c.orders.slice(0, 15),
        bookings: c.bookings.slice(0, 10),
        emiAccounts: c.emiAccounts || [],
        addresses: c.addresses,
        joinedAt: c.user?.createdAt || c.createdAt,
      };
    });

    return NextResponse.json({
      success: true,
      customers: transformed,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error: any) {
    console.error("Failed to fetch customers:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const resetBlock = await assertNoActiveSystemReset();
    if (resetBlock) return resetBlock;

    const auth = requireAdminAuth(req, 'customers:write');
    if (!auth.authorized) return auth.response!;

    const body = await req.json();
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const email = String(body.email || '').trim() || `cust.${phone.replace(/[^0-9]/g, '') || Date.now()}@customer.needelectro.store`;
    const addressLine = String(body.addressLine || '').trim();

    if (!name || !phone) {
      return NextResponse.json({ success: false, error: "Name and phone number are required." }, { status: 400 });
    }

    const existing = await prisma.user.findFirst({
      where: { OR: [{ phone }, { email }] },
    });
    if (existing) {
      return NextResponse.json({ success: false, error: "A customer with this phone or email already exists." }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(`NE-${phone}-${Date.now()}`, 10);
    const created = await prisma.user.create({
      data: {
        name,
        phone,
        email,
        passwordHash,
        role: 'CUSTOMER',
        status: 'ACTIVE',
        customerProfile: {
          create: addressLine
            ? {
                addresses: {
                  create: {
                    label: 'Primary',
                    recipientName: name,
                    phone,
                    area: body.area || 'Moulvibazar Sadar',
                    addressLine,
                    isDefault: true,
                  },
                },
              }
            : {},
        },
      },
      include: { customerProfile: true },
    });

    await recordAuditLog({
      userId: auth.session?.id,
      userRole: auth.session?.role,
      action: 'CREATE_CUSTOMER',
      entity: 'CustomerProfile',
      entityId: created.customerProfile?.id,
      newData: { name, phone, email },
    });

    return NextResponse.json({
      success: true,
      customer: {
        id: created.customerProfile?.id,
        userId: created.id,
        name: created.name,
        phone: created.phone,
        email: created.email,
      },
    });
  } catch (error: any) {
    console.error("Failed to create customer:", error);
    return NextResponse.json({ success: false, error: error.message || "Failed to create customer" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = requireAdminAuth(req, 'customers:write');
    if (!auth.authorized) return auth.response!;

    const body = await req.json();
    const { userId, status } = body;

    if (!userId || !status) {
      return NextResponse.json({ success: false, error: "userId and status are required" }, { status: 400 });
    }

    const previousUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!previousUser) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { status },
    });

    await recordAuditLog({
      userId: auth.session?.id,
      userRole: auth.session?.role,
      action: 'UPDATE_CUSTOMER_STATUS',
      entity: 'User',
      entityId: userId,
      previousData: { status: previousUser.status },
      newData: { status: updatedUser.status },
    });

    return NextResponse.json({ success: true, user: updatedUser });
  } catch (error: any) {
    console.error("Failed to update customer status:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
