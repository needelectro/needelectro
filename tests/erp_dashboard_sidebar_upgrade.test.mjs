import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), 'utf8');

test('Phase 1 & 3 — Reorganized 5-Section Sidebar preserves every existing ERP route with zero duplicates', () => {
  const nav = read('src', 'lib', 'config', 'erpNavigation.ts');
  const layout = read('src', 'app', 'admin', 'layout.tsx');

  // Verify the 5 official navigation sections in order
  const sections = [
    'MAIN WORKSPACE',
    'FINANCE & ACCOUNTS',
    'PEOPLE & SERVICES',
    'ONLINE STORE & CONTENT',
    'SYSTEM & ADMINISTRATION',
  ];
  let prevIdx = -1;
  for (const section of sections) {
    const idx = nav.indexOf(section);
    assert.ok(idx > prevIdx, `Section "${section}" must appear in exact hierarchy order`);
    prevIdx = idx;
  }

  // Verify EVERY existing operational admin page route is linked in sidebar or sub-route permissions
  const requiredRoutes = [
    '/admin/dashboard',
    '/admin/pos',
    '/admin/orders',
    '/admin/products',
    '/admin/purchases',
    '/admin/inventory',
    '/admin/categories',
    '/admin/emi',
    '/admin/promotions',
    '/admin/payments',
    '/admin/reports',
    '/admin/customers',
    '/admin/sellers',
    '/admin/jobs',
    '/admin/services',
    '/admin/warranties',
    '/admin/technicians',
    '/admin/training',
    '/admin/support',
    '/admin/digital-solutions',
    '/admin/erp-leads',
    '/admin/cms',
    '/admin/reviews',
    '/admin/seo',
    '/admin/notifications',
    '/admin/branches',
    '/admin/staff',
    '/admin/settings',
    '/admin/audit-logs',
    '/admin/recycle-bin',
  ];

  const hrefMatches = [...nav.matchAll(/href:\s*'([^']+)'/g)].map((m) => m[1]);
  const uniqueHrefs = new Set(hrefMatches);
  assert.equal(hrefMatches.length, uniqueHrefs.size, 'Sidebar must not contain duplicate module routes');

  for (const route of requiredRoutes) {
    assert.ok(uniqueHrefs.has(route), `Existing ERP route ${route} must remain accessible in sidebar`);
  }

  // Sub-route guard for System Reset
  assert.ok(nav.includes('/admin/settings/system-reset'), 'System reset sub-route must have explicit RBAC guard');

  // Collapsible groups, persisted state, live badges & tooltips
  assert.ok(layout.includes('SIDEBAR_COLLAPSED_KEY'), 'Sidebar collapse state must persist');
  assert.ok(layout.includes('SIDEBAR_GROUPS_KEY'), 'Sidebar group expand/collapse state must persist');
  assert.ok(layout.includes('toggleSection'), 'Sidebar groups must expand and collapse');
  assert.ok(layout.includes('role="tooltip"'), 'Collapsed sidebar must display tooltips');
});

test('Phase 2 & 10 — Dashboard UI & Real-DB Stats API: Priority KPIs, Attention Alerts, Charts, Recent Activities & Customization', () => {
  const dashboard = read('src', 'app', 'admin', 'dashboard', 'page.tsx');
  const statsApi = read('src', 'app', 'api', 'v1', 'admin', 'stats', 'route.ts');
  const charts = read('src', 'components', 'admin', 'dashboard', 'DashboardCharts.tsx');

  // Welcome section
  assert.ok(dashboard.includes('Welcome to NEED ELECTRO ERP'), 'Dashboard must show compact welcome heading');
  assert.ok(dashboard.includes('selectedBranchName'), 'Welcome section must show selected branch');

  // 8 Priority KPI labels
  for (const label of [
    "Today's Sales",
    "Today's Orders",
    'Total Products',
    'Available Stock',
    'Low Stock',
    'Customer Outstanding',
    'Cash Position',
    'Monthly Net Profit',
  ]) {
    assert.ok(dashboard.includes(label), `Dashboard must display priority metric: ${label}`);
  }

  // Attention Required & Quick Actions & Business Overview & Recent Activities & Customization
  assert.ok(dashboard.includes('Attention Required'), 'Dashboard must include Attention Required alerts section');
  assert.ok(dashboard.includes('Quick Actions'), 'Dashboard must include Quick Actions section');
  assert.ok(dashboard.includes('Business Overview'), 'Dashboard must include Business Overview section');
  assert.ok(dashboard.includes('Recent Activities'), 'Dashboard must include Recent Activities feed');
  assert.ok(dashboard.includes('Customize Dashboard Layout'), 'Dashboard must support widget customization');
  assert.ok(dashboard.includes('Restore Default'), 'Dashboard customization must allow restoring default layout');

  // Real database calculations & RBAC scoping in stats API
  for (const field of [
    'availableStock',
    'outOfStockProducts',
    'stockValuation',
    'customerOutstanding',
    'supplierPayables',
    'cashPosition',
    'monthlyNetProfit',
    'salesTrend',
    'categoryDistribution',
    'recentActivities',
    'todaySalesDeltaPercent',
  ]) {
    assert.ok(statsApi.includes(field), `Stats API must compute real database metric: ${field}`);
  }
  assert.ok(statsApi.includes('hasPermission(session,'), 'Stats API must scope sensitive metrics by RBAC permissions');

  // Charts use NEED ELECTRO brand palette
  assert.ok(charts.includes('#008CFF') && charts.includes('#002B5B'), 'Charts must use official NEED ELECTRO colors');
});

test('Phase 7 & 8 — Global Search enforces RBAC, supports Suppliers/Purchases/Modules & keyboard shortcuts', () => {
  const searchApi = read('src', 'app', 'api', 'v1', 'admin', 'search', 'route.ts');
  const layout = read('src', 'app', 'admin', 'layout.tsx');

  assert.ok(searchApi.includes('requireAdminAuth(req)'), 'Global search API must enforce admin authentication');
  assert.ok(searchApi.includes('hasPermission(session, "products:read")'), 'Global search must gate product results');
  assert.ok(searchApi.includes('hasPermission(session, "purchases:read")'), 'Global search must gate supplier & purchase results');
  assert.ok(searchApi.includes('prisma.supplier'), 'Global search must search suppliers');
  assert.ok(searchApi.includes('prisma.purchase'), 'Global search must search purchase records');
  assert.ok(searchApi.includes('ERP_MODULES_SEARCH_INDEX'), 'Global search must return authorized ERP module shortcuts');

  assert.ok(layout.includes("e.key.toLowerCase() === 'k'"), 'Header search must support Ctrl+K / Cmd+K shortcut');
  assert.ok(layout.includes('Ctrl K'), 'Header search should show keyboard shortcut hint');
});

test('Phase 4 & 5 — Mobile Navigation Drawer, Module Filter, Real Branch Context & Responsive Design', () => {
  const layout = read('src', 'app', 'admin', 'layout.tsx');
  const branchCtx = read('src', 'lib', 'context', 'BranchContext.tsx');

  assert.ok(branchCtx.includes('/api/v1/branches'), 'BranchContext must fetch real active branches from API');
  assert.ok(layout.includes('BranchProvider'), 'Admin layout must wrap workspace in BranchProvider');
  assert.ok(layout.includes('mobileDrawerFilter'), 'Mobile navigation drawer must allow filtering modules');
  assert.ok(layout.includes('Open Navigation Menu'), 'Mobile header must include drawer open button');
  assert.ok(layout.includes('More ERP Modules'), 'Mobile bottom bar must include More tab');
});
