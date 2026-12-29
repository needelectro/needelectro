import crypto from 'crypto';
import prisma from '@/lib/db';

export const PURCHASE_STATUSES = ['DRAFT', 'PENDING', 'CONFIRMED', 'CANCELLED'] as const;
export type PurchaseStatus = (typeof PURCHASE_STATUSES)[number];

export const PAYMENT_STATUSES = ['UNPAID', 'PARTIALLY_PAID', 'PAID', 'REFUNDED'] as const;
export type PurchasePaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PURCHASE_PAYMENT_METHODS = [
  'CASH',
  'BKASH',
  'NAGAD',
  'ROCKET',
  'BANK_TRANSFER',
  'CARD',
  'MIXED',
  'OTHER',
] as const;
export type PurchasePaymentMethod = (typeof PURCHASE_PAYMENT_METHODS)[number];

export interface PaymentSplitItem {
  method: Exclude<PurchasePaymentMethod, 'MIXED'>;
  amount: number;
  reference?: string;
}

export interface PurchaseItemInput {
  productId: string;
  quantity: number;
  unitCost: number;
  discount?: number;
}

export interface CreatePurchaseInput {
  supplierId: string;
  warehouseId: string;
  branchId?: string | null;
  supplierInvoiceNo?: string | null;
  purchaseDate?: string | Date | null;
  status?: 'DRAFT' | 'PENDING' | 'CONFIRMED';
  items: PurchaseItemInput[];
  discountAmount?: number;
  taxAmount?: number;
  additionalCharges?: number;
  paidAmount?: number;
  paymentMethod?: PurchasePaymentMethod | null;
  paymentSplits?: PaymentSplitItem[] | null;
  paymentReference?: string | null;
  notes?: string | null;
  idempotencyKey?: string | null;
  actorId: string;
  actorName: string;
}

export interface RecordPurchasePaymentInput {
  purchaseId: string;
  amount: number;
  paymentMethod: PurchasePaymentMethod;
  paymentSplits?: PaymentSplitItem[] | null;
  paymentReference?: string | null;
  paymentDate?: string | Date | null;
  notes?: string | null;
  idempotencyKey?: string | null;
  actorId: string;
  actorName: string;
}

export interface CancelPurchaseInput {
  purchaseId: string;
  reason: string;
  actorId: string;
  actorName: string;
}

export interface AccountingLine {
  account: string;
  debit: number;
  credit: number;
}

export function round2(val: number): number {
  return Math.round((Number(val) + Number.EPSILON) * 100) / 100;
}

export function getPaymentAccountName(method: string | null | undefined): string {
  switch (String(method || 'CASH').toUpperCase()) {
    case 'CASH':
      return '1010 - Cash on Hand';
    case 'BKASH':
      return '1020 - bKash Wallet';
    case 'NAGAD':
      return '1021 - Nagad Wallet';
    case 'ROCKET':
      return '1022 - Rocket Wallet';
    case 'BANK_TRANSFER':
      return '1030 - Bank Account';
    case 'CARD':
      return '1035 - Card / POS Clearing';
    case 'OTHER':
      return '1040 - Other Payment Clearing';
    default:
      return '1010 - Cash on Hand';
  }
}

export const INVENTORY_ASSET_ACCOUNT = '1200 - Inventory Asset';
export const ACCOUNTS_PAYABLE_ACCOUNT = '2010 - Accounts Payable (Suppliers)';

function generateDocNumber(prefix: string): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${rand}`;
}

export function computePaymentStatus(totalAmount: number, paidAmount: number): PurchasePaymentStatus {
  const total = round2(totalAmount);
  const paid = round2(paidAmount);
  if (total <= 0 || paid >= total - 0.009) return 'PAID';
  if (paid > 0) return 'PARTIALLY_PAID';
  return 'UNPAID';
}

export function normalizeAndMergeItems(items: PurchaseItemInput[]): Array<{
  productId: string;
  quantity: number;
  unitCost: number;
  discount: number;
  totalCost: number;
}> {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('At least one product item is required for a purchase.');
  }

  const mergedMap = new Map<
    string,
    { productId: string; quantity: number; unitCost: number; discount: number; totalCost: number }
  >();

  for (const raw of items) {
    const productId = String(raw.productId || '').trim();
    const quantity = Math.floor(Number(raw.quantity));
    const unitCost = round2(Number(raw.unitCost));
    const discount = round2(Math.max(0, Number(raw.discount || 0)));

    if (!productId) {
      throw new Error('Every purchase item must reference a valid product.');
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new Error(`Invalid quantity for product ${productId}. Quantity must be a positive integer.`);
    }
    if (!Number.isFinite(unitCost) || unitCost < 0) {
      throw new Error(`Invalid unit purchase price for product ${productId}. Price cannot be negative.`);
    }

    const lineGross = round2(quantity * unitCost);
    if (discount > lineGross) {
      throw new Error(`Item discount (৳${discount}) cannot exceed item subtotal (৳${lineGross}).`);
    }

    const existing = mergedMap.get(productId);
    if (existing) {
      const combinedQty = existing.quantity + quantity;
      const combinedDiscount = round2(existing.discount + discount);
      const weightedGross = round2(existing.quantity * existing.unitCost + quantity * unitCost);
      const avgUnitCost = round2(weightedGross / combinedQty);
      const totalCost = Math.max(0, round2(weightedGross - combinedDiscount));
      mergedMap.set(productId, {
        productId,
        quantity: combinedQty,
        unitCost: avgUnitCost,
        discount: combinedDiscount,
        totalCost,
      });
    } else {
      mergedMap.set(productId, {
        productId,
        quantity,
        unitCost,
        discount,
        totalCost: Math.max(0, round2(lineGross - discount)),
      });
    }
  }

  return Array.from(mergedMap.values());
}

export function validatePaymentSplits(
  paymentMethod: string | null | undefined,
  paidAmount: number,
  paymentSplits?: PaymentSplitItem[] | null
): PaymentSplitItem[] | null {
  if (paidAmount <= 0) return null;
  const normalizedMethod = String(paymentMethod || 'CASH').toUpperCase();
  if (!PURCHASE_PAYMENT_METHODS.includes(normalizedMethod as PurchasePaymentMethod)) {
    throw new Error(`Unsupported payment method: ${normalizedMethod}`);
  }
  if (normalizedMethod !== 'MIXED') return null;

  if (!Array.isArray(paymentSplits) || paymentSplits.length < 2) {
    throw new Error('Mixed payment requires at least two payment split entries.');
  }
  let sum = 0;
  const cleaned: PaymentSplitItem[] = [];
  for (const s of paymentSplits) {
    const m = String(s.method || '').toUpperCase();
    const amt = round2(Number(s.amount));
    if (!PURCHASE_PAYMENT_METHODS.includes(m as PurchasePaymentMethod) || m === 'MIXED') {
      throw new Error(`Invalid split payment method: ${m}`);
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      throw new Error('Every payment split must have a positive amount.');
    }
    sum = round2(sum + amt);
    cleaned.push({
      method: m as Exclude<PurchasePaymentMethod, 'MIXED'>,
      amount: amt,
      reference: s.reference?.trim() || undefined,
    });
  }
  if (Math.abs(sum - round2(paidAmount)) > 0.01) {
    throw new Error(`Mixed payment splits (৳${sum}) must equal paid amount (৳${round2(paidAmount)}).`);
  }
  return cleaned;
}

export function buildBalancedPurchaseJournalLines(params: {
  totalAmount: number;
  paidAmount: number;
  paymentMethod?: string | null;
  paymentSplits?: PaymentSplitItem[] | null;
}): AccountingLine[] {
  const total = round2(params.totalAmount);
  const paid = round2(params.paidAmount);
  const due = round2(Math.max(0, total - paid));

  const lines: AccountingLine[] = [
    { account: INVENTORY_ASSET_ACCOUNT, debit: total, credit: 0 },
  ];

  if (paid > 0) {
    if (params.paymentMethod === 'MIXED' && params.paymentSplits && params.paymentSplits.length > 0) {
      for (const split of params.paymentSplits) {
        lines.push({
          account: getPaymentAccountName(split.method),
          debit: 0,
          credit: round2(split.amount),
        });
      }
    } else {
      lines.push({
        account: getPaymentAccountName(params.paymentMethod),
        debit: 0,
        credit: paid,
      });
    }
  }

  if (due > 0) {
    lines.push({
      account: ACCOUNTS_PAYABLE_ACCOUNT,
      debit: 0,
      credit: due,
    });
  }

  assertBalancedLines(lines);
  return lines;
}

export function assertBalancedLines(lines: AccountingLine[]): void {
  const totalDebit = round2(lines.reduce((acc, l) => acc + l.debit, 0));
  const totalCredit = round2(lines.reduce((acc, l) => acc + l.credit, 0));
  if (Math.abs(totalDebit - totalCredit) > 0.01) {
    throw new Error(
      `Accounting imbalance detected: total debit (৳${totalDebit}) !== total credit (৳${totalCredit}).`
    );
  }
}

/**
 * Ensures at least the default NEED ELECTRO warehouses exist in the `warehouses` table,
 * linked to existing `Branch` rows without duplicating records.
 */
export async function ensureDefaultWarehouses(db: any = prisma) {
  const existing = await db.warehouse.findMany({
    orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    include: { branch: { select: { id: true, name: true, slug: true } } },
  });
  if (existing.length > 0) return existing;

  const branches = await db.branch.findMany({ orderBy: { isHeadquarters: 'desc' } });
  const hqBranch = branches.find((b: any) => b.isHeadquarters) || branches[0] || null;
  const secondaryBranch = branches.find((b: any) => !b.isHeadquarters) || null;

  const defaults = [
    {
      code: 'WH-MBZ-MAIN',
      name: 'Moulvibazar Main Warehouse',
      branchId: hqBranch?.id || null,
      address: hqBranch?.address || 'MR Plaza, Shop No: 4, Kusumbag, Moulvibazar',
      isDefault: true,
      isActive: true,
    },
    {
      code: 'WH-MBZ-SHOWROOM',
      name: 'Moulvibazar Showroom Display',
      branchId: hqBranch?.id || null,
      address: hqBranch?.address || 'MR Plaza, Shop No: 4, Kusumbag, Moulvibazar',
      isDefault: false,
      isActive: true,
    },
    {
      code: 'WH-SRM-HUB',
      name: 'Sreemangal Regional Warehouse',
      branchId: secondaryBranch?.id || null,
      address: secondaryBranch?.address || 'College Road, Near Chowmohona, Sreemangal',
      isDefault: false,
      isActive: true,
    },
  ];

  for (const wh of defaults) {
    await db.warehouse.upsert({
      where: { code: wh.code },
      update: {},
      create: wh,
    });
  }

  return db.warehouse.findMany({
    orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    include: { branch: { select: { id: true, name: true, slug: true } } },
  });
}

/**
 * Internal helper executed INSIDE an open Prisma transaction to apply inventory,
 * supplier ledger, initial payment, and balanced double-entry accounting for a Purchase.
 */
async function applyPurchaseConfirmationTx(
  tx: any,
  purchase: any,
  params: {
    paidAmount: number;
    paymentMethod?: PurchasePaymentMethod | null;
    paymentSplits?: PaymentSplitItem[] | null;
    paymentReference?: string | null;
    actorId: string;
    actorName: string;
  }
) {
  if (purchase.inventoryApplied || purchase.status === 'CONFIRMED') {
    return { purchase, idempotentReplay: true };
  }
  if (purchase.status === 'CANCELLED') {
    throw new Error('Cannot confirm a cancelled purchase.');
  }

  const paid = round2(Math.max(0, params.paidAmount));
  const total = round2(purchase.totalAmount);
  if (paid > total + 0.01) {
    throw new Error(`Paid amount (৳${paid}) cannot exceed purchase total (৳${total}).`);
  }
  const due = round2(Math.max(0, total - paid));
  const paymentStatus = computePaymentStatus(total, paid);
  const splits = validatePaymentSplits(params.paymentMethod, paid, params.paymentSplits);
  const effectiveMethod = paid > 0 ? String(params.paymentMethod || 'CASH').toUpperCase() : null;

  // 1. Mark Purchase CONFIRMED + inventoryApplied = true (optimistic concurrency guard)
  const lockUpdate = await tx.purchase.updateMany({
    where: { id: purchase.id, inventoryApplied: false, status: { in: ['DRAFT', 'PENDING'] } },
    data: {
      status: 'CONFIRMED',
      inventoryApplied: true,
      confirmedById: params.actorId,
      confirmedAt: new Date(),
      paidAmount: paid,
      dueAmount: due,
      paymentStatus,
      paymentMethod: effectiveMethod,
      paymentReference: params.paymentReference?.trim() || purchase.paymentReference || null,
    },
  });

  if (lockUpdate.count === 0) {
    const fresh = await tx.purchase.findUnique({
      where: { id: purchase.id },
      include: { items: true, supplier: true, warehouse: true, payments: true },
    });
    return { purchase: fresh, idempotentReplay: true };
  }

  // 2. Apply inventory stock inflow ONCE per item into selected warehouse + Product.stock
  const items = await tx.purchaseItem.findMany({ where: { purchaseId: purchase.id } });
  for (const item of items) {
    const product = await tx.product.findUnique({ where: { id: item.productId } });
    if (!product) {
      throw new Error(`Product ${item.productId} not found during purchase confirmation.`);
    }

    const previousStock = product.stock;
    const newStock = previousStock + item.quantity;

    await tx.product.update({
      where: { id: product.id },
      data: {
        stock: newStock,
        costPrice: item.unitCost,
      },
    });

    await tx.warehouseStock.upsert({
      where: {
        warehouseId_productId: {
          warehouseId: purchase.warehouseId,
          productId: product.id,
        },
      },
      update: {
        quantity: { increment: item.quantity },
      },
      create: {
        warehouseId: purchase.warehouseId,
        productId: product.id,
        quantity: item.quantity,
      },
    });

    await tx.purchaseItem.update({
      where: { id: item.id },
      data: { receivedQty: item.quantity },
    });

    await tx.stockMovement.create({
      data: {
        productId: product.id,
        warehouseId: purchase.warehouseId,
        branchId: purchase.branchId || null,
        changeQty: item.quantity,
        previousStock,
        newStock,
        unitCost: item.unitCost,
        totalCost: item.totalCost,
        reason: 'PURCHASE',
        referenceType: 'PURCHASE_ORDER',
        referenceId: purchase.purchaseNumber,
        actorId: params.actorId,
        actorName: params.actorName,
        notes: `Purchase Inflow ${purchase.purchaseNumber}${purchase.supplierInvoiceNo ? ` (Supplier Inv: ${purchase.supplierInvoiceNo})` : ''}`,
      },
    });
  }

  // 3. Update Supplier totals & chronological Supplier Ledger
  const supplier = await tx.supplier.findUnique({ where: { id: purchase.supplierId } });
  if (!supplier) throw new Error('Supplier not found.');

  const balanceAfterBill = round2(supplier.balanceDue + total);
  await tx.supplierLedgerEntry.create({
    data: {
      supplierId: supplier.id,
      purchaseId: purchase.id,
      entryType: 'PURCHASE_BILL',
      referenceNumber: purchase.purchaseNumber,
      debit: 0,
      credit: total,
      runningBalance: balanceAfterBill,
      notes: `Confirmed Purchase ${purchase.purchaseNumber}${purchase.supplierInvoiceNo ? ` / Inv ${purchase.supplierInvoiceNo}` : ''}`,
      actorId: params.actorId,
    },
  });

  let finalSupplierBalance = balanceAfterBill;

  if (paid > 0) {
    const payment = await tx.purchasePayment.create({
      data: {
        paymentNumber: generateDocNumber('PPAY'),
        idempotencyKey: `${purchase.idempotencyKey}:initial-payment`,
        purchaseId: purchase.id,
        supplierId: supplier.id,
        amount: paid,
        paymentMethod: effectiveMethod || 'CASH',
        paymentSplitJson: splits ? JSON.stringify(splits) : null,
        paymentReference: params.paymentReference?.trim() || null,
        paymentDate: purchase.purchaseDate || new Date(),
        status: 'POSTED',
        notes: `Initial payment on purchase ${purchase.purchaseNumber}`,
        recordedById: params.actorId,
        recordedByName: params.actorName,
      },
    });

    finalSupplierBalance = round2(balanceAfterBill - paid);
    await tx.supplierLedgerEntry.create({
      data: {
        supplierId: supplier.id,
        purchaseId: purchase.id,
        paymentId: payment.id,
        entryType: 'PAYMENT',
        referenceNumber: payment.paymentNumber,
        debit: paid,
        credit: 0,
        runningBalance: finalSupplierBalance,
        paymentMethod: effectiveMethod,
        notes: `Payment on purchase ${purchase.purchaseNumber}${params.paymentReference ? ` (Ref: ${params.paymentReference})` : ''}`,
        actorId: params.actorId,
      },
    });
  }

  await tx.supplier.update({
    where: { id: supplier.id },
    data: {
      totalPurchased: round2(supplier.totalPurchased + total),
      totalPaid: round2(supplier.totalPaid + paid),
      balanceDue: finalSupplierBalance,
    },
  });

  // 4. Create balanced Double-Entry Accounting Journal Entry
  const journalLines = buildBalancedPurchaseJournalLines({
    totalAmount: total,
    paidAmount: paid,
    paymentMethod: effectiveMethod,
    paymentSplits: splits,
  });

  const creditLabel =
    paid > 0 && due > 0
      ? `${effectiveMethod === 'MIXED' ? 'Mixed Cash/Bank' : getPaymentAccountName(effectiveMethod)} + ${ACCOUNTS_PAYABLE_ACCOUNT}`
      : paid > 0
        ? effectiveMethod === 'MIXED'
          ? 'Mixed Cash/Bank'
          : getPaymentAccountName(effectiveMethod)
        : ACCOUNTS_PAYABLE_ACCOUNT;

  await tx.accountingEntry.create({
    data: {
      journalNumber: generateDocNumber('JRN'),
      entryDate: purchase.purchaseDate || new Date(),
      sourceType: 'PURCHASE_INFLOW',
      sourceId: purchase.id,
      referenceNumber: purchase.purchaseNumber,
      description: `Product Purchase Inflow ${purchase.purchaseNumber} from ${supplier.name} (Total ৳${total}, Paid ৳${paid}, Due ৳${due})`,
      debitAccount: INVENTORY_ASSET_ACCOUNT,
      creditAccount: creditLabel,
      amount: total,
      linesJson: JSON.stringify(journalLines),
      paymentMethod: effectiveMethod,
      actorId: params.actorId,
    },
  });

  const updated = await tx.purchase.findUnique({
    where: { id: purchase.id },
    include: {
      supplier: true,
      warehouse: true,
      branch: true,
      items: true,
      payments: true,
    },
  });

  return { purchase: updated, idempotentReplay: false };
}

/**
 * Creates a Purchase as DRAFT, PENDING, or immediately CONFIRMED in a single atomic transaction.
 * Protected by idempotencyKey so duplicate submits never create duplicate purchases or double stock.
 */
export async function createPurchase(input: CreatePurchaseInput, db: any = prisma) {
  const idempotencyKey =
    input.idempotencyKey?.trim() || `pur-${crypto.randomBytes(12).toString('hex')}`;

  // Idempotency check BEFORE opening write transaction
  const existing = await db.purchase.findUnique({
    where: { idempotencyKey },
    include: { supplier: true, warehouse: true, branch: true, items: true, payments: true },
  });
  if (existing) {
    return { purchase: existing, idempotentReplay: true };
  }

  const targetStatus = input.status || 'DRAFT';
  if (!['DRAFT', 'PENDING', 'CONFIRMED'].includes(targetStatus)) {
    throw new Error(`Invalid initial purchase status: ${targetStatus}`);
  }

  const mergedItems = normalizeAndMergeItems(input.items);
  const discountAmount = round2(Math.max(0, Number(input.discountAmount || 0)));
  const taxAmount = round2(Math.max(0, Number(input.taxAmount || 0)));
  const additionalCharges = round2(Math.max(0, Number(input.additionalCharges || 0)));

  const subtotal = round2(mergedItems.reduce((sum, i) => sum + i.totalCost, 0));
  if (discountAmount > subtotal) {
    throw new Error(`Order discount (৳${discountAmount}) cannot exceed subtotal (৳${subtotal}).`);
  }
  const totalAmount = Math.max(0, round2(subtotal - discountAmount + taxAmount + additionalCharges));
  const paidAmount = round2(Math.max(0, Number(input.paidAmount || 0)));
  if (paidAmount > totalAmount + 0.01) {
    throw new Error(`Paid amount (৳${paidAmount}) cannot exceed total amount (৳${totalAmount}).`);
  }
  const splits = validatePaymentSplits(input.paymentMethod, paidAmount, input.paymentSplits);
  const purchaseDate = input.purchaseDate ? new Date(input.purchaseDate) : new Date();
  if (Number.isNaN(purchaseDate.getTime())) {
    throw new Error('Invalid purchase date.');
  }

  return db.$transaction(
    async (tx: any) => {
      const [supplier, warehouse] = await Promise.all([
        tx.supplier.findUnique({ where: { id: input.supplierId } }),
        tx.warehouse.findUnique({ where: { id: input.warehouseId } }),
      ]);
      if (!supplier || !supplier.isActive) {
        throw new Error('Selected supplier not found or inactive.');
      }
      if (!warehouse || !warehouse.isActive) {
        throw new Error('Selected warehouse not found or inactive.');
      }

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

      const purchaseNumber = generateDocNumber('PUR');
      const resolvedBranchId = input.branchId || warehouse.branchId || null;

      // Always create initial record with status DRAFT/PENDING and inventoryApplied=false,
      // then run applyPurchaseConfirmationTx if targetStatus === 'CONFIRMED'.
      const created = await tx.purchase.create({
        data: {
          purchaseNumber,
          idempotencyKey,
          supplierId: supplier.id,
          supplierInvoiceNo: input.supplierInvoiceNo?.trim() || null,
          warehouseId: warehouse.id,
          branchId: resolvedBranchId,
          purchaseDate,
          status: targetStatus === 'CONFIRMED' ? 'PENDING' : targetStatus,
          inventoryApplied: false,
          paymentStatus: 'UNPAID',
          subtotal,
          discountAmount,
          taxAmount,
          additionalCharges,
          totalAmount,
          paidAmount: targetStatus === 'CONFIRMED' ? 0 : paidAmount,
          dueAmount: targetStatus === 'CONFIRMED' ? totalAmount : round2(totalAmount - paidAmount),
          paymentMethod: paidAmount > 0 ? String(input.paymentMethod || 'CASH').toUpperCase() : null,
          paymentReference: input.paymentReference?.trim() || null,
          notes: input.notes?.trim() || null,
          createdById: input.actorId,
          createdByName: input.actorName,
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

      if (targetStatus === 'CONFIRMED') {
        return applyPurchaseConfirmationTx(tx, created, {
          paidAmount,
          paymentMethod: input.paymentMethod,
          paymentSplits: splits,
          paymentReference: input.paymentReference,
          actorId: input.actorId,
          actorName: input.actorName,
        });
      }

      return { purchase: created, idempotentReplay: false };
    },
    { maxWait: 10000, timeout: 30000 }
  );
}

/**
 * Confirms an existing DRAFT or PENDING purchase atomically.
 * Idempotent: calling twice on the same purchase will ONLY increase stock once.
 */
export async function confirmPurchase(
  params: {
    purchaseId: string;
    paidAmount?: number;
    paymentMethod?: PurchasePaymentMethod | null;
    paymentSplits?: PaymentSplitItem[] | null;
    paymentReference?: string | null;
    actorId: string;
    actorName: string;
  },
  db: any = prisma
) {
  return db.$transaction(
    async (tx: any) => {
      const purchase = await tx.purchase.findUnique({
        where: { id: params.purchaseId },
        include: { supplier: true, warehouse: true, branch: true, items: true, payments: true },
      });
      if (!purchase) throw new Error('Purchase not found.');

      const effectivePaid =
        params.paidAmount !== undefined ? Number(params.paidAmount) : Number(purchase.paidAmount || 0);
      const effectiveMethod =
        params.paymentMethod !== undefined
          ? params.paymentMethod
          : (purchase.paymentMethod as PurchasePaymentMethod | null);

      return applyPurchaseConfirmationTx(tx, purchase, {
        paidAmount: effectivePaid,
        paymentMethod: effectiveMethod,
        paymentSplits: params.paymentSplits,
        paymentReference: params.paymentReference ?? purchase.paymentReference,
        actorId: params.actorId,
        actorName: params.actorName,
      });
    },
    { maxWait: 10000, timeout: 30000 }
  );
}

/**
 * Records a payment (partial, full, or mixed) against a CONFIRMED purchase.
 * STRICTLY separates payment from inventory: NEVER touches Product.stock or WarehouseStock.
 */
export async function recordPurchasePayment(
  input: RecordPurchasePaymentInput,
  db: any = prisma
) {
  const idempotencyKey =
    input.idempotencyKey?.trim() || `ppay-${crypto.randomBytes(12).toString('hex')}`;

  const existingPay = await db.purchasePayment.findUnique({
    where: { idempotencyKey },
  });
  if (existingPay) {
    const purchase = await db.purchase.findUnique({
      where: { id: existingPay.purchaseId },
      include: { supplier: true, warehouse: true, items: true, payments: true },
    });
    return { payment: existingPay, purchase, idempotentReplay: true };
  }

  const amount = round2(Number(input.amount));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Payment amount must be greater than zero.');
  }

  const splits = validatePaymentSplits(input.paymentMethod, amount, input.paymentSplits);
  const method = String(input.paymentMethod || 'CASH').toUpperCase();

  return db.$transaction(
    async (tx: any) => {
      const purchase = await tx.purchase.findUnique({
        where: { id: input.purchaseId },
        include: { supplier: true },
      });
      if (!purchase) throw new Error('Purchase not found.');
      if (purchase.status !== 'CONFIRMED') {
        throw new Error('Payments can only be recorded against CONFIRMED purchases.');
      }
      if (purchase.dueAmount <= 0.009) {
        throw new Error('This purchase is already fully paid.');
      }
      if (amount > purchase.dueAmount + 0.01) {
        throw new Error(
          `Payment amount (৳${amount}) exceeds remaining due amount (৳${purchase.dueAmount}).`
        );
      }

      const paymentDate = input.paymentDate ? new Date(input.paymentDate) : new Date();
      const payment = await tx.purchasePayment.create({
        data: {
          paymentNumber: generateDocNumber('PPAY'),
          idempotencyKey,
          purchaseId: purchase.id,
          supplierId: purchase.supplierId,
          amount,
          paymentMethod: method,
          paymentSplitJson: splits ? JSON.stringify(splits) : null,
          paymentReference: input.paymentReference?.trim() || null,
          paymentDate,
          status: 'POSTED',
          notes: input.notes?.trim() || null,
          recordedById: input.actorId,
          recordedByName: input.actorName,
        },
      });

      const newPaid = round2(purchase.paidAmount + amount);
      const newDue = round2(Math.max(0, purchase.totalAmount - newPaid));
      const newPaymentStatus = computePaymentStatus(purchase.totalAmount, newPaid);

      const updatedPurchase = await tx.purchase.update({
        where: { id: purchase.id },
        data: {
          paidAmount: newPaid,
          dueAmount: newDue,
          paymentStatus: newPaymentStatus,
        },
        include: { supplier: true, warehouse: true, items: true, payments: true },
      });

      const supplier = await tx.supplier.findUnique({ where: { id: purchase.supplierId } });
      const newSupplierBalance = round2(supplier.balanceDue - amount);

      await tx.supplier.update({
        where: { id: supplier.id },
        data: {
          totalPaid: round2(supplier.totalPaid + amount),
          balanceDue: newSupplierBalance,
        },
      });

      await tx.supplierLedgerEntry.create({
        data: {
          supplierId: supplier.id,
          purchaseId: purchase.id,
          paymentId: payment.id,
          entryType: 'PAYMENT',
          referenceNumber: payment.paymentNumber,
          debit: amount,
          credit: 0,
          runningBalance: newSupplierBalance,
          paymentMethod: method,
          notes:
            input.notes?.trim() ||
            `Due payment for ${purchase.purchaseNumber}${input.paymentReference ? ` (Ref: ${input.paymentReference})` : ''}`,
          actorId: input.actorId,
        },
      });

      // Balanced double-entry accounting: DR Accounts Payable / CR Cash or Bank
      const lines: AccountingLine[] = [
        { account: ACCOUNTS_PAYABLE_ACCOUNT, debit: amount, credit: 0 },
      ];
      if (method === 'MIXED' && splits) {
        for (const s of splits) {
          lines.push({ account: getPaymentAccountName(s.method), debit: 0, credit: s.amount });
        }
      } else {
        lines.push({ account: getPaymentAccountName(method), debit: 0, credit: amount });
      }
      assertBalancedLines(lines);

      await tx.accountingEntry.create({
        data: {
          journalNumber: generateDocNumber('JRN'),
          entryDate: paymentDate,
          sourceType: 'PURCHASE_PAYMENT',
          sourceId: payment.id,
          referenceNumber: payment.paymentNumber,
          description: `Supplier payment ${payment.paymentNumber} against ${purchase.purchaseNumber} (${supplier.name})`,
          debitAccount: ACCOUNTS_PAYABLE_ACCOUNT,
          creditAccount: method === 'MIXED' ? 'Mixed Cash/Bank' : getPaymentAccountName(method),
          amount,
          linesJson: JSON.stringify(lines),
          paymentMethod: method,
          actorId: input.actorId,
        },
      });

      return { payment, purchase: updatedPurchase, idempotentReplay: false };
    },
    { maxWait: 10000, timeout: 30000 }
  );
}

/**
 * Controlled cancellation / reversal workflow.
 * - DRAFT/PENDING: transitions directly to CANCELLED (no inventory/accounting was applied).
 * - CONFIRMED: posts immutable reversing StockMovements, reverses WarehouseStock & Product.stock,
 *   reverses SupplierLedger & AccountingEntry, marks PurchasePayments as REVERSED, and preserves ALL history.
 */
export async function cancelPurchase(input: CancelPurchaseInput, db: any = prisma) {
  const reason = String(input.reason || '').trim();
  if (reason.length < 3) {
    throw new Error('A cancellation/reversal reason (min 3 characters) is required.');
  }

  return db.$transaction(
    async (tx: any) => {
      const purchase = await tx.purchase.findUnique({
        where: { id: input.purchaseId },
        include: { items: true, supplier: true, warehouse: true, payments: true },
      });
      if (!purchase) throw new Error('Purchase not found.');

      if (purchase.status === 'CANCELLED') {
        return { purchase, idempotentReplay: true };
      }

      // Simple cancellation if inventory was never applied (DRAFT or PENDING)
      if (!purchase.inventoryApplied) {
        const cancelled = await tx.purchase.update({
          where: { id: purchase.id },
          data: {
            status: 'CANCELLED',
            cancelledById: input.actorId,
            cancelledAt: new Date(),
            cancelReason: reason,
          },
          include: { items: true, supplier: true, warehouse: true, payments: true },
        });
        return { purchase: cancelled, idempotentReplay: false };
      }

      // Controlled reversal for CONFIRMED purchase
      for (const item of purchase.items) {
        const qtyToReverse = item.receivedQty || item.quantity;
        const product = await tx.product.findUnique({ where: { id: item.productId } });
        if (!product) throw new Error(`Product ${item.productId} not found for reversal.`);

        const whStock = await tx.warehouseStock.findUnique({
          where: {
            warehouseId_productId: {
              warehouseId: purchase.warehouseId,
              productId: item.productId,
            },
          },
        });

        if (product.stock < qtyToReverse || (whStock && whStock.quantity < qtyToReverse)) {
          throw new Error(
            `Cannot reverse purchase ${purchase.purchaseNumber}: product "${product.name}" only has ${product.stock} units in stock (warehouse: ${whStock?.quantity ?? 0}), but ${qtyToReverse} units must be reversed.`
          );
        }

        const previousStock = product.stock;
        const newStock = previousStock - qtyToReverse;

        await tx.product.update({
          where: { id: product.id },
          data: { stock: newStock },
        });

        if (whStock) {
          await tx.warehouseStock.update({
            where: { id: whStock.id },
            data: { quantity: whStock.quantity - qtyToReverse },
          });
        }

        await tx.stockMovement.create({
          data: {
            productId: product.id,
            warehouseId: purchase.warehouseId,
            branchId: purchase.branchId || null,
            changeQty: -qtyToReverse,
            previousStock,
            newStock,
            unitCost: item.unitCost,
            totalCost: -item.totalCost,
            reason: 'PURCHASE_REVERSAL',
            referenceType: 'PURCHASE_ORDER',
            referenceId: purchase.purchaseNumber,
            actorId: input.actorId,
            actorName: input.actorName,
            notes: `Controlled Reversal of ${purchase.purchaseNumber}: ${reason}`,
          },
        });
      }

      // Reverse Supplier Ledger & balances (never deleting historical rows)
      const supplier = await tx.supplier.findUnique({ where: { id: purchase.supplierId } });
      const total = round2(purchase.totalAmount);
      const paid = round2(purchase.paidAmount);
      const due = round2(purchase.dueAmount);

      let runningBal = round2(supplier.balanceDue - total);
      await tx.supplierLedgerEntry.create({
        data: {
          supplierId: supplier.id,
          purchaseId: purchase.id,
          entryType: 'PURCHASE_REVERSAL',
          referenceNumber: `${purchase.purchaseNumber}-REV`,
          debit: total,
          credit: 0,
          runningBalance: runningBal,
          notes: `Purchase reversal (${purchase.purchaseNumber}): ${reason}`,
          actorId: input.actorId,
        },
      });

      if (paid > 0) {
        await tx.purchasePayment.updateMany({
          where: { purchaseId: purchase.id, status: 'POSTED' },
          data: { status: 'REVERSED' },
        });

        runningBal = round2(runningBal + paid);
        await tx.supplierLedgerEntry.create({
          data: {
            supplierId: supplier.id,
            purchaseId: purchase.id,
            entryType: 'PAYMENT_REVERSAL',
            referenceNumber: `${purchase.purchaseNumber}-PAYREV`,
            debit: 0,
            credit: paid,
            runningBalance: runningBal,
            notes: `Payment refund/reversal for cancelled ${purchase.purchaseNumber}`,
            actorId: input.actorId,
          },
        });
      }

      await tx.supplier.update({
        where: { id: supplier.id },
        data: {
          totalPurchased: round2(Math.max(0, supplier.totalPurchased - total)),
          totalPaid: round2(Math.max(0, supplier.totalPaid - paid)),
          balanceDue: runningBal,
        },
      });

      // Balanced reversing Double-Entry Accounting Journal Entry
      const revLines: AccountingLine[] = [];
      if (due > 0) {
        revLines.push({ account: ACCOUNTS_PAYABLE_ACCOUNT, debit: due, credit: 0 });
      }
      if (paid > 0) {
        revLines.push({
          account: getPaymentAccountName(purchase.paymentMethod),
          debit: paid,
          credit: 0,
        });
      }
      revLines.push({ account: INVENTORY_ASSET_ACCOUNT, debit: 0, credit: total });
      assertBalancedLines(revLines);

      await tx.accountingEntry.create({
        data: {
          journalNumber: generateDocNumber('JRN'),
          entryDate: new Date(),
          sourceType: 'PURCHASE_REVERSAL',
          sourceId: purchase.id,
          referenceNumber: `${purchase.purchaseNumber}-REV`,
          description: `Controlled Reversal of Purchase ${purchase.purchaseNumber} (${supplier.name}): ${reason}`,
          debitAccount:
            due > 0 && paid > 0
              ? `${ACCOUNTS_PAYABLE_ACCOUNT} + ${getPaymentAccountName(purchase.paymentMethod)}`
              : due > 0
                ? ACCOUNTS_PAYABLE_ACCOUNT
                : getPaymentAccountName(purchase.paymentMethod),
          creditAccount: INVENTORY_ASSET_ACCOUNT,
          amount: total,
          linesJson: JSON.stringify(revLines),
          paymentMethod: purchase.paymentMethod,
          actorId: input.actorId,
        },
      });

      const cancelled = await tx.purchase.update({
        where: { id: purchase.id },
        data: {
          status: 'CANCELLED',
          inventoryApplied: false,
          paymentStatus: paid > 0 ? 'REFUNDED' : 'UNPAID',
          dueAmount: 0,
          cancelledById: input.actorId,
          cancelledAt: new Date(),
          cancelReason: reason,
        },
        include: { items: true, supplier: true, warehouse: true, payments: true },
      });

      return { purchase: cancelled, idempotentReplay: false };
    },
    { maxWait: 10000, timeout: 30000 }
  );
}
