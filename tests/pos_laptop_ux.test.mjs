import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), 'utf8');

test('Laptop ERP Shell: Compact 48px header, 216px collapsible sidebar with tooltips, and viewport-locked desktop scroll', () => {
  const layout = read('src', 'app', 'admin', 'layout.tsx');

  // Compact header height
  assert.ok(layout.includes('h-12 flex items-center justify-between'), 'Desktop header should use compact 48px height (h-12)');
  // Viewport-locked desktop shell for independent sidebar & panel scrolling
  assert.ok(layout.includes('lg:h-screen lg:overflow-hidden'), 'Desktop shell should lock to viewport height for independent scrolling');
  // Sidebar width in 210-225px range & 60px collapsed width
  assert.ok(layout.includes("sidebarCollapsed ? 'w-[60px]' : 'w-[216px]'"), 'Sidebar should be 216px expanded and 60px collapsed');
  // Collapse/expand toggle and floating tooltip for collapsed icons
  assert.ok(layout.includes('aria-expanded={!sidebarCollapsed}'), 'Sidebar collapse toggle should expose aria-expanded');
  assert.ok(layout.includes('role="tooltip"'), 'Collapsed sidebar icons should render unclipped hover tooltips');
  // Branch selector accessible on laptop screens (not hidden until xl)
  assert.ok(layout.includes('title={`Active Branch: ${selectedBranch}`}'), 'Branch selector must remain accessible on laptop screens');
  // Main workspace allows POS to own internal independent scroll on lg+
  assert.ok(layout.includes("isPosPage ? 'overflow-y-auto lg:overflow-hidden pb-4 lg:pb-0'"), 'Main container should delegate desktop scrolling to POS panels');
});

test('Laptop POS Dashboard: Compact Customer & EMI bar, 60/40 split, adaptive 2-3 col grid, and compact Cart panel', () => {
  const pos = read('src', 'app', 'admin', 'pos', 'page.tsx');

  // Compact horizontal Customer & EMI control bar
  assert.ok(pos.includes('aria-label="Customer and EMI Controls"'), 'POS must render compact horizontal Customer & EMI bar');
  assert.ok(pos.includes('Add New Customer'), 'POS must expose Add New Customer button');
  assert.ok(pos.includes('Open Laptop EMI Wizard'), 'POS must expose Open Laptop EMI Wizard button');
  assert.ok(pos.includes('Installment: Eligible') && pos.includes('Installment Active'), 'POS must show Installment indicator');
  assert.ok(pos.includes('Laptop EMI Wizard'), 'POS must include Laptop EMI Wizard modal');

  // 60/40 two-panel desktop split
  assert.ok(pos.includes('lg:grid-cols-[minmax(0,60fr)_minmax(340px,40fr)]'), 'POS must use responsive ~60/40 two-panel laptop layout');

  // Adaptive 2-3 column product card grid with independent scrolling
  assert.ok(pos.includes('grid-cols-[repeat(auto-fill,minmax(230px,1fr))]'), 'Catalog must adapt between 2 and 3+ columns without clipping names');
  assert.ok(pos.includes('Add to Cart'), 'Product cards must have accessible Add to Cart button');

  // Horizontal category navigation with counts and scroll controls
  assert.ok(pos.includes('Scroll categories left') && pos.includes('Scroll categories right'), 'Category strip must support smooth horizontal scrolling');
  assert.ok(pos.includes('catalogCounts.all') && pos.includes('catalogCounts.inStock'), 'Category bar must display All and Stock Products counts');

  // Compact Cart panel with pinned summary and prominent Proceed to Payment
  assert.ok(pos.includes('Cart Items'), 'Cart panel must display Cart Items heading');
  assert.ok(pos.includes('Proceed to Payment'), 'Cart panel must have prominent Proceed to Payment CTA');
  assert.ok(pos.includes('aria-label="Mobile Sticky Billing Summary"'), 'Mobile sticky billing summary must remain intact');

  // Official NEED ELECTRO color tokens
  assert.ok(pos.includes('#008CFF') && pos.includes('#002B5B'), 'POS must follow official NEED ELECTRO Electric Blue & Dark Navy palette');
});

test('POS API: Returns active product counts, in-stock counts, per-category counts, and supports serialNumber', () => {
  const api = read('src', 'app', 'api', 'v1', 'admin', 'pos', 'route.ts');

  assert.ok(api.includes('productCount') && api.includes('inStockCount'), 'POS API must return per-category total and in-stock counts');
  assert.ok(api.includes('counts:') && api.includes('inStock: inStockCount'), 'POS API must return aggregate All and Stock Products counts');
  assert.ok(api.includes('serialNumber'), 'POS API must support optional device serialNumber for EMI & counter sales');
});
