import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import ExcelJS from 'exceljs';

const projectRoot = process.cwd();

// Resolve Next.js `@/` alias and extensionless `.ts` imports when running directly under Node 24 test runner
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      const target = path.join(projectRoot, 'src', specifier.slice(2));
      const tsTarget = fs.existsSync(target + '.ts') ? target + '.ts' : target;
      return nextResolve(pathToFileURL(tsTarget).href, context);
    }
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && !path.extname(specifier) && context.parentURL) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const candidate = path.resolve(parentDir, specifier + '.ts');
      if (fs.existsSync(candidate)) {
        return nextResolve(pathToFileURL(candidate).href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

/**
 * Creates a completely isolated in-memory sample database mimicking PrismaClient
 * with foreign-key enforcement, transactions, and sample NEED ELECTRO business data.
 * NEVER touches the real/production database.
 */
function createIsolatedSampleDb(adminPasswordHash) {
  let idSeq = 1;
  const nextId = (prefix) => `${prefix}_${idSeq++}`;

  const state = {
    user: [
      { id: 'usr_admin', name: 'Super Admin', email: 'admin@needelectro.com', role: 'SUPER_ADMIN', status: 'ACTIVE', passwordHash: adminPasswordHash },
      { id: 'usr_cust', name: 'Tanvir Rahman', email: 'customer@needelectro.com', role: 'CUSTOMER', status: 'ACTIVE', passwordHash: 'hash' },
      { id: 'usr_tech', name: 'Md. Abul Kalam', email: 'kalam@needelectro.com', role: 'TECHNICIAN', status: 'ACTIVE', passwordHash: 'hash' },
    ],
    customerProfile: [{ id: 'cust_1', userId: 'usr_cust' }],
    address: [{ id: 'addr_1', customerId: 'cust_1', recipientName: 'Tanvir Rahman', area: 'Kusumbag' }],
    sellerProfile: [{ id: 'sell_1', businessName: 'Electro Supply BD', walletBalance: 5000, totalEarned: 15000 }],
    technicianProfile: [{ id: 'tech_1', userId: 'usr_tech', walletBalance: 2500, totalWithdrawn: 1200, totalCompletedJobs: 4, totalReviews: 2 }],
    productCategory: [{ id: 'cat_1', name: 'Laptops', slug: 'laptops' }],
    brand: [{ id: 'brd_1', name: 'HP', slug: 'hp' }],
    product: [
      { id: 'prod_1', categoryId: 'cat_1', brandId: 'brd_1', name: 'HP ProBook 450', sku: 'HP-450', price: 65000, discountPrice: 62000, stock: 12, images: '/images/hp450.jpg', description: 'Business Laptop' },
      { id: 'prod_2', categoryId: 'cat_1', brandId: 'brd_1', name: 'Hikvision 4CH CCTV', sku: 'HIK-4CH', price: 18500, discountPrice: null, stock: 8, images: '/images/hik4ch.jpg', description: 'CCTV Kit' },
    ],
    part: [
      { id: 'part_1', sku: 'MCB-32A', name: '32A Circuit Breaker', price: 450, costPrice: 300, stock: 50 },
    ],
    branch: [{ id: 'br_1', name: 'Moulvibazar HQ', slug: 'moulvibazar-hq' }],
    serviceCategory: [{ id: 'scat_1', name: 'Electrical', slug: 'electrical' }],
    service: [{ id: 'srv_1', categoryId: 'scat_1', name: 'AC Repair', slug: 'ac-repair', basePrice: 1200 }],
    systemSetting: [{ id: 'set_1', key: 'site_name', value: 'NEED ELECTRO' }],
    promotion: [{ id: 'promo_1', code: 'EID2026', usageCount: 7 }],
    // Transactional data
    order: [{ id: 'ord_1', orderNumber: 'ORD20260001', customerId: 'cust_1', subtotal: 65000, totalAmount: 65060, paymentStatus: 'PAID' }],
    subOrder: [{ id: 'sub_1', subOrderNumber: 'SUB-01', orderId: 'ord_1', sellerId: 'sell_1', subtotal: 65000, commissionAmount: 5200 }],
    orderItem: [{ id: 'oi_1', orderId: 'ord_1', subOrderId: 'sub_1', productId: 'prod_1', quantity: 1, unitPrice: 65000, totalPrice: 65000 }],
    booking: [{ id: 'bkg_1', bookingNumber: 'NE20260001', customerId: 'cust_1', technicianId: 'tech_1', serviceId: 'srv_1', totalAmount: 1500, status: 'COMPLETED' }],
    quote: [{ id: 'qt_1', bookingId: 'bkg_1', totalAmount: 1500 }],
    jobAssignment: [{ id: 'ja_1', bookingId: 'bkg_1', technicianId: 'tech_1', status: 'COMPLETED' }],
    bookingPart: [{ id: 'bp_1', bookingId: 'bkg_1', partId: 'part_1', quantity: 1, unitPrice: 450, totalPrice: 450 }],
    bookingTimeline: [{ id: 'bt_1', bookingId: 'bkg_1', status: 'COMPLETED' }],
    serviceInvoice: [{ id: 'sinv_1', invoiceNumber: 'INV-001', bookingId: 'bkg_1', totalAmount: 1500 }],
    servicePayment: [{ id: 'spay_1', paymentNumber: 'PAY-001', invoiceId: 'sinv_1', bookingId: 'bkg_1', amount: 1500 }],
    serviceWarranty: [{ id: 'swar_1', warrantyNumber: 'WR-001', invoiceId: 'sinv_1', bookingId: 'bkg_1' }],
    technicianEarnings: [{ id: 'te_1', technicianId: 'tech_1', bookingId: 'bkg_1', serviceAmount: 1500, platformFee: 225, technicianAmount: 1275 }],
    walletTransaction: [
      { id: 'wt_1', technicianId: 'tech_1', type: 'JOB_EARNING', amount: 1275 },
      { id: 'wt_2', technicianId: 'tech_1', type: 'WITHDRAWAL', amount: 500 },
    ],
    payoutRequest: [{ id: 'pr_1', technicianId: 'tech_1', amount: 500, status: 'PAID' }],
    emiAccount: [{ id: 'emi_1', accountNumber: 'EMI-001', customerId: 'cust_1', productId: 'prod_1', financedAmount: 45000 }],
    emiInstallment: [{ id: 'emii_1', emiAccountId: 'emi_1', installmentNo: 1, amount: 7500, paidAmount: 7500 }],
    deviceRegistration: [{ id: 'dev_1', customerId: 'cust_1', productId: 'prod_1', serialNumber: 'SN-HP-001' }],
    warrantyClaim: [{ id: 'wc_1', customerId: 'cust_1', deviceId: 'dev_1', claimNumber: 'WCL-001' }],
    stockMovement: [
      { id: 'sm_1', productId: 'prod_1', changeQty: 15, previousStock: 0, newStock: 15, reason: 'PURCHASE', referenceType: 'PURCHASE_ORDER' },
      { id: 'sm_2', productId: 'prod_1', changeQty: -1, previousStock: 15, newStock: 14, reason: 'SALE', referenceType: 'ORDER' },
      { id: 'sm_3', productId: 'prod_1', changeQty: -2, previousStock: 14, newStock: 12, reason: 'DAMAGE', referenceType: 'AUDIT' },
    ],
    productSerial: [{ id: 'ps_1', productId: 'prod_1', serialNumber: 'SN-HP-001', status: 'IN_STOCK' }],
    review: [
      { id: 'rev_1', customerId: 'cust_1', bookingId: 'bkg_1', productId: null, rating: 5, comment: 'Great job' },
      { id: 'rev_2', customerId: 'cust_1', bookingId: null, productId: 'prod_1', rating: 5, comment: 'Great laptop' },
    ],
    dispute: [{ id: 'disp_1', bookingId: 'bkg_1', reason: 'Delay' }],
    supportTicket: [{ id: 'tkt_1', userId: 'usr_cust', subject: 'Help' }],
    notification: [{ id: 'notif_1', userId: 'usr_cust', title: 'Order placed' }],
    digitalSolutionLead: [{ id: 'dsl_1', businessName: 'ABC Corp' }],
    erpLead: [{ id: 'erp_1', businessName: 'XYZ Mart' }],
    trainingApplication: [{ id: 'ta_1', fullName: 'Karim' }],
    resetBackup: [],
    resetLog: [],
    auditLog: [],
  };

  function matchesWhere(row, where) {
    if (!where) return true;
    for (const [k, cond] of Object.entries(where)) {
      if (k === 'OR' && Array.isArray(cond)) {
        if (!cond.some((sub) => matchesWhere(row, sub))) return false;
      } else if (cond && typeof cond === 'object' && !Array.isArray(cond)) {
        if ('not' in cond) {
          if (row[k] === cond.not) return false;
        }
        if ('in' in cond) {
          if (!cond.in.includes(row[k])) return false;
        }
      } else {
        if (row[k] !== cond) return false;
      }
    }
    return true;
  }

  // Enforce non-cascading FK constraints to verify our deletion order!
  function assertNoFkChildren(model, rowsToDelete) {
    const ids = new Set(rowsToDelete.map((r) => r.id));
    if (model === 'order') {
      if (state.orderItem.some((r) => ids.has(r.orderId))) throw new Error('FK violation: OrderItem references Order');
      if (state.subOrder.some((r) => ids.has(r.orderId))) throw new Error('FK violation: SubOrder references Order');
    }
    if (model === 'booking') {
      if (state.technicianEarnings.some((r) => ids.has(r.bookingId))) throw new Error('FK violation: TechnicianEarnings references Booking');
      if (state.dispute.some((r) => ids.has(r.bookingId))) throw new Error('FK violation: Dispute references Booking');
      if (state.review.some((r) => ids.has(r.bookingId))) throw new Error('FK violation: Review references Booking');
      if (state.servicePayment.some((r) => ids.has(r.bookingId))) throw new Error('FK violation: ServicePayment references Booking');
      if (state.serviceInvoice.some((r) => ids.has(r.bookingId))) throw new Error('FK violation: ServiceInvoice references Booking');
    }
    if (model === 'serviceInvoice') {
      if (state.servicePayment.some((r) => ids.has(r.invoiceId))) throw new Error('FK violation: ServicePayment references ServiceInvoice');
    }
    if (model === 'emiAccount') {
      if (state.emiInstallment.some((r) => ids.has(r.emiAccountId))) throw new Error('FK violation: EmiInstallment references EmiAccount');
    }
    if (model === 'deviceRegistration') {
      if (state.warrantyClaim.some((r) => ids.has(r.deviceId))) throw new Error('FK violation: WarrantyClaim references DeviceRegistration');
    }
  }

  function makeDelegate(model) {
    return {
      async count(args) {
        return state[model].filter((r) => matchesWhere(r, args?.where)).length;
      },
      async findMany(args) {
        return state[model].filter((r) => matchesWhere(r, args?.where)).map((r) => ({ ...r }));
      },
      async findUnique(args) {
        const found = state[model].find((r) => matchesWhere(r, args?.where));
        return found ? { ...found } : null;
      },
      async findFirst(args) {
        const found = state[model].find((r) => matchesWhere(r, args?.where));
        return found ? { ...found } : null;
      },
      async create(args) {
        const row = { id: nextId(model), createdAt: new Date(), ...args.data };
        state[model].push(row);
        return { ...row };
      },
      async update(args) {
        const idx = state[model].findIndex((r) => matchesWhere(r, args.where));
        if (idx === -1) throw new Error(`Record not found in ${model}`);
        state[model][idx] = { ...state[model][idx], ...args.data };
        return { ...state[model][idx] };
      },
      async upsert(args) {
        const idx = state[model].findIndex((r) => matchesWhere(r, args.where));
        if (idx === -1) {
          const row = { id: nextId(model), createdAt: new Date(), ...args.create };
          state[model].push(row);
          return { ...row };
        }
        state[model][idx] = { ...state[model][idx], ...args.update };
        return { ...state[model][idx] };
      },
      async updateMany(args) {
        let count = 0;
        for (let i = 0; i < state[model].length; i++) {
          if (matchesWhere(state[model][i], args?.where)) {
            state[model][i] = { ...state[model][i], ...args.data };
            count++;
          }
        }
        return { count };
      },
      async deleteMany(args) {
        const toDelete = state[model].filter((r) => matchesWhere(r, args?.where));
        assertNoFkChildren(model, toDelete);
        state[model] = state[model].filter((r) => !matchesWhere(r, args?.where));
        return { count: toDelete.length };
      },
    };
  }

  const db = {
    _state: state,
    async $transaction(fn) {
      const snapshot = structuredClone(state);
      try {
        return await fn(db);
      } catch (err) {
        // Rollback on failure
        for (const k of Object.keys(snapshot)) {
          state[k] = snapshot[k];
        }
        throw err;
      }
    },
  };

  for (const model of Object.keys(state)) {
    db[model] = makeDelegate(model);
  }

  return db;
}

// =========================================================================
// 1. ARCHITECTURE, SECURITY & SCHEMA TESTS
// =========================================================================

test('Prisma Schema & Migration: reset_backups and reset_logs models exist and migration is non-destructive', () => {
  const schema = fs.readFileSync(path.join(projectRoot, 'prisma', 'schema.prisma'), 'utf8');
  assert.ok(schema.includes('model ResetBackup'), 'schema.prisma must define ResetBackup model');
  assert.ok(schema.includes('@@map("reset_backups")'), 'ResetBackup must map to reset_backups');
  assert.ok(schema.includes('model ResetLog'), 'schema.prisma must define ResetLog model');
  assert.ok(schema.includes('@@map("reset_logs")'), 'ResetLog must map to reset_logs');
  assert.ok(schema.includes('idempotencyKey'), 'ResetLog must include unique idempotencyKey');

  const migrationPath = path.join(
    projectRoot,
    'prisma',
    'migrations',
    '20261227000000_system_reset_management',
    'migration.sql'
  );
  assert.ok(fs.existsSync(migrationPath), 'Additive migration SQL file must exist');
  const sql = fs.readFileSync(migrationPath, 'utf8');
  assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS "reset_backups"'));
  assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS "reset_logs"'));
  assert.ok(!/DROP\s+TABLE|TRUNCATE/i.test(sql), 'Migration must be strictly non-destructive');
});

test('Server-Side Security: All system-reset API routes enforce system:reset permission and never use TRUNCATE', () => {
  const routeFiles = [
    'src/app/api/v1/admin/system-reset/route.ts',
    'src/app/api/v1/admin/system-reset/preview/route.ts',
    'src/app/api/v1/admin/system-reset/backup/route.ts',
    'src/app/api/v1/admin/system-reset/execute/route.ts',
    'src/app/api/v1/admin/system-reset/backups/[id]/download/route.ts',
  ];

  for (const rel of routeFiles) {
    const content = fs.readFileSync(path.join(projectRoot, rel), 'utf8');
    assert.ok(
      content.includes("requireAdminAuth(req, 'system:reset')"),
      `${rel} must enforce server-side requireAdminAuth(req, 'system:reset')`
    );
    assert.ok(
      !content.includes('SERVICE_ROLE'),
      `${rel} must not expose service-role keys`
    );
  }

  const engineSrc = fs.readFileSync(
    path.join(projectRoot, 'src', 'lib', 'systemReset', 'engine.ts'),
    'utf8'
  );
  assert.ok(!/TRUNCATE/i.test(engineSrc), 'Reset engine must NEVER use TRUNCATE');
  assert.ok(
    !engineSrc.includes('session_replication_role'),
    'Reset engine must NEVER disable foreign-key constraints'
  );
  assert.ok(
    engineSrc.includes('assertNotProtectedModel'),
    'Reset engine must enforce hard-coded protected table guard before every delete'
  );
  assert.ok(
    engineSrc.includes('verifyStoredBackupIntegrity'),
    'Reset engine must block execution if backup is missing or fails verification'
  );
  assert.ok(
    engineSrc.includes('comparePassword'),
    'Reset engine must enforce administrator password reauthentication'
  );
});

test('Admin UI Location: Accessible under Admin Panel -> Settings -> System Reset & Data Management', () => {
  const settingsPage = fs.readFileSync(
    path.join(projectRoot, 'src', 'app', 'admin', 'settings', 'page.tsx'),
    'utf8'
  );
  assert.ok(settingsPage.includes('SystemResetCenter'), 'Settings page must integrate SystemResetCenter');
  assert.ok(settingsPage.includes('System Reset'), 'Settings page must expose System Reset tab');
  assert.ok(settingsPage.includes('Danger Zone'), 'Settings page must visually distinguish dangerous operations');

  const dedicatedPage = fs.readFileSync(
    path.join(projectRoot, 'src', 'app', 'admin', 'settings', 'system-reset', 'page.tsx'),
    'utf8'
  );
  assert.ok(dedicatedPage.includes('SystemResetCenter'), 'Dedicated /admin/settings/system-reset route must render SystemResetCenter');

  const uiComp = fs.readFileSync(
    path.join(projectRoot, 'src', 'components', 'admin', 'SystemResetCenter.tsx'),
    'utf8'
  );
  assert.ok(uiComp.includes('Generate &amp; Verify Excel Backup'), 'UI must include backup generation step');
  assert.ok(uiComp.includes('Administrator Password Reauthentication'), 'UI must require password reauthentication');
  assert.ok(uiComp.includes('Permanent Reset Execution Report'), 'UI must render permanent execution report');
  assert.ok(uiComp.includes('Permanent Reset Execution History'), 'UI must render reset history table');
  assert.ok(uiComp.includes('Verified Excel Backup Archive'), 'UI must render backup download section');
});

// =========================================================================
// 2. ISOLATED SAMPLE DATABASE END-TO-END TESTS (ALL 6 RESET OPERATIONS)
// =========================================================================

test('Isolated Sample DB: Protected table guard blocks deletion of Product, Customer, Seller, User, SystemSetting, ResetLog', async () => {
  const { assertNotProtectedModel, ProtectedTableViolationError, PROTECTED_MODELS } = await import(
    '../src/lib/systemReset/config.ts'
  );

  for (const model of [
    'product',
    'productCategory',
    'brand',
    'part',
    'customerProfile',
    'sellerProfile',
    'user',
    'systemSetting',
    'resetLog',
    'resetBackup',
    'auditLog',
  ]) {
    assert.ok(PROTECTED_MODELS.has(model), `${model} must be in PROTECTED_MODELS`);
    assert.throws(
      () => assertNotProtectedModel(model),
      ProtectedTableViolationError,
      `assertNotProtectedModel must throw for ${model}`
    );
  }
});

test('Isolated Sample DB: Excel backup generation, XLSX re-parse integrity, and SHA-256 verification', async () => {
  const { generateAndVerifyBackup, verifyStoredBackupIntegrity } = await import(
    '../src/lib/systemReset/backup.ts'
  );

  const pwHash = await bcrypt.hash('SecretAdmin#2026', 10);
  const db = createIsolatedSampleDb(pwHash);

  const backup = await generateAndVerifyBackup(db, 'INVENTORY_RESET', {
    id: 'usr_admin',
    name: 'Super Admin',
  });

  assert.equal(backup.verified, true);
  assert.ok(backup.backupCode.startsWith('BKP-'));
  assert.ok(backup.fileSizeBytes > 500);
  assert.equal(backup.recordCounts.Product, 2);
  assert.equal(backup.recordCounts.Part, 1);
  assert.equal(backup.recordCounts.StockMovement, 3);
  assert.equal(backup.financialTotals.productStockUnitsBeforeReset, 20);

  // Verify the stored XLSX buffer can be parsed by ExcelJS independently
  const saved = await db.resetBackup.findUnique({ where: { id: backup.backupId } });
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(saved.fileDataBase64, 'base64'));
  assert.ok(wb.getWorksheet('Backup_Summary'), 'Backup_Summary worksheet must exist');
  assert.ok(wb.getWorksheet('Product'), 'Product snapshot worksheet must exist');
  assert.equal(wb.getWorksheet('Product').actualRowCount - 1, 2);

  // Valid backup passes integrity check
  const checkOk = await verifyStoredBackupIntegrity(db, backup.backupId, 'INVENTORY_RESET');
  assert.equal(checkOk.valid, true);

  // Wrong resetType is rejected
  const checkWrongType = await verifyStoredBackupIntegrity(db, backup.backupId, 'ACCOUNTING_RESET');
  assert.equal(checkWrongType.valid, false);

  // Tampered checksum is rejected
  db._state.resetBackup[0].sha256Checksum = '0'.repeat(64);
  const checkTampered = await verifyStoredBackupIntegrity(db, backup.backupId, 'INVENTORY_RESET');
  assert.equal(checkTampered.valid, false);
});

test('Isolated Sample DB: Inventory Reset sets stock=0 WITHOUT deleting products or altering IDs/prices/images', async () => {
  const { generateAndVerifyBackup } = await import('../src/lib/systemReset/backup.ts');
  const { getResetPreview, executeSystemReset } = await import('../src/lib/systemReset/engine.ts');

  const pwHash = await bcrypt.hash('SecretAdmin#2026', 10);
  const db = createIsolatedSampleDb(pwHash);

  const preview = await getResetPreview(db, 'INVENTORY_RESET');
  assert.equal(preview.totalEstimatedRecordsToDelete, 4); // 3 StockMovement + 1 ProductSerial
  assert.equal(preview.totalEstimatedRecordsToZero, 3); // 2 Product + 1 Part

  const backup = await generateAndVerifyBackup(db, 'INVENTORY_RESET', {
    id: 'usr_admin',
    name: 'Super Admin',
  });

  // Must reject missing/wrong password
  await assert.rejects(
    () =>
      executeSystemReset(db, {
        resetType: 'INVENTORY_RESET',
        backupId: backup.backupId,
        password: 'wrong-password',
        confirmationPhrase: 'RESET INVENTORY STOCK',
        idempotencyKey: 'idem-inv-fail-pw',
        admin: { id: 'usr_admin', name: 'Super Admin', email: 'admin@needelectro.com', role: 'SUPER_ADMIN' },
      }),
    /INVALID_PASSWORD/
  );

  // Must reject wrong typed confirmation
  await assert.rejects(
    () =>
      executeSystemReset(db, {
        resetType: 'INVENTORY_RESET',
        backupId: backup.backupId,
        password: 'SecretAdmin#2026',
        confirmationPhrase: 'WRONG PHRASE',
        idempotencyKey: 'idem-inv-fail-phrase',
        admin: { id: 'usr_admin', name: 'Super Admin', email: 'admin@needelectro.com', role: 'SUPER_ADMIN' },
      }),
    /CONFIRMATION_MISMATCH/
  );

  // Must reject missing backup
  await assert.rejects(
    () =>
      executeSystemReset(db, {
        resetType: 'INVENTORY_RESET',
        backupId: '',
        password: 'SecretAdmin#2026',
        confirmationPhrase: 'RESET INVENTORY STOCK',
        idempotencyKey: 'idem-inv-fail-bkp',
        admin: { id: 'usr_admin', name: 'Super Admin', email: 'admin@needelectro.com', role: 'SUPER_ADMIN' },
      }),
    /BACKUP_VERIFICATION_REQUIRED/
  );

  // Valid execution
  const report = await executeSystemReset(db, {
    resetType: 'INVENTORY_RESET',
    backupId: backup.backupId,
    password: 'SecretAdmin#2026',
    confirmationPhrase: 'RESET INVENTORY STOCK',
    idempotencyKey: 'idem-inv-success-001',
    admin: { id: 'usr_admin', name: 'Super Admin', email: 'admin@needelectro.com', role: 'SUPER_ADMIN' },
  });

  assert.equal(report.status, 'COMPLETED');
  assert.equal(report.verificationResults.passed, true);
  assert.equal(report.verificationResults.inventoryZeroed, true);
  assert.equal(report.verificationResults.protectedDataIntact, true);

  // Verify Products preserved 100% with stock === 0
  assert.equal(db._state.product.length, 2, 'Zero products may be deleted');
  assert.equal(db._state.product[0].id, 'prod_1');
  assert.equal(db._state.product[0].price, 65000);
  assert.equal(db._state.product[0].images, '/images/hp450.jpg');
  assert.equal(db._state.product[0].stock, 0);
  assert.equal(db._state.product[1].stock, 0);
  assert.equal(db._state.part[0].stock, 0);
  assert.equal(db._state.stockMovement.length, 0);
  assert.equal(db._state.productSerial.length, 0);

  // Idempotency: re-running with same key replays report without error or re-execution
  const replay = await executeSystemReset(db, {
    resetType: 'INVENTORY_RESET',
    backupId: backup.backupId,
    password: 'SecretAdmin#2026',
    confirmationPhrase: 'RESET INVENTORY STOCK',
    idempotencyKey: 'idem-inv-success-001',
    admin: { id: 'usr_admin', name: 'Super Admin', email: 'admin@needelectro.com', role: 'SUPER_ADMIN' },
  });
  assert.equal(replay.replayedFromIdempotency, true);
  assert.equal(replay.resetId, report.resetId);
});

test('Isolated Sample DB: Accounting, Sales, Purchase, Expense, and Complete Business Resets all pass FK & Protected Data checks', async () => {
  const { generateAndVerifyBackup } = await import('../src/lib/systemReset/backup.ts');
  const { executeSystemReset } = await import('../src/lib/systemReset/engine.ts');
  const { RESET_OPERATIONS } = await import('../src/lib/systemReset/config.ts');

  const pwHash = await bcrypt.hash('SecretAdmin#2026', 10);
  const admin = { id: 'usr_admin', name: 'Super Admin', email: 'admin@needelectro.com', role: 'SUPER_ADMIN' };

  const types = [
    'ACCOUNTING_RESET',
    'SALES_HISTORY_RESET',
    'PURCHASE_HISTORY_RESET',
    'EXPENSE_HISTORY_RESET',
    'COMPLETE_BUSINESS_RESET',
  ];

  for (const resetType of types) {
    const db = createIsolatedSampleDb(pwHash);
    const backup = await generateAndVerifyBackup(db, resetType, { id: admin.id, name: admin.name });
    const report = await executeSystemReset(db, {
      resetType,
      backupId: backup.backupId,
      password: 'SecretAdmin#2026',
      confirmationPhrase: RESET_OPERATIONS[resetType].confirmationPhrase,
      idempotencyKey: `idem-${resetType.toLowerCase()}-${crypto.randomBytes(4).toString('hex')}`,
      admin,
    });

    assert.equal(report.status, 'COMPLETED', `${resetType} must complete cleanly`);
    assert.equal(report.verificationResults.passed, true, `${resetType} post-reset verification must pass`);
    assert.equal(report.verificationResults.protectedDataIntact, true, `${resetType} must preserve all protected tables`);

    // Assert protected catalogue, profiles, admins, settings, and reset logs/backups are intact
    assert.equal(db._state.product.length, 2, `${resetType} must never delete products`);
    assert.equal(db._state.productCategory.length, 1, `${resetType} must never delete categories`);
    assert.equal(db._state.brand.length, 1, `${resetType} must never delete brands`);
    assert.equal(db._state.customerProfile.length, 1, `${resetType} must never delete customers`);
    assert.equal(db._state.sellerProfile.length, 1, `${resetType} must never delete suppliers`);
    assert.equal(db._state.user.length, 3, `${resetType} must never delete admin/user accounts`);
    assert.equal(db._state.resetLog.length, 1, `${resetType} must preserve immutable reset_logs`);
    assert.equal(db._state.resetBackup.length, 1, `${resetType} must preserve verified reset_backups`);
  }
});

test('Isolated Sample DB: Concurrency lock blocks overlapping reset execution', async () => {
  const { acquireResetLock, releaseResetLock, assertNoActiveResetLock } = await import(
    '../src/lib/systemReset/lock.ts'
  );

  const db = createIsolatedSampleDb('hash');
  await acquireResetLock(db, {
    resetId: 'RST-LOCK-TEST',
    resetType: 'ACCOUNTING_RESET',
    adminId: 'usr_admin',
    adminName: 'Super Admin',
  });

  await assert.rejects(
    () =>
      acquireResetLock(db, {
        resetId: 'RST-OTHER',
        resetType: 'SALES_HISTORY_RESET',
        adminId: 'usr_admin',
        adminName: 'Super Admin',
      }),
    /CONCURRENT_RESET_BLOCKED/
  );

  await assert.rejects(() => assertNoActiveResetLock(db), /SYSTEM_MAINTENANCE_LOCK/);

  await releaseResetLock(db, 'RST-LOCK-TEST');
  await assert.doesNotReject(() => assertNoActiveResetLock(db));
});
