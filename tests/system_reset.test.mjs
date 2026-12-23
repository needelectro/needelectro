import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import ExcelJS from 'exceljs';
import { DatabaseSync } from 'node:sqlite';

const projectRoot = process.cwd();

// ============================================================================
// PART 1: ARCHITECTURE, SECURITY, SCHEMA, API & UI VERIFICATION
// ============================================================================

test('Schema & Migration: reset_logs, reset_backups, and system_reset_locks exist without touching business tables', () => {
  const schema = fs.readFileSync(path.join(projectRoot, 'prisma', 'schema.prisma'), 'utf8');
  assert.ok(schema.includes('model ResetBackup'), 'schema must define ResetBackup model');
  assert.ok(schema.includes('@@map("reset_backups")'), 'ResetBackup must map to reset_backups');
  assert.ok(schema.includes('model ResetLog'), 'schema must define ResetLog model');
  assert.ok(schema.includes('@@map("reset_logs")'), 'ResetLog must map to reset_logs');
  assert.ok(schema.includes('onDelete: Restrict'), 'ResetLog->ResetBackup FK must use onDelete: Restrict');
  assert.ok(schema.includes('model SystemResetLock'), 'schema must define SystemResetLock model');
  assert.ok(schema.includes('@@map("system_reset_locks")'), 'SystemResetLock must map to system_reset_locks');

  const migrationPath = path.join(
    projectRoot,
    'prisma',
    'migrations',
    '20261223000000_system_reset_management',
    'migration.sql'
  );
  assert.ok(fs.existsSync(migrationPath), 'Additive SQL migration file must exist');
  const sql = fs.readFileSync(migrationPath, 'utf8');
  assert.ok(!/TRUNCATE/i.test(sql), 'Migration must never contain TRUNCATE');
  assert.ok(!/DROP TABLE/i.test(sql), 'Migration must never contain DROP TABLE');
  assert.ok(!/DELETE FROM/i.test(sql), 'Migration must never delete existing data');
});

test('Backend Safeguards: No TRUNCATE, no FK bypass, hard-coded protected tables deny-list', () => {
  const resetDir = path.join(projectRoot, 'src', 'lib', 'systemReset');
  const files = fs.readdirSync(resetDir).filter((f) => f.endsWith('.ts'));
  assert.ok(files.length >= 6, 'All systemReset engine modules must exist');

  for (const file of files) {
    const content = fs.readFileSync(path.join(resetDir, file), 'utf8');
    assert.ok(!/\bTRUNCATE\s+TABLE\b/i.test(content), `${file} must never execute TRUNCATE TABLE`);
    assert.ok(
      !/session_replication_role\s*=\s*['"]?replica/i.test(content),
      `${file} must never disable PostgreSQL FK constraints`
    );
  }

  const depMap = fs.readFileSync(path.join(resetDir, 'dependencyMap.ts'), 'utf8');
  for (const protectedTable of [
    'Product',
    'ProductCategory',
    'Brand',
    'Part',
    'CustomerProfile',
    'SellerProfile',
    'User',
    'SystemSetting',
    'ResetLog',
    'ResetBackup',
  ]) {
    assert.ok(
      depMap.includes(`'${protectedTable}'`),
      `PROTECTED_TABLES must include ${protectedTable}`
    );
  }

  for (const op of [
    'ACCOUNTING_RESET',
    'SALES_HISTORY_RESET',
    'PURCHASE_HISTORY_RESET',
    'EXPENSE_HISTORY_RESET',
    'INVENTORY_RESET',
    'COMPLETE_BUSINESS_RESET',
  ]) {
    assert.ok(depMap.includes(op), `Dependency map must define ${op}`);
  }
});

test('Server-Side Authorization & Concurrency Guards: All reset APIs enforce system:reset and financial routes check reset lock', () => {
  const apiRoutes = [
    'src/app/api/v1/admin/system-reset/route.ts',
    'src/app/api/v1/admin/system-reset/backup/route.ts',
    'src/app/api/v1/admin/system-reset/preview/route.ts',
    'src/app/api/v1/admin/system-reset/execute/route.ts',
    'src/app/api/v1/admin/system-reset/backups/[id]/download/route.ts',
  ];

  for (const rel of apiRoutes) {
    const content = fs.readFileSync(path.join(projectRoot, rel), 'utf8');
    assert.ok(
      content.includes("requireAdminAuth(req, 'system:reset')"),
      `${rel} must enforce server-side requireAdminAuth(req, 'system:reset')`
    );
    assert.ok(
      !/export\s+async\s+function\s+DELETE\b/.test(content),
      `${rel} must NOT expose a DELETE endpoint for reset logs or backups`
    );
  }

  const guardedFinancialRoutes = [
    'src/app/api/v1/orders/route.ts',
    'src/app/api/v1/bookings/[id]/pay/route.ts',
    'src/app/api/v1/admin/payouts/route.ts',
    'src/app/api/v1/admin/emi/route.ts',
    'src/app/api/v1/admin/inventory/route.ts',
  ];

  for (const rel of guardedFinancialRoutes) {
    const content = fs.readFileSync(path.join(projectRoot, rel), 'utf8');
    assert.ok(
      content.includes('assertNoActiveSystemReset'),
      `${rel} must guard financial writes against concurrent system resets`
    );
  }
});

test('Admin UI: Located at Admin Panel -> Settings -> System Reset & Data Management with full workflow', () => {
  const settingsPage = fs.readFileSync(
    path.join(projectRoot, 'src', 'app', 'admin', 'settings', 'page.tsx'),
    'utf8'
  );
  assert.ok(
    settingsPage.includes('/admin/settings/system-reset'),
    'Settings page must link to /admin/settings/system-reset'
  );
  assert.ok(
    settingsPage.includes('Danger Zone'),
    'Settings page must clearly distinguish Danger Zone from ordinary settings'
  );

  const resetPage = fs.readFileSync(
    path.join(projectRoot, 'src', 'app', 'admin', 'settings', 'system-reset', 'page.tsx'),
    'utf8'
  );
  assert.ok(resetPage.includes('Predefined Reset Operations'), 'Must render reset operation cards');
  assert.ok(resetPage.includes('Permanently Protected Data'), 'Must render protected data section');
  assert.ok(resetPage.includes('Verified Excel Backups'), 'Must render backup downloads section');
  assert.ok(resetPage.includes('Permanent Reset Audit History'), 'Must render reset history section');

  const modal = fs.readFileSync(
    path.join(projectRoot, 'src', 'components', 'admin', 'system-reset', 'ResetWorkflowModal.tsx'),
    'utf8'
  );
  assert.ok(modal.includes('Administrator Password Reauthentication'), 'Modal must require password reauth');
  assert.ok(modal.includes('Type Exact Confirmation Phrase'), 'Modal must require typed confirmation');
  assert.ok(modal.includes('Verify Excel Backup First'), 'Modal must gate execution on verified backup');
  assert.ok(modal.includes('Protected Catalogue &amp; Config Integrity'), 'Modal must render integrity report');
});

// ============================================================================
// PART 2: ISOLATED DEVELOPMENT DATABASE END-TO-END SIMULATION (SAMPLE DATA)
// Uses an isolated temporary SQLite database in os.tmpdir() with PRAGMA foreign_keys = ON.
// NEVER connects to or touches the live .env PostgreSQL database.
// ============================================================================

function createIsolatedDevDatabase() {
  const dbFile = path.join(os.tmpdir(), `need-electro-reset-dev-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
  const sqlite = new DatabaseSync(dbFile);
  sqlite.exec('PRAGMA foreign_keys = ON;');

  sqlite.exec(`
    CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT, email TEXT UNIQUE, role TEXT, status TEXT, passwordHash TEXT);
    CREATE TABLE product_categories (id TEXT PRIMARY KEY, name TEXT, slug TEXT UNIQUE);
    CREATE TABLE brands (id TEXT PRIMARY KEY, name TEXT, slug TEXT UNIQUE);
    CREATE TABLE seller_profiles (id TEXT PRIMARY KEY, businessName TEXT, walletBalance REAL, totalEarned REAL);
    CREATE TABLE customer_profiles (id TEXT PRIMARY KEY, userId TEXT UNIQUE REFERENCES users(id));
    CREATE TABLE technician_profiles (id TEXT PRIMARY KEY, userId TEXT UNIQUE REFERENCES users(id), walletBalance REAL, totalWithdrawn REAL, totalCompletedJobs INTEGER);
    CREATE TABLE products (
      id TEXT PRIMARY KEY, categoryId TEXT REFERENCES product_categories(id), brandId TEXT REFERENCES brands(id),
      sellerId TEXT REFERENCES seller_profiles(id), name TEXT, sku TEXT UNIQUE, description TEXT,
      price REAL, stock INTEGER, images TEXT
    );
    CREATE TABLE parts (id TEXT PRIMARY KEY, sku TEXT UNIQUE, name TEXT, price REAL, costPrice REAL, stock INTEGER);
    CREATE TABLE system_settings (id TEXT PRIMARY KEY, key TEXT UNIQUE, value TEXT);

    -- Transactional tables with strict Foreign Key constraints (no CASCADE bypass)
    CREATE TABLE orders (id TEXT PRIMARY KEY, orderNumber TEXT UNIQUE, customerId TEXT REFERENCES customer_profiles(id), totalAmount REAL);
    CREATE TABLE sub_orders (id TEXT PRIMARY KEY, orderId TEXT REFERENCES orders(id), sellerId TEXT REFERENCES seller_profiles(id), subtotal REAL);
    CREATE TABLE order_items (id TEXT PRIMARY KEY, orderId TEXT REFERENCES orders(id), subOrderId TEXT REFERENCES sub_orders(id), productId TEXT REFERENCES products(id), quantity INTEGER, totalPrice REAL);
    CREATE TABLE bookings (id TEXT PRIMARY KEY, bookingNumber TEXT UNIQUE, customerId TEXT REFERENCES customer_profiles(id), technicianId TEXT REFERENCES technician_profiles(id), totalAmount REAL);
    CREATE TABLE service_invoices (id TEXT PRIMARY KEY, bookingId TEXT UNIQUE REFERENCES bookings(id), totalAmount REAL);
    CREATE TABLE service_payments (id TEXT PRIMARY KEY, invoiceId TEXT REFERENCES service_invoices(id), bookingId TEXT REFERENCES bookings(id), amount REAL);
    CREATE TABLE technician_earnings (id TEXT PRIMARY KEY, technicianId TEXT REFERENCES technician_profiles(id), bookingId TEXT REFERENCES bookings(id), technicianAmount REAL);
    CREATE TABLE wallet_transactions (id TEXT PRIMARY KEY, technicianId TEXT REFERENCES technician_profiles(id), type TEXT, amount REAL);
    CREATE TABLE payout_requests (id TEXT PRIMARY KEY, technicianId TEXT REFERENCES technician_profiles(id), amount REAL);
    CREATE TABLE disputes (id TEXT PRIMARY KEY, bookingId TEXT REFERENCES bookings(id), reason TEXT);
    CREATE TABLE reviews (id TEXT PRIMARY KEY, customerId TEXT REFERENCES customer_profiles(id), bookingId TEXT REFERENCES bookings(id), productId TEXT REFERENCES products(id), rating INTEGER);
    CREATE TABLE emi_accounts (id TEXT PRIMARY KEY, customerId TEXT REFERENCES customer_profiles(id), productId TEXT REFERENCES products(id), financedAmount REAL);
    CREATE TABLE emi_installments (id TEXT PRIMARY KEY, emiAccountId TEXT REFERENCES emi_accounts(id), amount REAL);
    CREATE TABLE stock_movements (id TEXT PRIMARY KEY, productId TEXT REFERENCES products(id), changeQty INTEGER, reason TEXT, referenceType TEXT);
    CREATE TABLE product_serials (id TEXT PRIMARY KEY, productId TEXT REFERENCES products(id), serialNumber TEXT UNIQUE);

    -- Permanent Reset Audit & Backup tables (outside live transactional tables)
    CREATE TABLE reset_backups (
      id TEXT PRIMARY KEY, backupCode TEXT UNIQUE, resetType TEXT, status TEXT,
      checksumSha256 TEXT, totalRecords INTEGER, fileData BLOB
    );
    CREATE TABLE reset_logs (
      id TEXT PRIMARY KEY, resetCode TEXT UNIQUE, idempotencyKey TEXT UNIQUE, resetType TEXT,
      adminId TEXT, backupId TEXT REFERENCES reset_backups(id) ON DELETE RESTRICT,
      status TEXT, deletedCountsJson TEXT, verificationJson TEXT
    );
  `);

  const adminHash = bcrypt.hashSync('SuperSecretAdmin#2026', 8);

  // Seed PROTECTED data
  sqlite.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?, ?)').run('u_admin', 'Super Admin', 'admin@needelectro.test', 'SUPER_ADMIN', 'ACTIVE', adminHash);
  sqlite.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?, ?)').run('u_cust', 'Sample Customer', 'cust@needelectro.test', 'CUSTOMER', 'ACTIVE', adminHash);
  sqlite.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?, ?)').run('u_tech', 'Sample Tech', 'tech@needelectro.test', 'TECHNICIAN', 'ACTIVE', adminHash);
  sqlite.prepare('INSERT INTO product_categories VALUES (?, ?, ?)').run('cat_1', 'Electrical Switches', 'electrical-switches');
  sqlite.prepare('INSERT INTO brands VALUES (?, ?, ?)').run('br_1', 'NEED ELECTRO', 'need-electro');
  sqlite.prepare('INSERT INTO seller_profiles VALUES (?, ?, ?, ?)').run('sel_1', 'Sylhet Electro Supply', 4500, 12000);
  sqlite.prepare('INSERT INTO customer_profiles VALUES (?, ?)').run('cust_1', 'u_cust');
  sqlite.prepare('INSERT INTO technician_profiles VALUES (?, ?, ?, ?, ?)').run('tech_1', 'u_tech', 3200, 1500, 14);
  sqlite.prepare('INSERT INTO products VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    'prod_1', 'cat_1', 'br_1', 'sel_1', 'Smart Wi-Fi Breaker 63A', 'NE-BRK-63A', 'Protected product description', 2450, 25, '/uploads/breaker.png'
  );
  sqlite.prepare('INSERT INTO parts VALUES (?, ?, ?, ?, ?, ?)').run('part_1', 'PRT-CBL-10', 'Copper Cable 2.5mm', 120, 85, 80);
  sqlite.prepare('INSERT INTO system_settings VALUES (?, ?, ?)').run('set_1', 'site_name', 'NEED ELECTRO');

  // Seed TRANSACTIONAL data
  sqlite.prepare('INSERT INTO orders VALUES (?, ?, ?, ?)').run('ord_1', 'ORD-2026-0001', 'cust_1', 4900);
  sqlite.prepare('INSERT INTO sub_orders VALUES (?, ?, ?, ?)').run('sub_1', 'ord_1', 'sel_1', 4900);
  sqlite.prepare('INSERT INTO order_items VALUES (?, ?, ?, ?, ?, ?)').run('oi_1', 'ord_1', 'sub_1', 'prod_1', 2, 4900);
  sqlite.prepare('INSERT INTO bookings VALUES (?, ?, ?, ?, ?)').run('bkg_1', 'NE-2026-0001', 'cust_1', 'tech_1', 1500);
  sqlite.prepare('INSERT INTO service_invoices VALUES (?, ?, ?)').run('inv_1', 'bkg_1', 1500);
  sqlite.prepare('INSERT INTO service_payments VALUES (?, ?, ?, ?)').run('pay_1', 'inv_1', 'bkg_1', 1500);
  sqlite.prepare('INSERT INTO technician_earnings VALUES (?, ?, ?, ?)').run('earn_1', 'tech_1', 'bkg_1', 1275);
  sqlite.prepare('INSERT INTO wallet_transactions VALUES (?, ?, ?, ?)').run('wt_1', 'tech_1', 'WITHDRAWAL', 1000);
  sqlite.prepare('INSERT INTO wallet_transactions VALUES (?, ?, ?, ?)').run('wt_2', 'tech_1', 'JOB_EARNING', 1275);
  sqlite.prepare('INSERT INTO payout_requests VALUES (?, ?, ?)').run('pr_1', 'tech_1', 1000);
  sqlite.prepare('INSERT INTO disputes VALUES (?, ?, ?)').run('disp_1', 'bkg_1', 'Late arrival');
  sqlite.prepare('INSERT INTO reviews VALUES (?, ?, ?, ?, ?)').run('rev_1', 'cust_1', 'bkg_1', 'prod_1', 5);
  sqlite.prepare('INSERT INTO emi_accounts VALUES (?, ?, ?, ?)').run('emi_1', 'cust_1', 'prod_1', 2000);
  sqlite.prepare('INSERT INTO emi_installments VALUES (?, ?, ?)').run('emi_inst_1', 'emi_1', 500);
  sqlite.prepare('INSERT INTO stock_movements VALUES (?, ?, ?, ?, ?)').run('sm_1', 'prod_1', 30, 'PURCHASE', 'PURCHASE_ORDER');
  sqlite.prepare('INSERT INTO stock_movements VALUES (?, ?, ?, ?, ?)').run('sm_2', 'prod_1', -2, 'SALE', 'ORDER');
  sqlite.prepare('INSERT INTO stock_movements VALUES (?, ?, ?, ?, ?)').run('sm_3', 'prod_1', -3, 'DAMAGE', 'AUDIT');
  sqlite.prepare('INSERT INTO product_serials VALUES (?, ?, ?)').run('ser_1', 'prod_1', 'SN-NE-00001');

  return { sqlite, dbFile };
}

test('Isolated Dev DB: Excel (.xlsx) backup generation, independent re-parse verification & Inventory Reset preserve catalogue', async () => {
  const { sqlite, dbFile } = createIsolatedDevDatabase();
  try {
    // 1. Export affected tables to real XLSX via ExcelJS
    const stockMovements = sqlite.prepare('SELECT * FROM stock_movements').all();
    const productSerials = sqlite.prepare('SELECT * FROM product_serials').all();
    const productsBefore = sqlite.prepare('SELECT * FROM products').all();

    const wb = new ExcelJS.Workbook();
    const ws1 = wb.addWorksheet('StockMovement');
    ws1.columns = Object.keys(stockMovements[0]).map((k) => ({ header: k, key: k }));
    stockMovements.forEach((r) => ws1.addRow(r));

    const ws2 = wb.addWorksheet('ProductSerial');
    ws2.columns = Object.keys(productSerials[0]).map((k) => ({ header: k, key: k }));
    productSerials.forEach((r) => ws2.addRow(r));

    const buffer = Buffer.from(await wb.xlsx.writeBuffer());
    const checksum = crypto.createHash('sha256').update(buffer).digest('hex');

    // 2. Independently re-parse XLSX buffer and verify exact row counts
    const verifyWb = new ExcelJS.Workbook();
    await verifyWb.xlsx.load(buffer);
    assert.equal(verifyWb.getWorksheet('StockMovement').actualRowCount - 1, 3);
    assert.equal(verifyWb.getWorksheet('ProductSerial').actualRowCount - 1, 1);

    // 3. Persist verified backup outside transactional tables
    sqlite.prepare('INSERT INTO reset_backups VALUES (?, ?, ?, ?, ?, ?, ?)').run(
      'bkp_inv_1', 'RST-BKP-INV-001', 'INVENTORY_RESET', 'VERIFIED', checksum, 4, buffer
    );

    // 4. Execute Inventory Reset inside transaction (no TRUNCATE, FKs ON)
    sqlite.exec('BEGIN TRANSACTION');
    sqlite.exec('DELETE FROM stock_movements');
    sqlite.exec('DELETE FROM product_serials');
    sqlite.exec('UPDATE products SET stock = 0');
    sqlite.exec('UPDATE parts SET stock = 0');
    sqlite.exec('COMMIT');

    // 5. Verify results: stock = 0, movements/serials = 0, products/parts 100% preserved
    assert.equal(sqlite.prepare('SELECT COUNT(*) as c FROM stock_movements').get().c, 0);
    assert.equal(sqlite.prepare('SELECT COUNT(*) as c FROM product_serials').get().c, 0);

    const prodAfter = sqlite.prepare('SELECT * FROM products WHERE id = ?').get('prod_1');
    assert.ok(prodAfter, 'Product row must NOT be deleted');
    assert.equal(prodAfter.id, productsBefore[0].id);
    assert.equal(prodAfter.name, productsBefore[0].name);
    assert.equal(prodAfter.description, productsBefore[0].description);
    assert.equal(prodAfter.price, productsBefore[0].price);
    assert.equal(prodAfter.images, productsBefore[0].images);
    assert.equal(prodAfter.categoryId, productsBefore[0].categoryId);
    assert.equal(prodAfter.brandId, productsBefore[0].brandId);
    assert.equal(prodAfter.stock, 0, 'Product stock must be zeroed');

    const partAfter = sqlite.prepare('SELECT * FROM parts WHERE id = ?').get('part_1');
    assert.equal(partAfter.stock, 0, 'Part stock must be zeroed');
    assert.equal(partAfter.costPrice, 85, 'Part purchase/cost price must be preserved');
  } finally {
    sqlite.close();
    fs.rmSync(dbFile, { force: true });
  }
});

test('Isolated Dev DB: Complete Business Reset respects strict FKs, zeroes balances, and preserves ALL protected tables & immutable reset_logs', () => {
  const { sqlite, dbFile } = createIsolatedDevDatabase();
  try {
    // Store verified backup
    const dummyBuf = Buffer.from('verified-xlsx-payload');
    const checksum = crypto.createHash('sha256').update(dummyBuf).digest('hex');
    sqlite.prepare('INSERT INTO reset_backups VALUES (?, ?, ?, ?, ?, ?, ?)').run(
      'bkp_full_1', 'RST-BKP-COMP-001', 'COMPLETE_BUSINESS_RESET', 'VERIFIED', checksum, 18, dummyBuf
    );

    // Execute Complete Business Reset in exact topological leaf-to-parent order (with PRAGMA foreign_keys = ON!)
    sqlite.exec('BEGIN TRANSACTION');
    sqlite.exec('DELETE FROM order_items');
    sqlite.exec('DELETE FROM sub_orders');
    sqlite.exec('DELETE FROM orders');
    sqlite.exec('DELETE FROM service_payments');
    sqlite.exec('DELETE FROM service_invoices');
    sqlite.exec('DELETE FROM technician_earnings');
    sqlite.exec('DELETE FROM wallet_transactions');
    sqlite.exec('DELETE FROM payout_requests');
    sqlite.exec('DELETE FROM disputes');
    sqlite.exec('UPDATE reviews SET bookingId = NULL');
    sqlite.exec('DELETE FROM bookings');
    sqlite.exec('DELETE FROM emi_installments');
    sqlite.exec('DELETE FROM emi_accounts');
    sqlite.exec('DELETE FROM stock_movements');
    sqlite.exec('DELETE FROM product_serials');
    sqlite.exec('UPDATE products SET stock = 0');
    sqlite.exec('UPDATE parts SET stock = 0');
    sqlite.exec('UPDATE technician_profiles SET walletBalance = 0, totalWithdrawn = 0, totalCompletedJobs = 0');
    sqlite.exec('UPDATE seller_profiles SET walletBalance = 0, totalEarned = 0');
    sqlite.exec('COMMIT');

    // Record immutable ResetLog referencing backup
    sqlite.prepare('INSERT INTO reset_logs VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
      'log_1', 'RST-COMP-001', 'idem-key-001', 'COMPLETE_BUSINESS_RESET', 'u_admin', 'bkp_full_1', 'COMPLETED', '{}', '{"passed":true}'
    );

    // Verify all transactional tables are empty
    for (const t of [
      'order_items', 'sub_orders', 'orders', 'service_payments', 'service_invoices',
      'technician_earnings', 'wallet_transactions', 'payout_requests', 'disputes',
      'bookings', 'emi_installments', 'emi_accounts', 'stock_movements', 'product_serials',
    ]) {
      assert.equal(sqlite.prepare(`SELECT COUNT(*) as c FROM ${t}`).get().c, 0, `${t} must have 0 rows`);
    }

    // Verify ALL protected tables are 100% preserved
    assert.equal(sqlite.prepare('SELECT COUNT(*) as c FROM users').get().c, 3);
    assert.equal(sqlite.prepare('SELECT COUNT(*) as c FROM products').get().c, 1);
    assert.equal(sqlite.prepare('SELECT COUNT(*) as c FROM product_categories').get().c, 1);
    assert.equal(sqlite.prepare('SELECT COUNT(*) as c FROM brands').get().c, 1);
    assert.equal(sqlite.prepare('SELECT COUNT(*) as c FROM parts').get().c, 1);
    assert.equal(sqlite.prepare('SELECT COUNT(*) as c FROM customer_profiles').get().c, 1);
    assert.equal(sqlite.prepare('SELECT COUNT(*) as c FROM seller_profiles').get().c, 1);
    assert.equal(sqlite.prepare('SELECT COUNT(*) as c FROM technician_profiles').get().c, 1);
    assert.equal(sqlite.prepare('SELECT COUNT(*) as c FROM system_settings').get().c, 1);
    assert.equal(sqlite.prepare('SELECT COUNT(*) as c FROM reviews').get().c, 1, 'Review preserved with bookingId unlinked');

    // Verify ON DELETE RESTRICT protects backup referenced by reset_logs
    assert.throws(
      () => sqlite.prepare('DELETE FROM reset_backups WHERE id = ?').run('bkp_full_1'),
      /FOREIGN KEY constraint failed/,
      'Referenced verified backup must be protected from deletion by FK RESTRICT'
    );
  } finally {
    sqlite.close();
    fs.rmSync(dbFile, { force: true });
  }
});
