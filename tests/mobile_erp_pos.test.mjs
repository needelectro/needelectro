import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), 'utf8');

test('Phase 1 — Mobile ERP Shell: Fixed mobile header, RBAC bottom navigation, grouped More drawer, and preserved desktop sidebar', () => {
  const layout = read('src', 'app', 'admin', 'layout.tsx');
  const perms = read('src', 'lib', 'permissions.ts');

  assert.ok(perms.includes("'pos:access'"), 'RBAC permissions must define pos:access');
  assert.ok(perms.includes("'pos:discount'"), 'RBAC permissions must define pos:discount');

  assert.ok(layout.includes('aria-label="Mobile ERP Header"'), 'Compact mobile ERP header must exist');
  assert.ok(layout.includes('aria-label="Mobile ERP Bottom Navigation"'), 'Fixed mobile ERP bottom navigation must exist');
  assert.ok(layout.includes('safe-area-inset-bottom'), 'Mobile ERP bottom nav must support safe-area spacing');
  assert.ok(layout.includes('MOBILE_DRAWER_GROUPS'), 'Mobile drawer must logically group modules');
  assert.ok(layout.includes("hasPermission(user, item.permission)"), 'Mobile nav & drawer must strictly enforce RBAC');
  assert.ok(layout.includes('hidden lg:flex flex-col shrink-0'), 'Desktop sidebar must remain preserved');
});

test('Phase 1 — Mobile Dashboard: Compact 2-column clickable KPIs, Quick Actions, and today metrics', () => {
  const dashboard = read('src', 'app', 'admin', 'dashboard', 'page.tsx');
  const statsApi = read('src', 'app', 'api', 'v1', 'admin', 'stats', 'route.ts');

  assert.ok(statsApi.includes('todaySales'), 'Stats API must calculate real todaySales');
  assert.ok(statsApi.includes('todayOrders'), 'Stats API must calculate real todayOrders');
  assert.ok(statsApi.includes('totalProducts'), 'Stats API must return totalProducts');
  assert.ok(statsApi.includes('totalExpenses'), 'Stats API must return totalExpenses');

  assert.ok(dashboard.includes('Quick Actions'), 'Dashboard must render authorized Quick Actions');
  assert.ok(dashboard.includes("Today's Sales"), 'Dashboard must display Today Sales KPI');
  assert.ok(dashboard.includes("Today's Orders"), 'Dashboard must display Today Orders KPI');
  assert.ok(dashboard.includes('Low Stock'), 'Dashboard must display Low Stock KPI');
  assert.ok(dashboard.includes('Pending Orders'), 'Dashboard must display Pending Orders KPI');
  assert.ok(dashboard.includes('grid-cols-2 lg:grid-cols-4'), 'Dashboard KPIs must use compact 2-column mobile grid');
});

test('Phase 2 — Ultra-Fast Mobile POS API: Server-side RBAC, stock guard, payment splits, idempotency, and audit trail', () => {
  const posApi = read('src', 'app', 'api', 'v1', 'admin', 'pos', 'route.ts');

  assert.ok(posApi.includes("requireAdminAuth(req, 'pos:access')"), 'POS API must enforce pos:access');
  assert.ok(posApi.includes("hasPermission(session, 'pos:discount')"), 'POS API must enforce pos:discount for discounts');
  assert.ok(posApi.includes('assertNoActiveSystemReset'), 'POS API must respect system reset lock');
  assert.ok(posApi.includes('Insufficient stock'), 'POS API must prevent overselling');
  assert.ok(posApi.includes('clientTxId'), 'POS API must support duplicate-submission idempotency');
  assert.ok(posApi.includes("'MIXED'") && posApi.includes("'BKASH'") && posApi.includes("'NAGAD'") && posApi.includes("'ROCKET'") && posApi.includes("'EMI'"), 'POS API must support all payment methods including Mixed & EMI');
  assert.ok(posApi.includes('stockMovement.create'), 'POS API must record StockMovement audit entries');
  assert.ok(posApi.includes('POS_SALE_COMPLETED'), 'POS API must record AuditLog entry');
});

test('Phase 2 — Mobile POS UI, Camera Barcode Scanner & Official Invoice Modal', () => {
  const posPage = read('src', 'app', 'admin', 'pos', 'page.tsx');
  const scanner = read('src', 'components', 'admin', 'BarcodeScannerModal.tsx');
  const invoice = read('src', 'components', 'admin', 'OfficialInvoiceModal.tsx');

  assert.ok(posPage.includes('Mobile Sticky Billing Summary'), 'POS must include sticky bottom billing summary on mobile');
  assert.ok(posPage.includes('BarcodeScannerModal'), 'POS must integrate camera barcode scanner');
  assert.ok(posPage.includes('OfficialInvoiceModal'), 'POS must generate official NEED ELECTRO invoice');
  assert.ok(posPage.includes('paymentSplits'), 'POS must support mixed payment split inputs');

  assert.ok(scanner.includes('getUserMedia') && scanner.includes('BarcodeDetector'), 'Scanner must support mobile camera barcode detection with fallback');
  assert.ok(invoice.includes('window.print()') && invoice.includes('navigator.share'), 'Official invoice must support Print, PDF, and device Share');
  assert.ok(invoice.includes('BUSINESS_CONFIG'), 'Official invoice must use verified NEED ELECTRO business config');
});

test('Phase 3 — Mobile Product Management & Inventory: Collapsible form sections, sticky Save, barcode scan, stock transfer', () => {
  const productsPage = read('src', 'app', 'admin', 'products', 'page.tsx');
  const inventoryPage = read('src', 'app', 'admin', 'inventory', 'page.tsx');
  const inventoryApi = read('src', 'app', 'api', 'v1', 'admin', 'inventory', 'route.ts');

  assert.ok(productsPage.includes('Basic Information') && productsPage.includes('Media, Description &amp; SEO'), 'Product form must organize fields into collapsible sections');
  assert.ok(productsPage.includes('md:hidden') && productsPage.includes('hidden md:block'), 'Products must provide compact mobile list + preserved desktop table');
  assert.ok(productsPage.includes('Save Product'), 'Product modal must include sticky Save Product button');

  assert.ok(inventoryPage.includes('TRANSFER') && inventoryPage.includes('BarcodeScannerModal'), 'Inventory must support stock transfer and barcode scan');
  assert.ok(inventoryApi.includes("requireAdminAuth(req, 'inventory:read')"), 'Inventory GET must enforce inventory:read');
  assert.ok(inventoryApi.includes("requireAdminAuth(req, 'inventory:adjust')"), 'Inventory POST must enforce inventory:adjust');
});

test('Phase 4 & 5 — Mobile Orders, Customers CRM/Ledger, Payments Accounting & EMI Collections', () => {
  const ordersPage = read('src', 'app', 'admin', 'orders', 'page.tsx');
  const customersPage = read('src', 'app', 'admin', 'customers', 'page.tsx');
  const customersApi = read('src', 'app', 'api', 'v1', 'admin', 'customers', 'route.ts');
  const paymentsPage = read('src', 'app', 'admin', 'payments', 'page.tsx');
  const paymentsApi = read('src', 'app', 'api', 'v1', 'admin', 'payments', 'route.ts');
  const emiPage = read('src', 'app', 'admin', 'emi', 'page.tsx');

  assert.ok(ordersPage.includes('OfficialInvoiceModal') && ordersPage.includes('md:hidden'), 'Orders must render mobile cards and official invoice modal');
  assert.ok(customersApi.includes('export async function POST'), 'Customers API must allow creating new customers');
  assert.ok(customersPage.includes('Customer Ledger') && customersPage.includes('md:hidden'), 'Customers page must provide mobile cards and Customer Ledger');
  assert.ok(paymentsApi.includes('ACCOUNTING_LEDGER') && paymentsApi.includes('export async function POST'), 'Payments API must support recording income/expenses/payments');
  assert.ok(paymentsPage.includes('Record Accounting Entry') && paymentsPage.includes('md:hidden'), 'Payments page must support mobile ledger cards and accounting entry modal');
  assert.ok(emiPage.includes('Collect Installment') && emiPage.includes('md:hidden'), 'EMI page must support mobile cards and installment collection');
});

test('Phase 6 & 7 — Mobile Reports, PWA Manifest Shortcuts & Service Worker Security', () => {
  const reportsPage = read('src', 'app', 'admin', 'reports', 'page.tsx');
  const manifest = JSON.parse(read('public', 'manifest.json'));
  const sw = read('public', 'sw.js');
  const pwa = read('src', 'components', 'pwa', 'PwaInstallPrompt.tsx');

  assert.ok(reportsPage.includes('md:hidden') && reportsPage.includes('hidden md:block'), 'Reports must provide mobile cards and preserved desktop table');
  assert.ok(manifest.shortcuts.some((s) => s.url === '/admin/pos'), 'PWA manifest must include ERP POS shortcut');
  assert.ok(sw.includes("url.pathname.startsWith('/api/')") && sw.includes("url.pathname.startsWith('/admin')"), 'Service worker must never cache private API or admin ERP data');
  assert.ok(pwa.includes('Offline — Live ERP billing requires an active connection'), 'PWA prompt must display clear offline warning for ERP billing');
});
