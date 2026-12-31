import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAdminAuth } from '@/lib/apiAuth';
import { hasPermission } from '@/lib/permissions';

interface CachedStats {
  data: any;
  timestamp: number;
  key: string;
}

const statsCache: Map<string, CachedStats> = new Map();
const STATS_CACHE_TTL_MS = 15000; // 15s cache per range+branch+role key

function startOfDay(d: Date): Date {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function formatDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export async function GET(req: NextRequest) {
  try {
    const auth = requireAdminAuth(req, 'dashboard:view');
    if (!auth.authorized) return auth.response!;
    const session = auth.session!;

    const { searchParams } = new URL(req.url);
    const forceRefresh = searchParams.get('force') === 'true';
    const range = searchParams.get('range') || 'all'; // 'today' | '7d' | '30d' | 'this_month' | 'all'
    const branchId = searchParams.get('branchId') || 'all';
    const activeBranchFilter = branchId && branchId !== 'all' ? branchId : null;

    // Permission flags for strict server-side data scoping
    const canOrders = hasPermission(session, 'orders:read');
    const canProducts = hasPermission(session, 'products:read');
    const canInventory = hasPermission(session, 'inventory:read');
    const canPurchases = hasPermission(session, 'purchases:read');
    const canFinance = hasPermission(session, 'finance:read');
    const canEmi = hasPermission(session, 'finance:emi');
    const canCustomers = hasPermission(session, 'customers:read');
    const canJobs = hasPermission(session, 'jobs:read');
    const canTechs = hasPermission(session, 'technicians:read');
    const canSupport = hasPermission(session, 'support:read');
    const canNotifications = hasPermission(session, 'notifications:read');

    const cacheKey = `stats_${range}_${branchId}_${session.role}`;
    const now = Date.now();
    const cached = statsCache.get(cacheKey);

    if (!forceRefresh && cached && now - cached.timestamp < STATS_CACHE_TTL_MS) {
      return NextResponse.json(cached.data);
    }

    // Date boundaries
    const nowDate = new Date();
    const todayStart = startOfDay(nowDate);
    const yesterdayStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(todayStart.getTime() - 6 * 24 * 60 * 60 * 1000);
    const firstOfMonth = new Date(todayStart.getFullYear(), todayStart.getMonth(), 1);
    const nextSevenDays = new Date(todayStart.getTime() + 7 * 24 * 60 * 60 * 1000);

    let dateFilter: Date | null = null;
    if (range === 'today') {
      dateFilter = todayStart;
    } else if (range === '7d') {
      dateFilter = new Date(now - 7 * 24 * 60 * 60 * 1000);
    } else if (range === '30d') {
      dateFilter = new Date(now - 30 * 24 * 60 * 60 * 1000);
    } else if (range === 'this_month') {
      dateFilter = firstOfMonth;
    }

    const bookingWhere: any = dateFilter ? { createdAt: { gte: dateFilter } } : {};
    const orderWhere: any = dateFilter ? { createdAt: { gte: dateFilter } } : {};
    const purchaseWhere: any = {
      ...(dateFilter ? { purchaseDate: { gte: dateFilter } } : {}),
      ...(activeBranchFilter ? { branchId: activeBranchFilter } : {}),
    };

    const [
      totalCustomers,
      activeCustomers,
      suspendedCustomers,
      totalTechnicians,
      verifiedTechnicians,
      pendingTechnicians,
      availableTechnicians,
      totalBookings,
      requestedBookings,
      assignedBookings,
      inProgressBookings,
      completedBookings,
      cancelledBookings,
      disputedBookings,
      totalOrders,
      pendingOrders,
      deliveredOrders,
      cancelledOrders,
      activeProducts,
      todayOrders,
      todayOrderAgg,
      todayBookingAgg,
      yesterdayOrderAgg,
      yesterdayBookingAgg,
      paidPayoutAgg,
      warrantyClaims,
      disputes,
      openTickets,
      bookingAgg,
      orderAgg,
      payoutAgg,
      unpaidOrderAgg,
      unpaidBookingAgg,
      paidOrderAllAgg,
      paidBookingAllAgg,
      monthOrderAgg,
      monthBookingAgg,
      monthPaidPayoutAgg,
      pendingPurchases,
      confirmedPurchasesAgg,
      monthPurchasesAgg,
      supplierPayablesAgg,
      postedPurchasePaymentsAgg,
      monthPurchasePaymentsAgg,
      manualLedgerLogs,
      emiInstallments,
      recentBookings,
      recentOrders,
      recentPurchases,
      recentMovements,
      recentCustomers,
      trendOrders,
      trendBookings,
      trendPurchases,
      branchesData,
      unreadNotifications,
    ] = await Promise.all([
      prisma.user.count({ where: { role: 'CUSTOMER' } }),
      prisma.user.count({ where: { role: 'CUSTOMER', status: 'ACTIVE' } }),
      prisma.user.count({ where: { role: 'CUSTOMER', status: { not: 'ACTIVE' } } }),
      prisma.technicianProfile.count(),
      prisma.technicianProfile.count({ where: { verificationStatus: 'VERIFIED' } }),
      prisma.technicianProfile.count({ where: { verificationStatus: { in: ['PENDING', 'UNDER_REVIEW'] } } }),
      prisma.technicianProfile.count({ where: { verificationStatus: 'VERIFIED', availableStatus: 'AVAILABLE' } }),
      prisma.booking.count({ where: bookingWhere }),
      prisma.booking.count({ where: { ...bookingWhere, status: { in: ['REQUESTED', 'MATCHING', 'PENDING'] } } }),
      prisma.booking.count({ where: { ...bookingWhere, status: 'ASSIGNED' } }),
      prisma.booking.count({
        where: { ...bookingWhere, status: { in: ['ACCEPTED', 'ON_THE_WAY', 'ARRIVED', 'IN_PROGRESS', 'WORK_STARTED'] } },
      }),
      prisma.booking.count({ where: { ...bookingWhere, status: { in: ['COMPLETED', 'WORK_COMPLETED'] } } }),
      prisma.booking.count({ where: { ...bookingWhere, status: 'CANCELLED' } }),
      prisma.booking.count({ where: { ...bookingWhere, status: 'DISPUTED' } }),
      prisma.order.count({ where: orderWhere }),
      prisma.order.count({
        where: { ...orderWhere, status: { in: ['PLACED', 'PAYMENT_CONFIRMED', 'PENDING', 'PROCESSING', 'CONFIRMED'] } },
      }),
      prisma.order.count({ where: { ...orderWhere, status: 'DELIVERED' } }),
      prisma.order.count({ where: { ...orderWhere, status: 'CANCELLED' } }),
      prisma.product.findMany({
        where: { isActive: true },
        select: {
          id: true,
          stock: true,
          price: true,
          costPrice: true,
          discountPrice: true,
          category: { select: { id: true, name: true } },
          warehouseStocks: activeBranchFilter
            ? {
                where: { warehouse: { branchId: activeBranchFilter } },
                select: { quantity: true },
              }
            : false,
        },
      }),
      prisma.order.count({ where: { createdAt: { gte: todayStart } } }),
      prisma.order.aggregate({
        where: { createdAt: { gte: todayStart }, status: { not: 'CANCELLED' } },
        _sum: { totalAmount: true },
      }),
      prisma.booking.aggregate({
        where: { createdAt: { gte: todayStart }, status: { in: ['COMPLETED', 'CLOSED', 'WORK_COMPLETED', 'PAID'] } },
        _sum: { totalAmount: true },
      }),
      prisma.order.aggregate({
        where: { createdAt: { gte: yesterdayStart, lt: todayStart }, status: { not: 'CANCELLED' } },
        _sum: { totalAmount: true },
      }),
      prisma.booking.aggregate({
        where: {
          createdAt: { gte: yesterdayStart, lt: todayStart },
          status: { in: ['COMPLETED', 'CLOSED', 'WORK_COMPLETED', 'PAID'] },
        },
        _sum: { totalAmount: true },
      }),
      prisma.payoutRequest
        .aggregate({
          where: { status: 'PAID', ...(dateFilter ? { createdAt: { gte: dateFilter } } : {}) },
          _sum: { amount: true },
        })
        .catch(() => ({ _sum: { amount: 0 } })),
      prisma.warrantyClaim.count({ where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } } }).catch(() => 0),
      prisma.dispute.count({ where: { status: 'OPEN' } }).catch(() => 0),
      prisma.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }).catch(() => 0),
      prisma.booking.aggregate({
        where: { ...bookingWhere, status: { in: ['COMPLETED', 'CLOSED', 'WORK_COMPLETED', 'PAID'] } },
        _sum: { totalAmount: true },
      }),
      prisma.order.aggregate({
        where: { ...orderWhere, status: { notIn: ['CANCELLED', 'REFUNDED'] } },
        _sum: { totalAmount: true },
      }),
      prisma.payoutRequest
        .aggregate({
          where: { status: 'PENDING' },
          _sum: { amount: true },
        })
        .catch(() => ({ _sum: { amount: 0 } })),
      prisma.order.aggregate({
        where: { paymentStatus: 'PENDING', status: { notIn: ['CANCELLED', 'REFUNDED'] } },
        _sum: { totalAmount: true },
        _count: { id: true },
      }),
      prisma.booking.aggregate({
        where: { paymentStatus: 'PENDING', status: { notIn: ['CANCELLED', 'REFUNDED'] } },
        _sum: { totalAmount: true },
      }),
      prisma.order.aggregate({
        where: { paymentStatus: 'PAID', status: { notIn: ['CANCELLED', 'REFUNDED'] } },
        _sum: { totalAmount: true },
      }),
      prisma.booking.aggregate({
        where: { paymentStatus: 'PAID', status: { notIn: ['CANCELLED', 'REFUNDED'] } },
        _sum: { totalAmount: true },
      }),
      prisma.order.aggregate({
        where: { createdAt: { gte: firstOfMonth }, status: { notIn: ['CANCELLED', 'REFUNDED'] } },
        _sum: { totalAmount: true },
      }),
      prisma.booking.aggregate({
        where: {
          createdAt: { gte: firstOfMonth },
          status: { in: ['COMPLETED', 'CLOSED', 'WORK_COMPLETED', 'PAID'] },
        },
        _sum: { totalAmount: true },
      }),
      prisma.payoutRequest
        .aggregate({
          where: { status: 'PAID', createdAt: { gte: firstOfMonth } },
          _sum: { amount: true },
        })
        .catch(() => ({ _sum: { amount: 0 } })),
      prisma.purchase
        .count({
          where: {
            status: { in: ['DRAFT', 'PENDING'] },
            ...(activeBranchFilter ? { branchId: activeBranchFilter } : {}),
          },
        })
        .catch(() => 0),
      prisma.purchase
        .aggregate({
          where: { ...purchaseWhere, status: 'CONFIRMED' },
          _sum: { totalAmount: true },
          _count: { id: true },
        })
        .catch(() => ({ _sum: { totalAmount: 0 }, _count: { id: 0 } })),
      prisma.purchase
        .aggregate({
          where: {
            status: 'CONFIRMED',
            purchaseDate: { gte: firstOfMonth },
            ...(activeBranchFilter ? { branchId: activeBranchFilter } : {}),
          },
          _sum: { totalAmount: true },
        })
        .catch(() => ({ _sum: { totalAmount: 0 } })),
      prisma.supplier
        .aggregate({
          where: { isActive: true },
          _sum: { balanceDue: true },
        })
        .catch(() => ({ _sum: { balanceDue: 0 } })),
      prisma.purchasePayment
        .aggregate({
          where: { status: 'POSTED' },
          _sum: { amount: true },
        })
        .catch(() => ({ _sum: { amount: 0 } })),
      prisma.purchasePayment
        .aggregate({
          where: { status: 'POSTED', paymentDate: { gte: firstOfMonth } },
          _sum: { amount: true },
        })
        .catch(() => ({ _sum: { amount: 0 } })),
      prisma.auditLog
        .findMany({
          where: { entity: 'ACCOUNTING_LEDGER' },
          select: { newData: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 250,
        })
        .catch(() => []),
      prisma.emiInstallment
        .findMany({
          where: {
            emiAccount: { status: 'ACTIVE' },
          },
          select: { amount: true, paidAmount: true, status: true, dueDate: true },
        })
        .catch(() => []),
      canJobs
        ? prisma.booking.findMany({
            take: 6,
            orderBy: { createdAt: 'desc' },
            include: {
              service: { select: { name: true } },
              customer: { include: { user: { select: { name: true, phone: true } } } },
              technician: { include: { user: { select: { name: true, phone: true } } } },
            },
          })
        : Promise.resolve([]),
      canOrders
        ? prisma.order.findMany({
            take: 6,
            orderBy: { createdAt: 'desc' },
            include: {
              customer: { include: { user: { select: { name: true, phone: true } } } },
              items: true,
            },
          })
        : Promise.resolve([]),
      canPurchases
        ? prisma.purchase
            .findMany({
              where: activeBranchFilter ? { branchId: activeBranchFilter } : {},
              take: 5,
              orderBy: { createdAt: 'desc' },
              include: { supplier: { select: { name: true } } },
            })
            .catch(() => [])
        : Promise.resolve([]),
      canInventory
        ? prisma.stockMovement
            .findMany({
              take: 5,
              orderBy: { createdAt: 'desc' },
              include: { product: { select: { name: true, sku: true } } },
            })
            .catch(() => [])
        : Promise.resolve([]),
      canCustomers
        ? prisma.user
            .findMany({
              where: { role: 'CUSTOMER' },
              take: 4,
              orderBy: { createdAt: 'desc' },
              select: { id: true, name: true, phone: true, email: true, createdAt: true },
            })
            .catch(() => [])
        : Promise.resolve([]),
      prisma.order.findMany({
        where: { createdAt: { gte: sevenDaysAgo }, status: { notIn: ['CANCELLED', 'REFUNDED'] } },
        select: { totalAmount: true, createdAt: true },
      }),
      prisma.booking.findMany({
        where: {
          createdAt: { gte: sevenDaysAgo },
          status: { in: ['COMPLETED', 'CLOSED', 'WORK_COMPLETED', 'PAID'] },
        },
        select: { totalAmount: true, createdAt: true },
      }),
      prisma.purchase
        .findMany({
          where: {
            purchaseDate: { gte: sevenDaysAgo },
            status: 'CONFIRMED',
            ...(activeBranchFilter ? { branchId: activeBranchFilter } : {}),
          },
          select: { totalAmount: true, purchaseDate: true },
        })
        .catch(() => []),
      prisma.branch
        .findMany({
          where: { isActive: true },
          orderBy: [{ isHeadquarters: 'desc' }, { name: 'asc' }],
          select: {
            id: true,
            name: true,
            district: true,
            isHeadquarters: true,
            _count: { select: { warehouses: true, purchases: true } },
          },
        })
        .catch(() => []),
      canNotifications
        ? prisma.notification.count({ where: { read: false } }).catch(() => 0)
        : Promise.resolve(0),
    ]);

    // Inventory & Category Distribution (from active products — respecting branch warehouse stock when filtered)
    let totalProducts = activeProducts.length;
    let availableStock = 0;
    let lowStockProducts = 0;
    let outOfStockProducts = 0;
    let stockValuation = 0;
    let stockRetailValuation = 0;

    const categoryMap = new Map<string, { name: string; skuCount: number; stockUnits: number; valuation: number }>();

    for (const p of activeProducts as any[]) {
      const effectiveStock = activeBranchFilter
        ? (p.warehouseStocks || []).reduce((s: number, ws: any) => s + Math.max(0, ws.quantity || 0), 0)
        : Math.max(0, p.stock || 0);

      if (effectiveStock > 0) availableStock += effectiveStock;
      if (effectiveStock <= 0) {
        outOfStockProducts += 1;
      } else if (effectiveStock <= 5) {
        lowStockProducts += 1;
      }

      const unitCost = p.costPrice != null && p.costPrice > 0 ? p.costPrice : p.price;
      const retailUnit = p.discountPrice != null && p.discountPrice > 0 ? p.discountPrice : p.price;
      const val = unitCost * effectiveStock;
      stockValuation += val;
      stockRetailValuation += retailUnit * effectiveStock;

      const catName = p.category?.name || 'Uncategorized';
      const existing = categoryMap.get(catName) || { name: catName, skuCount: 0, stockUnits: 0, valuation: 0 };
      existing.skuCount += 1;
      existing.stockUnits += effectiveStock;
      existing.valuation += val;
      categoryMap.set(catName, existing);
    }

    const categoryDistribution = Array.from(categoryMap.values())
      .sort((a, b) => b.valuation - a.valuation)
      .slice(0, 6);

    // Manual accounting ledger totals (all-time, range-filtered, and this month)
    let manualIncomeAll = 0;
    let manualExpenseAll = 0;
    let manualExpenseRange = 0;
    let manualIncomeMonth = 0;
    let manualExpenseMonth = 0;

    for (const log of manualLedgerLogs as any[]) {
      try {
        const parsed = JSON.parse(log.newData || '{}');
        const amt = Number(parsed.amount || 0);
        if (amt <= 0) continue;
        const entryType = String(parsed.entryType || 'INCOME').toUpperCase();
        const isOut = entryType === 'EXPENSE' || entryType === 'SUPPLIER_PAYMENT';
        const created = new Date(log.createdAt);

        if (isOut) {
          manualExpenseAll += amt;
          if (!dateFilter || created >= dateFilter) manualExpenseRange += amt;
          if (created >= firstOfMonth) manualExpenseMonth += amt;
        } else {
          manualIncomeAll += amt;
          if (created >= firstOfMonth) manualIncomeMonth += amt;
        }
      } catch {}
    }

    // EMI receivables & overdue counts
    let emiOutstanding = 0;
    let emiPaidAll = 0;
    let overdueEmiCount = 0;
    let dueEmiCount = 0;

    for (const inst of emiInstallments as any[]) {
      const amt = Number(inst.amount || 0);
      const paid = Number(inst.paidAmount || 0);
      if (inst.status === 'PAID') {
        emiPaidAll += paid > 0 ? paid : amt;
      } else if (inst.status !== 'WAIVED') {
        emiOutstanding += Math.max(0, amt - paid);
        const dueDate = new Date(inst.dueDate);
        if (inst.status === 'OVERDUE' || dueDate < todayStart) {
          overdueEmiCount += 1;
        } else if (dueDate <= nextSevenDays) {
          dueEmiCount += 1;
        }
      }
    }

    // Financial calculations (strictly from real database values)
    const serviceRevenue = Number(bookingAgg._sum.totalAmount || 0);
    const productRevenue = Number(orderAgg._sum.totalAmount || 0);
    const totalRevenue = serviceRevenue + productRevenue;
    const todaySales = Number(todayOrderAgg._sum.totalAmount || 0) + Number(todayBookingAgg._sum.totalAmount || 0);
    const yesterdaySales =
      Number(yesterdayOrderAgg._sum.totalAmount || 0) + Number(yesterdayBookingAgg._sum.totalAmount || 0);

    const todaySalesDeltaPercent =
      yesterdaySales > 0 ? Math.round(((todaySales - yesterdaySales) / yesterdaySales) * 100) : null;

    const technicianCommissions = Math.round(serviceRevenue * 0.85);
    const platformCommissions = Math.round(serviceRevenue * 0.15);
    const pendingPayoutLiabilities = Number(payoutAgg?._sum?.amount || 0);

    const paidPayoutsRange = Number(paidPayoutAgg?._sum?.amount || 0);
    const totalExpenses = paidPayoutsRange + manualExpenseRange;

    const unpaidOrdersAmount = Number(unpaidOrderAgg?._sum?.totalAmount || 0);
    const unpaidOrdersCount = Number(unpaidOrderAgg?._count?.id || 0);
    const unpaidBookingsAmount = Number(unpaidBookingAgg?._sum?.totalAmount || 0);
    const customerOutstanding = Math.round(unpaidOrdersAmount + unpaidBookingsAmount + emiOutstanding);

    const supplierPayables = Math.round(Number(supplierPayablesAgg?._sum?.balanceDue || 0));

    // Real Cash Position: all confirmed inflows minus confirmed outflows
    const cashInflows =
      Number(paidOrderAllAgg?._sum?.totalAmount || 0) +
      Number(paidBookingAllAgg?._sum?.totalAmount || 0) +
      emiPaidAll +
      manualIncomeAll;
    const cashOutflows =
      Number(postedPurchasePaymentsAgg?._sum?.amount || 0) +
      paidPayoutsRange +
      manualExpenseAll;
    const cashPosition = Math.round(cashInflows - cashOutflows);

    // Monthly Net Profit: this month's sales + service revenue + manual income minus monthly expenses, payouts & purchase disbursements
    const monthlyRevenue =
      Number(monthOrderAgg?._sum?.totalAmount || 0) +
      Number(monthBookingAgg?._sum?.totalAmount || 0) +
      manualIncomeMonth;
    const monthlyPurchaseCost = Number(monthPurchasesAgg?._sum?.totalAmount || 0);
    const monthlyPurchasePaid = Number(monthPurchasePaymentsAgg?._sum?.amount || 0);
    const monthlyExpenses = Number(monthPaidPayoutAgg?._sum?.amount || 0) + manualExpenseMonth;
    const monthlyNetProfit = Math.round(monthlyRevenue - monthlyExpenses - monthlyPurchasePaid);

    // 7-day sales & purchase trend
    const trendBuckets: Array<{ dateKey: string; label: string; sales: number; purchases: number; orders: number }> = [];
    const trendLookup = new Map<string, { dateKey: string; label: string; sales: number; purchases: number; orders: number }>();

    for (let i = 6; i >= 0; i--) {
      const d = new Date(todayStart.getTime() - i * 24 * 60 * 60 * 1000);
      const key = formatDayKey(d);
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      const bucket = { dateKey: key, label, sales: 0, purchases: 0, orders: 0 };
      trendBuckets.push(bucket);
      trendLookup.set(key, bucket);
    }

    for (const o of trendOrders) {
      const key = formatDayKey(new Date(o.createdAt));
      const b = trendLookup.get(key);
      if (b) {
        b.sales += Number(o.totalAmount || 0);
        b.orders += 1;
      }
    }
    for (const bk of trendBookings) {
      const key = formatDayKey(new Date(bk.createdAt));
      const b = trendLookup.get(key);
      if (b) {
        b.sales += Number(bk.totalAmount || 0);
      }
    }
    for (const pu of trendPurchases as any[]) {
      const key = formatDayKey(new Date(pu.purchaseDate));
      const b = trendLookup.get(key);
      if (b) {
        b.purchases += Number(pu.totalAmount || 0);
      }
    }

    // Unified permission-filtered Recent Activities timeline
    const recentActivities: Array<{
      id: string;
      type: 'SALE' | 'PURCHASE' | 'STOCK' | 'CUSTOMER' | 'SERVICE';
      title: string;
      subtitle: string;
      amount?: number;
      status?: string;
      href: string;
      timestamp: string;
    }> = [];

    if (canOrders) {
      for (const o of (recentOrders as any[]).slice(0, 5)) {
        recentActivities.push({
          id: `sale-${o.id}`,
          type: 'SALE',
          title: `Order #${o.orderNumber}`,
          subtitle: `${o.customer?.user?.name || 'Walk-in Customer'} · ${(o.paymentMethod || 'CASH').replace(/_/g, ' ')}`,
          amount: Number(o.totalAmount || 0),
          status: o.status,
          href: `/admin/orders?search=${encodeURIComponent(o.orderNumber)}`,
          timestamp: new Date(o.createdAt).toISOString(),
        });
      }
    }

    if (canPurchases) {
      for (const pu of (recentPurchases as any[]).slice(0, 4)) {
        recentActivities.push({
          id: `purchase-${pu.id}`,
          type: 'PURCHASE',
          title: `Purchase #${pu.purchaseNumber}`,
          subtitle: `${pu.supplier?.name || 'Supplier'} · ${pu.paymentStatus?.replace(/_/g, ' ')}`,
          amount: Number(pu.totalAmount || 0),
          status: pu.status,
          href: '/admin/purchases?tab=history',
          timestamp: new Date(pu.createdAt).toISOString(),
        });
      }
    }

    if (canInventory) {
      for (const mv of (recentMovements as any[]).slice(0, 4)) {
        const sign = mv.changeQty > 0 ? `+${mv.changeQty}` : `${mv.changeQty}`;
        recentActivities.push({
          id: `stock-${mv.id}`,
          type: 'STOCK',
          title: `${mv.product?.name || 'Product'} (${sign} units)`,
          subtitle: `${mv.reason?.replace(/_/g, ' ')} · Stock: ${mv.previousStock} → ${mv.newStock}`,
          status: mv.reason,
          href: '/admin/inventory',
          timestamp: new Date(mv.createdAt).toISOString(),
        });
      }
    }

    if (canJobs) {
      for (const bk of (recentBookings as any[]).slice(0, 4)) {
        recentActivities.push({
          id: `service-${bk.id}`,
          type: 'SERVICE',
          title: bk.service?.name || `Job #${bk.bookingNumber}`,
          subtitle: `${bk.customer?.user?.name || 'Customer'} · #${bk.bookingNumber}`,
          amount: Number(bk.totalAmount || 0) || undefined,
          status: bk.status,
          href: `/admin/jobs?search=${encodeURIComponent(bk.bookingNumber)}`,
          timestamp: new Date(bk.createdAt).toISOString(),
        });
      }
    }

    if (canCustomers) {
      for (const cu of (recentCustomers as any[]).slice(0, 3)) {
        recentActivities.push({
          id: `cust-${cu.id}`,
          type: 'CUSTOMER',
          title: `New Customer: ${cu.name}`,
          subtitle: cu.phone || cu.email || 'Registered account',
          status: 'NEW',
          href: `/admin/customers?search=${encodeURIComponent(cu.phone || cu.email || cu.name)}`,
          timestamp: new Date(cu.createdAt).toISOString(),
        });
      }
    }

    recentActivities.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    // Build permission-scoped stats object (unauthorized financial/inventory fields zeroed/omitted safely)
    const stats = {
      totalCustomers: canCustomers ? totalCustomers : 0,
      activeCustomers: canCustomers ? activeCustomers : 0,
      suspendedCustomers: canCustomers ? suspendedCustomers : 0,
      totalTechnicians: canTechs ? totalTechnicians : 0,
      verifiedTechnicians: canTechs ? verifiedTechnicians : 0,
      activeTechnicians: canTechs ? availableTechnicians : 0,
      pendingTechnicians: canTechs ? pendingTechnicians : 0,
      availableTechnicians: canTechs ? availableTechnicians : 0,
      totalBookings: canJobs ? totalBookings : 0,
      requestedBookings: canJobs ? requestedBookings : 0,
      activeJobs: canJobs ? inProgressBookings + assignedBookings : 0,
      assignedBookings: canJobs ? assignedBookings : 0,
      inProgressBookings: canJobs ? inProgressBookings : 0,
      completedJobs: canJobs ? completedBookings : 0,
      cancelledBookings: canJobs ? cancelledBookings : 0,
      disputedBookings: canJobs ? disputedBookings : 0,
      totalOrders: canOrders ? totalOrders : 0,
      todayOrders: canOrders ? todayOrders : 0,
      todaySales: canOrders || canFinance ? todaySales : 0,
      todaySalesDeltaPercent: canOrders || canFinance ? todaySalesDeltaPercent : null,
      pendingOrders: canOrders ? pendingOrders : 0,
      unpaidOrdersCount: canOrders || canFinance ? unpaidOrdersCount : 0,
      deliveredOrders: canOrders ? deliveredOrders : 0,
      cancelledOrders: canOrders ? cancelledOrders : 0,
      totalProducts: canProducts || canInventory ? totalProducts : 0,
      availableStock: canInventory || canProducts ? availableStock : 0,
      lowStockProducts: canInventory || canProducts ? lowStockProducts : 0,
      outOfStockProducts: canInventory || canProducts ? outOfStockProducts : 0,
      stockValuation: canInventory || canFinance ? Math.round(stockValuation) : 0,
      stockRetailValuation: canInventory || canFinance ? Math.round(stockRetailValuation) : 0,
      pendingPurchases: canPurchases ? pendingPurchases : 0,
      totalPurchasesAmount: canPurchases || canFinance ? Math.round(Number(confirmedPurchasesAgg?._sum?.totalAmount || 0)) : 0,
      totalPurchasesCount: canPurchases ? Number(confirmedPurchasesAgg?._count?.id || 0) : 0,
      warrantyClaims: canOrders ? warrantyClaims : 0,
      disputes: canJobs || canSupport ? disputes : 0,
      openTickets: canSupport ? openTickets : 0,
      unreadNotifications: canNotifications ? unreadNotifications : 0,
      overdueEmiCount: canEmi ? overdueEmiCount : 0,
      dueEmiCount: canEmi ? dueEmiCount : 0,
      emiOutstanding: canEmi || canFinance ? Math.round(emiOutstanding) : 0,
      customerOutstanding: canFinance || canOrders ? customerOutstanding : 0,
      supplierPayables: canFinance || canPurchases ? supplierPayables : 0,
      cashPosition: canFinance ? cashPosition : 0,
      monthlyRevenue: canFinance ? Math.round(monthlyRevenue) : 0,
      monthlyExpenses: canFinance ? Math.round(monthlyExpenses) : 0,
      monthlyPurchaseCost: canFinance || canPurchases ? Math.round(monthlyPurchaseCost) : 0,
      monthlyNetProfit: canFinance ? monthlyNetProfit : 0,
      serviceRevenue: canFinance ? serviceRevenue : 0,
      productRevenue: canFinance ? productRevenue : 0,
      totalRevenue: canFinance ? totalRevenue : 0,
      totalExpenses: canFinance ? Math.round(totalExpenses) : 0,
      technicianCommissions: canFinance ? technicianCommissions : 0,
      platformCommissions: canFinance ? platformCommissions : 0,
      pendingPayoutLiabilities: canFinance ? pendingPayoutLiabilities : 0,
    };

    const payload = {
      success: true,
      range,
      branchId,
      stats,
      salesTrend: canOrders || canFinance || canPurchases ? trendBuckets : [],
      categoryDistribution: canInventory || canProducts ? categoryDistribution : [],
      branchPerformance: branchesData.map((b: any) => ({
        id: b.id,
        name: b.name,
        district: b.district,
        isHeadquarters: b.isHeadquarters,
        warehouseCount: b._count?.warehouses || 0,
        purchaseCount: b._count?.purchases || 0,
      })),
      recentActivities: recentActivities.slice(0, 14),
      recentBookings,
      recentOrders,
    };

    statsCache.set(cacheKey, { data: payload, timestamp: now, key: cacheKey });
    return NextResponse.json(payload);
  } catch (error) {
    console.error('Admin stats error:', error);
    return NextResponse.json({
      success: true,
      range: 'all',
      branchId: 'all',
      stats: {
        totalCustomers: 0,
        activeCustomers: 0,
        suspendedCustomers: 0,
        totalTechnicians: 0,
        verifiedTechnicians: 0,
        activeTechnicians: 0,
        pendingTechnicians: 0,
        availableTechnicians: 0,
        totalBookings: 0,
        requestedBookings: 0,
        activeJobs: 0,
        assignedBookings: 0,
        inProgressBookings: 0,
        completedJobs: 0,
        cancelledBookings: 0,
        disputedBookings: 0,
        totalOrders: 0,
        todayOrders: 0,
        todaySales: 0,
        todaySalesDeltaPercent: null,
        pendingOrders: 0,
        unpaidOrdersCount: 0,
        deliveredOrders: 0,
        cancelledOrders: 0,
        totalProducts: 0,
        availableStock: 0,
        lowStockProducts: 0,
        outOfStockProducts: 0,
        stockValuation: 0,
        stockRetailValuation: 0,
        pendingPurchases: 0,
        totalPurchasesAmount: 0,
        totalPurchasesCount: 0,
        warrantyClaims: 0,
        disputes: 0,
        openTickets: 0,
        unreadNotifications: 0,
        overdueEmiCount: 0,
        dueEmiCount: 0,
        emiOutstanding: 0,
        customerOutstanding: 0,
        supplierPayables: 0,
        cashPosition: 0,
        monthlyRevenue: 0,
        monthlyExpenses: 0,
        monthlyPurchaseCost: 0,
        monthlyNetProfit: 0,
        serviceRevenue: 0,
        productRevenue: 0,
        totalRevenue: 0,
        totalExpenses: 0,
        technicianCommissions: 0,
        platformCommissions: 0,
        pendingPayoutLiabilities: 0,
      },
      salesTrend: [],
      categoryDistribution: [],
      branchPerformance: [],
      recentActivities: [],
      recentBookings: [],
      recentOrders: [],
    });
  }
}
