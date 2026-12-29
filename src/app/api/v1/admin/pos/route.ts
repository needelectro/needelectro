import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/db';
import { requireAdminAuth } from '@/lib/apiAuth';
import { hasPermission } from '@/lib/permissions';
import { assertNoActiveSystemReset } from '@/lib/systemReset/lock';

const SUPPORTED_PAYMENT_METHODS = [
  'CASH',
  'BKASH',
  'NAGAD',
  'ROCKET',
  'BANK_TRANSFER',
  'CARD',
  'EMI',
  'MIXED',
] as const;

type PosPaymentMethod = (typeof SUPPORTED_PAYMENT_METHODS)[number];

const WALK_IN_EMAIL = 'walkin@needelectro.store';

async function getOrCreateWalkInCustomer(tx: any) {
  let user = await tx.user.findUnique({
    where: { email: WALK_IN_EMAIL },
    include: { customerProfile: true },
  });

  if (!user) {
    const passwordHash = await bcrypt.hash(`WALKIN-${Date.now()}-${Math.random()}`, 10);
    user = await tx.user.create({
      data: {
        name: 'Walk-in Customer',
        email: WALK_IN_EMAIL,
        phone: '01700000000',
        passwordHash,
        role: 'CUSTOMER',
        status: 'ACTIVE',
        customerProfile: { create: {} },
      },
      include: { customerProfile: true },
    });
  } else if (!user.customerProfile) {
    const cp = await tx.customerProfile.create({ data: { userId: user.id } });
    return { user, customerProfile: cp };
  }

  return { user, customerProfile: user.customerProfile };
}

export async function GET(req: NextRequest) {
  try {
    const auth = requireAdminAuth(req, 'pos:access');
    if (!auth.authorized) return auth.response!;

    const { searchParams } = new URL(req.url);
    const mode = searchParams.get('mode') || 'catalog';
    const q = (searchParams.get('q') || '').trim();
    const category = searchParams.get('category') || 'all';
    const inStockOnly = searchParams.get('inStockOnly') === 'true';

    if (mode === 'customers') {
      const where: any = {};
      if (q) {
        where.OR = [
          { user: { name: { contains: q, mode: 'insensitive' } } },
          { user: { phone: { contains: q, mode: 'insensitive' } } },
          { user: { email: { contains: q, mode: 'insensitive' } } },
        ];
      }

      const customers = await prisma.customerProfile.findMany({
        where,
        take: 25,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, name: true, phone: true, email: true } },
        },
      });

      return NextResponse.json({
        success: true,
        customers: customers.map((c: any) => ({
          id: c.id,
          userId: c.userId,
          name: c.user?.name || 'Customer',
          phone: c.user?.phone || c.alternativePhone || '',
          email: c.user?.email || '',
        })),
      });
    }

    // Default: fast lean catalog lookup for POS
    const where: any = { isActive: true };
    if (inStockOnly) {
      where.stock = { gt: 0 };
    }
    if (category && category !== 'all') {
      where.category = { slug: category };
    }
    if (q) {
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { sku: { contains: q, mode: 'insensitive' } },
        { barcode: { contains: q, mode: 'insensitive' } },
        { shortDescription: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [products, categories, totalCount, inStockCount, categoryTotals, categoryInStock] = await Promise.all([
      prisma.product.findMany({
        where,
        take: 60,
        orderBy: [{ stock: 'desc' }, { name: 'asc' }],
        select: {
          id: true,
          name: true,
          sku: true,
          price: true,
          discountPrice: true,
          stock: true,
          condition: true,
          images: true,
          warrantyPeriodMonths: true,
          category: { select: { id: true, name: true, slug: true } },
          brand: { select: { name: true } },
        },
      }),
      prisma.productCategory.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
        select: { id: true, name: true, slug: true },
      }),
      prisma.product.count({ where: { isActive: true } }),
      prisma.product.count({ where: { isActive: true, stock: { gt: 0 } } }),
      prisma.product.groupBy({
        by: ['categoryId'],
        where: { isActive: true },
        _count: { id: true },
      }),
      prisma.product.groupBy({
        by: ['categoryId'],
        where: { isActive: true, stock: { gt: 0 } },
        _count: { id: true },
      }),
    ]);

    const categoryTotalMap = new Map<string, number>();
    categoryTotals.forEach((row: any) => categoryTotalMap.set(row.categoryId, row._count?.id || 0));
    const categoryStockMap = new Map<string, number>();
    categoryInStock.forEach((row: any) => categoryStockMap.set(row.categoryId, row._count?.id || 0));

    return NextResponse.json({
      success: true,
      products: products.map((p: any) => ({
        ...p,
        thumbnail: p.images ? p.images.split(',')[0]?.trim() || '/logo.png' : '/logo.png',
        sellingPrice: p.discountPrice ?? p.price,
      })),
      categories: categories.map((c: any) => ({
        ...c,
        productCount: categoryTotalMap.get(c.id) || 0,
        inStockCount: categoryStockMap.get(c.id) || 0,
      })),
      counts: {
        all: totalCount,
        inStock: inStockCount,
      },
      supportedPaymentMethods: SUPPORTED_PAYMENT_METHODS,
      canDiscount: hasPermission(auth.session, 'pos:discount'),
    });
  } catch (error: any) {
    console.error('POS GET error:', error);
    return NextResponse.json({ success: false, error: 'Failed to load POS catalog' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const resetBlock = await assertNoActiveSystemReset();
    if (resetBlock) return resetBlock;

    const auth = requireAdminAuth(req, 'pos:access');
    if (!auth.authorized) return auth.response!;
    const session = auth.session!;

    const body = await req.json();
    const {
      items,
      customerMode = 'WALK_IN', // 'WALK_IN' | 'EXISTING' | 'NEW'
      customerId,
      newCustomer,
      discount = 0,
      additionalCharge = 0,
      paymentMethod = 'CASH',
      amountReceived,
      transactionRef = '',
      paymentSplits = [],
      emiTenureMonths = 6,
      serialNumber = '',
      notes = '',
      clientTxId = '',
    } = body;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ success: false, error: 'Cart cannot be empty.' }, { status: 400 });
    }

    if (!SUPPORTED_PAYMENT_METHODS.includes(paymentMethod as PosPaymentMethod)) {
      return NextResponse.json({ success: false, error: 'Unsupported payment method.' }, { status: 400 });
    }

    const parsedDiscount = Math.max(0, Number(discount) || 0);
    const parsedCharge = Math.max(0, Number(additionalCharge) || 0);

    // Server-side RBAC check for discount authorization
    if (parsedDiscount > 0 && !hasPermission(session, 'pos:discount')) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: Your role is not authorized to apply manual discounts.' },
        { status: 403 }
      );
    }

    // Idempotency protection: prevent accidental double-tap duplicate billing
    if (clientTxId && typeof clientTxId === 'string') {
      const existingByClientTx = await prisma.order.findFirst({
        where: { notes: { contains: `[POS:${clientTxId}]` } },
        include: {
          items: { include: { product: { select: { name: true, sku: true } } } },
          customer: { include: { user: { select: { name: true, phone: true, email: true } } } },
        },
      });
      if (existingByClientTx) {
        return NextResponse.json({
          success: true,
          deduplicated: true,
          invoice: {
            id: existingByClientTx.id,
            invoiceNumber: existingByClientTx.orderNumber,
            createdAt: existingByClientTx.createdAt,
            customer: {
              name: existingByClientTx.customer?.user?.name || 'Walk-in Customer',
              phone: existingByClientTx.customer?.user?.phone || 'N/A',
              email: existingByClientTx.customer?.user?.email || '',
            },
            items: existingByClientTx.items.map((it: any) => ({
              productId: it.productId,
              name: it.product?.name || 'Product',
              sku: it.product?.sku || '',
              quantity: it.quantity,
              unitPrice: it.unitPrice,
              totalPrice: it.totalPrice,
            })),
            subtotal: existingByClientTx.subtotal,
            discount: existingByClientTx.discount,
            additionalCharge: existingByClientTx.deliveryCharge,
            grandTotal: existingByClientTx.totalAmount,
            paymentMethod: existingByClientTx.paymentMethod,
            paymentStatus: existingByClientTx.paymentStatus,
            transactionRef: existingByClientTx.paymentTrxId,
            amountReceived: existingByClientTx.totalAmount,
            changeAmount: 0,
            remainingBalance: 0,
            cashierName: session.name,
          },
        });
      }
    }

    // Duplicate digital Transaction ID guard
    const trimmedTrxRef = typeof transactionRef === 'string' ? transactionRef.trim() : '';
    if (trimmedTrxRef && paymentMethod !== 'CASH' && paymentMethod !== 'MIXED') {
      const existingTrx = await prisma.order.findFirst({
        where: { paymentTrxId: trimmedTrxRef },
      });
      if (existingTrx) {
        return NextResponse.json(
          { success: false, error: `Transaction Reference "${trimmedTrxRef}" has already been recorded.` },
          { status: 400 }
        );
      }
    }

    const result = await prisma.$transaction(async (tx: any) => {
      // 1. Resolve Customer Profile
      let resolvedCustomerProfileId: string;
      let resolvedCustomerMeta = { name: 'Walk-in Customer', phone: 'N/A', email: '' };

      if (customerMode === 'EXISTING' && customerId) {
        const existingCp = await tx.customerProfile.findUnique({
          where: { id: customerId },
          include: { user: { select: { name: true, phone: true, email: true } } },
        });
        if (!existingCp) {
          throw new Error('Selected customer record not found.');
        }
        resolvedCustomerProfileId = existingCp.id;
        resolvedCustomerMeta = {
          name: existingCp.user?.name || 'Customer',
          phone: existingCp.user?.phone || existingCp.alternativePhone || 'N/A',
          email: existingCp.user?.email || '',
        };
      } else if (customerMode === 'NEW' && newCustomer?.name && newCustomer?.phone) {
        const cleanPhone = String(newCustomer.phone).trim();
        const cleanName = String(newCustomer.name).trim();
        const existingByPhone = await tx.user.findFirst({
          where: { phone: cleanPhone },
          include: { customerProfile: true },
        });

        if (existingByPhone) {
          let cp = existingByPhone.customerProfile;
          if (!cp) {
            cp = await tx.customerProfile.create({ data: { userId: existingByPhone.id } });
          }
          resolvedCustomerProfileId = cp.id;
          resolvedCustomerMeta = {
            name: existingByPhone.name,
            phone: existingByPhone.phone || cleanPhone,
            email: existingByPhone.email,
          };
        } else {
          const email =
            newCustomer.email?.trim() ||
            `pos.${cleanPhone.replace(/[^0-9]/g, '') || Date.now()}@customer.needelectro.store`;
          const passwordHash = await bcrypt.hash(`NE-${cleanPhone}-${Date.now()}`, 10);
          const createdUser = await tx.user.create({
            data: {
              name: cleanName,
              phone: cleanPhone,
              email,
              passwordHash,
              role: 'CUSTOMER',
              status: 'ACTIVE',
              customerProfile: { create: {} },
            },
            include: { customerProfile: true },
          });
          resolvedCustomerProfileId = createdUser.customerProfile.id;
          resolvedCustomerMeta = {
            name: createdUser.name,
            phone: createdUser.phone || cleanPhone,
            email: createdUser.email,
          };
        }
      } else {
        const walkIn = await getOrCreateWalkInCustomer(tx);
        resolvedCustomerProfileId = walkIn.customerProfile.id;
        resolvedCustomerMeta = {
          name: newCustomer?.name?.trim() || 'Walk-in Customer',
          phone: newCustomer?.phone?.trim() || 'Walk-in',
          email: '',
        };
      }

      // 2. Server-Side Line Item Pricing & Stock Validation (Anti-Overselling)
      let subtotal = 0;
      const orderItemsData: any[] = [];
      const invoiceItems: any[] = [];
      const stockSnapshots: Array<{ product: any; qty: number }> = [];

      for (const rawItem of items) {
        const qty = Math.floor(Number(rawItem.quantity) || 0);
        if (!rawItem.productId || qty <= 0) {
          throw new Error('Each cart item must have a valid product and positive quantity.');
        }

        const product = await tx.product.findUnique({ where: { id: rawItem.productId } });
        if (!product) {
          throw new Error(`Product not found: ${rawItem.productId}`);
        }
        if (product.stock < qty) {
          throw new Error(
            `Insufficient stock for "${product.name}". Requested ${qty}, available ${product.stock}.`
          );
        }

        const unitPrice = product.discountPrice ?? product.price;
        const totalPrice = Number((unitPrice * qty).toFixed(2));
        subtotal += totalPrice;

        orderItemsData.push({
          productId: product.id,
          quantity: qty,
          unitPrice,
          totalPrice,
        });

        invoiceItems.push({
          productId: product.id,
          name: product.name,
          sku: product.sku,
          quantity: qty,
          unitPrice,
          totalPrice,
          warrantyPeriodMonths: product.warrantyPeriodMonths,
        });

        stockSnapshots.push({ product, qty });
      }

      // 3. Server-Side Totals & Payment Calculations
      if (parsedDiscount > subtotal) {
        throw new Error('Discount cannot exceed subtotal.');
      }

      const grandTotal = Math.max(0, Number((subtotal - parsedDiscount + parsedCharge).toFixed(2)));

      let validatedSplits: Array<{ method: string; amount: number; trxId?: string }> = [];
      let received = Number(amountReceived);

      if (paymentMethod === 'MIXED') {
        if (!Array.isArray(paymentSplits) || paymentSplits.length < 2) {
          throw new Error('Mixed payment requires at least 2 payment methods.');
        }
        validatedSplits = paymentSplits
          .map((s: any) => ({
            method: String(s.method || 'CASH').toUpperCase(),
            amount: Math.max(0, Number(s.amount) || 0),
            trxId: s.trxId ? String(s.trxId).trim() : undefined,
          }))
          .filter((s: any) => s.amount > 0);

        if (validatedSplits.length < 2) {
          throw new Error('Please enter valid amounts for at least 2 payment methods.');
        }
        received = Number(validatedSplits.reduce((acc, s) => acc + s.amount, 0).toFixed(2));
      } else {
        if (isNaN(received) || received < 0) {
          received = grandTotal;
        }
      }

      // Non-EMI payments require full settlement unless explicitly partial with remainingBalance noted
      if (paymentMethod !== 'EMI' && received < grandTotal) {
        throw new Error(
          `Amount received (৳${received.toLocaleString()}) is less than grand total (৳${grandTotal.toLocaleString()}).`
        );
      }

      const changeAmount = Math.max(0, Number((received - grandTotal).toFixed(2)));
      const remainingBalance = Math.max(0, Number((grandTotal - received).toFixed(2)));
      const paymentStatus = remainingBalance === 0 ? 'PAID' : 'PENDING';

      // 4. Generate Official Invoice / Order Number
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const orderNumber = `POS${dateStr}${randomSuffix}`;

      const cleanSerial = typeof serialNumber === 'string' ? serialNumber.trim() : '';

      const noteSegments = [
        'POS Counter Sale',
        `Cashier: ${session.name}`,
        resolvedCustomerMeta.name !== 'Walk-in Customer' ? `Customer: ${resolvedCustomerMeta.name}` : null,
        cleanSerial ? `S/N: ${cleanSerial}` : null,
        validatedSplits.length > 0
          ? `Splits: ${validatedSplits.map((s) => `${s.method} ৳${s.amount}${s.trxId ? ` (${s.trxId})` : ''}`).join(' + ')}`
          : null,
        notes?.trim() || null,
        clientTxId ? `[POS:${clientTxId}]` : null,
      ].filter(Boolean);

      // 5. Create Order & Order Items
      const order = await tx.order.create({
        data: {
          orderNumber,
          customerId: resolvedCustomerProfileId,
          status: 'DELIVERED',
          subtotal,
          deliveryCharge: parsedCharge,
          discount: parsedDiscount,
          totalAmount: grandTotal,
          paymentMethod,
          paymentStatus,
          paymentTrxId:
            trimmedTrxRef ||
            (validatedSplits.find((s) => s.trxId)?.trxId ?? null),
          notes: noteSegments.join(' | '),
          items: { create: orderItemsData },
        },
      });

      // 6. Atomically Decrement Stock & Record StockMovement Audit
      for (const { product, qty } of stockSnapshots) {
        const previousStock = product.stock;
        const newStock = Math.max(0, previousStock - qty);
        await tx.product.update({
          where: { id: product.id },
          data: { stock: newStock },
        });
        await tx.stockMovement.create({
          data: {
            productId: product.id,
            changeQty: -qty,
            previousStock,
            newStock,
            reason: 'SALE',
            referenceType: 'ORDER',
            referenceId: order.id,
            actorId: session.id,
            actorName: session.name,
            notes: `POS Sale ${orderNumber}`,
          },
        });
      }

      // 7. Create EMI Schedule automatically if EMI selected & financed amount > 0
      let emiAccountNumber: string | null = null;
      if (paymentMethod === 'EMI' && remainingBalance > 0 && stockSnapshots[0]) {
        const tenure = [3, 6, 9, 12].includes(Number(emiTenureMonths)) ? Number(emiTenureMonths) : 6;
        const monthlyPayment = Math.round(remainingBalance / tenure);
        emiAccountNumber = `EMI${dateStr}${Math.floor(1000 + Math.random() * 9000)}`;
        const installmentsData = Array.from({ length: tenure }).map((_, idx) => {
          const dueDate = new Date();
          dueDate.setMonth(dueDate.getMonth() + (idx + 1));
          return {
            installmentNo: idx + 1,
            dueDate,
            amount: monthlyPayment,
            status: 'PENDING',
          };
        });

        await tx.emiAccount.create({
          data: {
            accountNumber: emiAccountNumber,
            customerId: resolvedCustomerProfileId,
            productId: stockSnapshots[0].product.id,
            serialNumber: cleanSerial || null,
            totalPrice: grandTotal,
            downPayment: received,
            financedAmount: remainingBalance,
            tenureMonths: tenure,
            monthlyPayment,
            status: 'ACTIVE',
            installments: { create: installmentsData },
          },
        });
      }

      // 8. Financial Audit Log
      await tx.auditLog.create({
        data: {
          userId: session.id,
          userRole: session.role,
          action: 'POS_SALE_COMPLETED',
          entity: 'ORDER',
          entityId: order.id,
          newData: JSON.stringify({
            orderNumber,
            subtotal,
            discount: parsedDiscount,
            additionalCharge: parsedCharge,
            grandTotal,
            paymentMethod,
            amountReceived: received,
            changeAmount,
            remainingBalance,
            paymentSplits: validatedSplits,
            emiAccountNumber,
          }),
        },
      });

      return {
        id: order.id,
        invoiceNumber: order.orderNumber,
        createdAt: order.createdAt,
        customer: resolvedCustomerMeta,
        items: invoiceItems,
        subtotal,
        discount: parsedDiscount,
        additionalCharge: parsedCharge,
        grandTotal,
        paymentMethod,
        paymentStatus,
        paymentSplits: validatedSplits,
        transactionRef: order.paymentTrxId,
        amountReceived: received,
        changeAmount,
        remainingBalance,
        emiAccountNumber,
        cashierName: session.name,
      };
    });

    return NextResponse.json({ success: true, invoice: result });
  } catch (error: any) {
    console.error('POS checkout error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to complete POS transaction' },
      { status: 400 }
    );
  }
}
