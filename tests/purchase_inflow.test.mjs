import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const projectRoot = process.cwd();

/**
 * Isolated transactional in-memory Prisma double for testing the real
 * Purchase Inflow business engine (atomic rollback, idempotency, multi-warehouse,
 * partial/mixed payments, supplier ledger, balanced double-entry accounting, and reversal)
 * without polluting the live production PostgreSQL database.
 */
function createIsolatedPurchaseDb() {
  let seq = 1;
  const nextId = (p) => `${p}_${seq++}`;

  const state = {
    warehouses: new Map([
      ['wh_main', { id: 'wh_main', code: 'WH-MBZ-MAIN', name: 'Moulvibazar Main Warehouse', branchId: 'br_hq', isDefault: true, isActive: true }],
      ['wh_srm', { id: 'wh_srm', code: 'WH-SRM-HUB', name: 'Sreemangal Regional Warehouse', branchId: 'br_srm', isDefault: false, isActive: true }],
    ]),
    warehouseStocks: new Map(), // key: `${warehouseId}::${productId}`
    products: new Map([
      ['prod_router', { id: 'prod_router', name: 'TP-Link Archer C6 Router', sku: 'RTR-001', barcode: '880001', price: 3800, costPrice: 3000, stock: 10, category: { name: 'Router' } }],
      ['prod_cctv', { id: 'prod_cctv', name: 'Hikvision 2MP Bullet Camera', sku: 'CCTV-002', barcode: '880002', price: 2500, costPrice: 1800, stock: 4, category: { name: 'CCTV Camera' } }],
      ['prod_laptop', { id: 'prod_laptop', name: 'HP EliteBook 840 G8', sku: 'LPT-003', barcode: '880003', price: 55000, costPrice: 45000, stock: 2, category: { name: 'Laptop' } }],
    ]),
    suppliers: new Map([
      ['sup_1', { id: 'sup_1', code: 'SUP-001', name: 'Global Tech Distributors', phone: '01711000001', openingBalance: 0, totalPurchased: 0, totalPaid: 0, balanceDue: 0, isActive: true }],
    ]),
    purchases: new Map(),
    purchaseItems: new Map(),
    purchasePayments: new Map(),
    stockMovements: [],
    supplierLedgerEntries: [],
    accountingEntries: [],
  };

  // Pre-seed Warehouse A stock for TEST G
  state.warehouseStocks.set('wh_main::prod_router', { id: 'ws_init', warehouseId: 'wh_main', productId: 'prod_router', quantity: 10 });

  const cloneState = () => structuredClone(state);
  const restoreState = (snap) => {
    for (const k of Object.keys(state)) state[k] = snap[k];
  };

  const attachPurchaseRelations = (p) => {
    if (!p) return null;
    return {
      ...p,
      supplier: state.suppliers.get(p.supplierId) || null,
      warehouse: state.warehouses.get(p.warehouseId) || null,
      items: [...state.purchaseItems.values()].filter((i) => i.purchaseId === p.id),
      payments: [...state.purchasePayments.values()].filter((pay) => pay.purchaseId === p.id),
    };
  };

  const txApi = {
    supplier: {
      findUnique: async ({ where }) => state.suppliers.get(where.id) || null,
      update: async ({ where, data }) => {
        const s = state.suppliers.get(where.id);
        const next = { ...s, ...data };
        state.suppliers.set(where.id, next);
        return next;
      },
    },
    warehouse: {
      findUnique: async ({ where }) => state.warehouses.get(where.id) || null,
    },
    product: {
      findUnique: async ({ where }) => state.products.get(where.id) || null,
      findMany: async ({ where }) => {
        const ids = where?.id?.in || [];
        return ids.map((id) => state.products.get(id)).filter(Boolean);
      },
      update: async ({ where, data }) => {
        const p = state.products.get(where.id);
        const next = { ...p, ...data };
        state.products.set(where.id, next);
        return next;
      },
    },
    warehouseStock: {
      findUnique: async ({ where }) => {
        const key = `${where.warehouseId_productId.warehouseId}::${where.warehouseId_productId.productId}`;
        return state.warehouseStocks.get(key) || null;
      },
      upsert: async ({ where, update, create }) => {
        const key = `${where.warehouseId_productId.warehouseId}::${where.warehouseId_productId.productId}`;
        const existing = state.warehouseStocks.get(key);
        if (existing) {
          const nextQty = update.quantity?.increment
            ? existing.quantity + update.quantity.increment
            : update.quantity;
          const next = { ...existing, quantity: nextQty };
          state.warehouseStocks.set(key, next);
          return next;
        }
        const created = { id: nextId('ws'), ...create };
        state.warehouseStocks.set(key, created);
        return created;
      },
      update: async ({ where, data }) => {
        for (const [k, v] of state.warehouseStocks.entries()) {
          if (v.id === where.id) {
            const next = { ...v, ...data };
            state.warehouseStocks.set(k, next);
            return next;
          }
        }
        return null;
      },
    },
    purchase: {
      findUnique: async ({ where }) => {
        if (where.id) return attachPurchaseRelations(state.purchases.get(where.id));
        if (where.idempotencyKey) {
          for (const p of state.purchases.values()) {
            if (p.idempotencyKey === where.idempotencyKey) return attachPurchaseRelations(p);
          }
        }
        return null;
      },
      create: async ({ data }) => {
        const id = nextId('pur');
        const { items, ...rest } = data;
        const row = { id, createdAt: new Date(), updatedAt: new Date(), ...rest };
        state.purchases.set(id, row);
        for (const it of items?.create || []) {
          const itemId = nextId('pitem');
          state.purchaseItems.set(itemId, { id: itemId, purchaseId: id, ...it });
        }
        return attachPurchaseRelations(row);
      },
      updateMany: async ({ where, data }) => {
        const row = state.purchases.get(where.id);
        if (!row) return { count: 0 };
        if (where.inventoryApplied !== undefined && row.inventoryApplied !== where.inventoryApplied) {
          return { count: 0 };
        }
        if (where.status?.in && !where.status.in.includes(row.status)) {
          return { count: 0 };
        }
        state.purchases.set(where.id, { ...row, ...data });
        return { count: 1 };
      },
      update: async ({ where, data }) => {
        const row = state.purchases.get(where.id);
        const next = { ...row, ...data };
        state.purchases.set(where.id, next);
        return attachPurchaseRelations(next);
      },
    },
    purchaseItem: {
      findMany: async ({ where }) =>
        [...state.purchaseItems.values()].filter((i) => i.purchaseId === where.purchaseId),
      update: async ({ where, data }) => {
        const it = state.purchaseItems.get(where.id);
        const next = { ...it, ...data };
        state.purchaseItems.set(where.id, next);
        return next;
      },
    },
    purchasePayment: {
      findUnique: async ({ where }) => {
        if (where.idempotencyKey) {
          for (const pay of state.purchasePayments.values()) {
            if (pay.idempotencyKey === where.idempotencyKey) return pay;
          }
        }
        return null;
      },
      create: async ({ data }) => {
        const id = nextId('ppay');
        const row = { id, createdAt: new Date(), ...data };
        state.purchasePayments.set(id, row);
        return row;
      },
      updateMany: async ({ where, data }) => {
        let count = 0;
        for (const [k, pay] of state.purchasePayments.entries()) {
          if (pay.purchaseId === where.purchaseId && (!where.status || pay.status === where.status)) {
            state.purchasePayments.set(k, { ...pay, ...data });
            count += 1;
          }
        }
        return { count };
      },
    },
    stockMovement: {
      create: async ({ data }) => {
        const row = { id: nextId('sm'), createdAt: new Date(), ...data };
        state.stockMovements.push(row);
        return row;
      },
    },
    supplierLedgerEntry: {
      create: async ({ data }) => {
        const row = { id: nextId('sle'), createdAt: new Date(), ...data };
        state.supplierLedgerEntries.push(row);
        return row;
      },
    },
    accountingEntry: {
      create: async ({ data }) => {
        const row = { id: nextId('ae'), createdAt: new Date(), ...data };
        state.accountingEntries.push(row);
        return row;
      },
    },
    $transaction: async (fn) => {
      const snapshot = cloneState();
      try {
        return await fn(txApi);
      } catch (err) {
        restoreState(snapshot);
        throw err;
      }
    },
  };

  return { db: txApi, state };
}

// Dynamically transpile and load src/lib/purchases/purchaseEngine.ts via esbuild (already in node_modules)
async function loadPurchaseEngine() {
  const require = createRequire(import.meta.url);
  const esbuild = require('esbuild');
  const source = fs.readFileSync(
    path.join(projectRoot, 'src', 'lib', 'purchases', 'purchaseEngine.ts'),
    'utf8'
  );
  // Stub out @/lib/db default import since tests pass isolated db explicitly
  const patched = source.replace("import prisma from '@/lib/db';", 'const prisma: any = null;');
  const { code } = await esbuild.transform(patched, { loader: 'ts', format: 'cjs' });
  const mod = { exports: {} };
  const fn = new Function('require', 'module', 'exports', code);
  fn(require, mod, mod.exports);
  return mod.exports;
}

let engine;
test.before(async () => {
  engine = await loadPurchaseEngine();
});

test('TEST A — Basic Purchase: Existing stock 10 + Purchase 5 = Expected stock 15 (atomic inflow)', async () => {
  const { db, state } = createIsolatedPurchaseDb();

  const res = await engine.createPurchase(
    {
      supplierId: 'sup_1',
      warehouseId: 'wh_main',
      supplierInvoiceNo: 'SUP-INV-A1',
      status: 'CONFIRMED',
      items: [{ productId: 'prod_router', quantity: 5, unitCost: 3000 }],
      paidAmount: 15000,
      paymentMethod: 'CASH',
      idempotencyKey: `test-a-${crypto.randomUUID()}`,
      actorId: 'admin_1',
      actorName: 'Super Admin',
    },
    db
  );

  assert.equal(res.idempotentReplay, false);
  assert.equal(res.purchase.status, 'CONFIRMED');
  assert.equal(res.purchase.paymentStatus, 'PAID');
  assert.equal(state.products.get('prod_router').stock, 15, 'Router stock must increase 10 -> 15');
  assert.equal(state.warehouseStocks.get('wh_main::prod_router').quantity, 15);
  assert.equal(state.stockMovements.length, 1);
  assert.equal(state.stockMovements[0].changeQty, 5);
  assert.equal(state.stockMovements[0].previousStock, 10);
  assert.equal(state.stockMovements[0].newStock, 15);
  assert.equal(state.stockMovements[0].reason, 'PURCHASE');
});

test('TEST B — Multiple Products: 3 products in one transaction + safe duplicate product merging', async () => {
  const { db, state } = createIsolatedPurchaseDb();

  const res = await engine.createPurchase(
    {
      supplierId: 'sup_1',
      warehouseId: 'wh_main',
      status: 'CONFIRMED',
      items: [
        { productId: 'prod_router', quantity: 3, unitCost: 3000 },
        { productId: 'prod_router', quantity: 2, unitCost: 3000 }, // duplicate merged -> 5
        { productId: 'prod_cctv', quantity: 6, unitCost: 1800 },
        { productId: 'prod_laptop', quantity: 2, unitCost: 45000 },
      ],
      paidAmount: 0,
      idempotencyKey: `test-b-${crypto.randomUUID()}`,
      actorId: 'admin_1',
      actorName: 'Super Admin',
    },
    db
  );

  assert.equal(res.purchase.items.length, 3, 'Duplicate product rows must be safely merged');
  assert.equal(state.products.get('prod_router').stock, 15, 'Router: 10 + 5 = 15');
  assert.equal(state.products.get('prod_cctv').stock, 10, 'CCTV: 4 + 6 = 10');
  assert.equal(state.products.get('prod_laptop').stock, 4, 'Laptop: 2 + 2 = 4');
  assert.equal(state.stockMovements.length, 3);
});

test('TEST C — Partial Payment & Credit Accounting: Total 50,000, Paid 20,000, Due 30,000 + subsequent payment does NOT alter stock', async () => {
  const { db, state } = createIsolatedPurchaseDb();

  const res = await engine.createPurchase(
    {
      supplierId: 'sup_1',
      warehouseId: 'wh_main',
      supplierInvoiceNo: 'SUP-INV-C50K',
      status: 'CONFIRMED',
      items: [{ productId: 'prod_router', quantity: 10, unitCost: 5000 }], // Total = 50,000
      paidAmount: 20000,
      paymentMethod: 'BKASH',
      paymentReference: 'TRX-BK-991',
      idempotencyKey: `test-c-${crypto.randomUUID()}`,
      actorId: 'admin_1',
      actorName: 'Super Admin',
    },
    db
  );

  assert.equal(res.purchase.totalAmount, 50000);
  assert.equal(res.purchase.paidAmount, 20000);
  assert.equal(res.purchase.dueAmount, 30000);
  assert.equal(res.purchase.paymentStatus, 'PARTIALLY_PAID');

  const supplier = state.suppliers.get('sup_1');
  assert.equal(supplier.totalPurchased, 50000);
  assert.equal(supplier.totalPaid, 20000);
  assert.equal(supplier.balanceDue, 30000, 'Supplier ledger balanceDue must be ৳30,000');

  // Verify double-entry accounting: DR Inventory 50k, CR bKash 20k, CR Accounts Payable 30k (NOT 50k cash expense!)
  assert.equal(state.accountingEntries.length, 1);
  const lines = JSON.parse(state.accountingEntries[0].linesJson);
  const drInv = lines.find((l) => l.account === engine.INVENTORY_ASSET_ACCOUNT);
  const crBkash = lines.find((l) => l.account.includes('bKash'));
  const crAp = lines.find((l) => l.account === engine.ACCOUNTS_PAYABLE_ACCOUNT);
  assert.equal(drInv?.debit, 50000);
  assert.equal(crBkash?.credit, 20000, 'Only the actually paid ৳20,000 must credit bKash/Cash');
  assert.equal(crAp?.credit, 30000, 'Unpaid ৳30,000 must credit Accounts Payable');

  // Record subsequent mixed payment of ৳10,000 (৳6,000 Cash + ৳4,000 Nagad) and verify stock is untouched!
  const stockBeforePay = state.products.get('prod_router').stock;
  const payRes = await engine.recordPurchasePayment(
    {
      purchaseId: res.purchase.id,
      amount: 10000,
      paymentMethod: 'MIXED',
      paymentSplits: [
        { method: 'CASH', amount: 6000 },
        { method: 'NAGAD', amount: 4000 },
      ],
      idempotencyKey: `test-c-pay-${crypto.randomUUID()}`,
      actorId: 'admin_1',
      actorName: 'Accountant',
    },
    db
  );

  assert.equal(payRes.purchase.paidAmount, 30000);
  assert.equal(payRes.purchase.dueAmount, 20000);
  assert.equal(state.suppliers.get('sup_1').balanceDue, 20000);
  assert.equal(
    state.products.get('prod_router').stock,
    stockBeforePay,
    'Recording a payment must NEVER modify inventory stock'
  );
});

test('TEST D — Duplicate Submission & Double Confirmation: Stock increases ONLY ONCE', async () => {
  const { db, state } = createIsolatedPurchaseDb();
  const idemKey = `test-d-${crypto.randomUUID()}`;

  const first = await engine.createPurchase(
    {
      supplierId: 'sup_1',
      warehouseId: 'wh_main',
      status: 'CONFIRMED',
      items: [{ productId: 'prod_router', quantity: 5, unitCost: 3000 }],
      paidAmount: 0,
      idempotencyKey: idemKey,
      actorId: 'admin_1',
      actorName: 'Super Admin',
    },
    db
  );

  // Duplicate POST with identical idempotencyKey
  const second = await engine.createPurchase(
    {
      supplierId: 'sup_1',
      warehouseId: 'wh_main',
      status: 'CONFIRMED',
      items: [{ productId: 'prod_router', quantity: 5, unitCost: 3000 }],
      paidAmount: 0,
      idempotencyKey: idemKey,
      actorId: 'admin_1',
      actorName: 'Super Admin',
    },
    db
  );

  // Explicit second confirmation attempt on same purchase ID
  const third = await engine.confirmPurchase(
    { purchaseId: first.purchase.id, actorId: 'admin_1', actorName: 'Super Admin' },
    db
  );

  assert.equal(second.idempotentReplay, true);
  assert.equal(third.idempotentReplay, true);
  assert.equal(state.products.get('prod_router').stock, 15, 'Stock must increase ONLY ONCE (10 -> 15)');
  assert.equal(state.stockMovements.length, 1, 'Only 1 stock movement must exist');
  assert.equal(state.accountingEntries.length, 1, 'Only 1 accounting entry must exist');
});

test('TEST E — Draft Purchase: Stock, supplier ledger, and accounting remain UNCHANGED', async () => {
  const { db, state } = createIsolatedPurchaseDb();

  const draft = await engine.createPurchase(
    {
      supplierId: 'sup_1',
      warehouseId: 'wh_main',
      status: 'DRAFT',
      items: [{ productId: 'prod_router', quantity: 12, unitCost: 3000 }],
      paidAmount: 0,
      idempotencyKey: `test-e-${crypto.randomUUID()}`,
      actorId: 'admin_1',
      actorName: 'Inventory Manager',
    },
    db
  );

  assert.equal(draft.purchase.status, 'DRAFT');
  assert.equal(draft.purchase.inventoryApplied, false);
  assert.equal(state.products.get('prod_router').stock, 10, 'Draft purchase must NOT change stock');
  assert.equal(state.stockMovements.length, 0);
  assert.equal(state.supplierLedgerEntries.length, 0);
  assert.equal(state.accountingEntries.length, 0);
});

test('TEST F — Purchase Cancellation: Controlled reversal restores stock & ledger while preserving ALL history', async () => {
  const { db, state } = createIsolatedPurchaseDb();

  const confirmed = await engine.createPurchase(
    {
      supplierId: 'sup_1',
      warehouseId: 'wh_main',
      status: 'CONFIRMED',
      items: [{ productId: 'prod_router', quantity: 5, unitCost: 3000 }],
      paidAmount: 5000,
      paymentMethod: 'CASH',
      idempotencyKey: `test-f-${crypto.randomUUID()}`,
      actorId: 'admin_1',
      actorName: 'Super Admin',
    },
    db
  );

  assert.equal(state.products.get('prod_router').stock, 15);
  assert.equal(state.suppliers.get('sup_1').balanceDue, 10000);

  const reversed = await engine.cancelPurchase(
    {
      purchaseId: confirmed.purchase.id,
      reason: 'Supplier delivered damaged batch',
      actorId: 'admin_1',
      actorName: 'Super Admin',
    },
    db
  );

  assert.equal(reversed.purchase.status, 'CANCELLED');
  assert.equal(reversed.purchase.inventoryApplied, false);
  assert.equal(state.products.get('prod_router').stock, 10, 'Stock must revert cleanly 15 -> 10');
  assert.equal(state.warehouseStocks.get('wh_main::prod_router').quantity, 10);
  assert.equal(state.suppliers.get('sup_1').balanceDue, 0, 'Supplier balanceDue must revert to 0');
  assert.equal(state.stockMovements.length, 2, 'Original + Reversal stock movements must both be preserved');
  assert.equal(state.stockMovements[1].reason, 'PURCHASE_REVERSAL');
  assert.equal(state.stockMovements[1].changeQty, -5);
  assert.equal(state.accountingEntries.length, 2, 'Original + Reversal accounting entries preserved');
  assert.equal(state.accountingEntries[1].sourceType, 'PURCHASE_REVERSAL');
});

test('TEST G — Multiple Warehouses: Purchasing into Warehouse B ONLY increases Warehouse B stock', async () => {
  const { db, state } = createIsolatedPurchaseDb();

  const mainBefore = state.warehouseStocks.get('wh_main::prod_router').quantity;
  assert.equal(mainBefore, 10);

  await engine.createPurchase(
    {
      supplierId: 'sup_1',
      warehouseId: 'wh_srm', // Sreemangal Regional Warehouse
      status: 'CONFIRMED',
      items: [{ productId: 'prod_router', quantity: 7, unitCost: 3000 }],
      paidAmount: 0,
      idempotencyKey: `test-g-${crypto.randomUUID()}`,
      actorId: 'admin_1',
      actorName: 'Super Admin',
    },
    db
  );

  assert.equal(
    state.warehouseStocks.get('wh_main::prod_router').quantity,
    10,
    'Unselected Main Warehouse stock must remain untouched (10)'
  );
  assert.equal(
    state.warehouseStocks.get('wh_srm::prod_router').quantity,
    7,
    'Selected Sreemangal Warehouse stock must increase to 7'
  );
  assert.equal(
    state.products.get('prod_router').stock,
    17,
    'Global Product.stock reflects total across warehouses (10 + 7 = 17)'
  );
});

test('TEST H — Mobile Purchase UI, RBAC Permissions & Non-Destructive Schema Integrity', () => {
  const ui = fs.readFileSync(
    path.join(projectRoot, 'src', 'app', 'admin', 'purchases', 'page.tsx'),
    'utf8'
  );
  assert.ok(ui.includes('inputMode="numeric"'), 'Mobile UI must provide numeric keyboard for quantities');
  assert.ok(ui.includes('inputMode="decimal"'), 'Mobile UI must provide decimal keyboard for prices');
  assert.ok(ui.includes('BarcodeScannerModal'), 'UI must support barcode scanning');
  assert.ok(ui.includes('lg:hidden fixed bottom-16'), 'Mobile UI must include sticky bottom confirmation bar');
  assert.ok(ui.includes("hasPermission(user, 'purchases:confirm')"), 'UI must enforce purchases:confirm RBAC');
  assert.ok(ui.includes("hasPermission(user, 'purchases:pay')"), 'UI must enforce purchases:pay RBAC');
  assert.ok(ui.includes("hasPermission(user, 'purchases:cancel')"), 'UI must enforce purchases:cancel RBAC');
  assert.ok(ui.includes("hasPermission(user, 'suppliers:finance')"), 'UI must enforce suppliers:finance RBAC');

  const migration = fs.readFileSync(
    path.join(projectRoot, 'prisma', 'migrations', '20261228000000_product_purchase_inflow', 'migration.sql'),
    'utf8'
  );
  assert.ok(!/DROP TABLE/i.test(migration), 'Migration must be strictly additive (no DROP TABLE)');
  assert.ok(!/TRUNCATE/i.test(migration), 'Migration must never contain TRUNCATE');

  const apiFiles = [
    ['src/app/api/v1/admin/purchases/route.ts', 'purchases:read'],
    ['src/app/api/v1/admin/purchases/[id]/confirm/route.ts', 'purchases:confirm'],
    ['src/app/api/v1/admin/purchases/[id]/payments/route.ts', 'purchases:pay'],
    ['src/app/api/v1/admin/purchases/[id]/cancel/route.ts', 'purchases:cancel'],
    ['src/app/api/v1/admin/suppliers/[id]/ledger/route.ts', 'suppliers:finance'],
  ];
  for (const [rel, perm] of apiFiles) {
    const code = fs.readFileSync(path.join(projectRoot, rel), 'utf8');
    assert.ok(
      code.includes(`requireAdminAuth(req, '${perm}')`),
      `${rel} must enforce backend RBAC permission '${perm}'`
    );
  }
});
