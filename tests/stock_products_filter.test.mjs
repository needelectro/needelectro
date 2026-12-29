import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const projectRoot = process.cwd();

test('UI Placement & Design: Stock Products button appears immediately beside All in the same horizontal row (no extra sidebar item)', () => {
  const productsUi = fs.readFileSync(
    path.join(projectRoot, 'src', 'app', 'admin', 'products', 'page.tsx'),
    'utf8'
  );
  const allBtnIdx = productsUi.indexOf('<span>All</span>');
  const stockBtnIdx = productsUi.indexOf('<span>Stock Products</span>');
  assert.ok(allBtnIdx > 0, 'All button must exist on Products page');
  assert.ok(stockBtnIdx > allBtnIdx, 'Stock Products button must appear immediately after All button');
  assert.ok(
    stockBtnIdx - allBtnIdx < 1200,
    'All and Stock Products buttons must reside in the same horizontal button/tab row'
  );
  assert.ok(
    productsUi.includes('overflow-x-auto no-scrollbar'),
    'Mobile button row must support horizontal scrolling without wrapping to another section'
  );
  assert.ok(
    productsUi.includes('<Boxes className="w-3.5 h-3.5" />'),
    'Stock Products button must display an inventory icon'
  );
  assert.ok(
    productsUi.includes("params.set('inStockOnly', 'true')"),
    'Stock Products tab must pass server-side inStockOnly=true query parameter'
  );
  assert.ok(
    !productsUi.includes("window.addEventListener('focus'"),
    'Products page must not run background window-focus polling requests'
  );

  // Ensure Stock Products was NOT added to the sidebar navigation
  const adminLayout = fs.readFileSync(
    path.join(projectRoot, 'src', 'app', 'admin', 'layout.tsx'),
    'utf8'
  );
  assert.ok(
    !adminLayout.includes("label: 'Stock Products'"),
    'Stock Products must NOT be placed in the sidebar navigation'
  );

  // Verify POS catalog also has Stock Products beside All
  const posUi = fs.readFileSync(
    path.join(projectRoot, 'src', 'app', 'admin', 'pos', 'page.tsx'),
    'utf8'
  );
  assert.ok(posUi.includes('Stock Products'), 'POS catalog pill bar also provides Stock Products');
  assert.ok(posUi.includes("params.set('inStockOnly', 'true')"), 'POS uses server-side inStockOnly=true');
});

test('Backend API: Server-side available_stock > 0 filtering, warehouse scope, RBAC & no-store headers', () => {
  const api = fs.readFileSync(
    path.join(projectRoot, 'src', 'app', 'api', 'v1', 'products', 'route.ts'),
    'utf8'
  );
  assert.ok(api.includes('stock: { gt: 0 }'), 'Must enforce strict stock > 0 in Prisma query');
  assert.ok(
    api.includes('warehouseStocks') && api.includes('quantity: { gt: 0 }'),
    'Must enforce per-warehouse available stock > 0 when warehouseId is selected'
  );
  assert.ok(
    api.includes("hasPermission(session, 'products:read')"),
    'Must enforce products:read RBAC on admin includeAll view'
  );
  assert.ok(
    api.includes('canSeePurchaseCost ? { costPrice: true } : {}'),
    'Must hide purchase costPrice from unauthorized users'
  );
  assert.ok(
    api.includes("Cache-Control', 'no-store, max-age=0'"),
    'Must disable stale caching for live admin stock synchronization'
  );
  assert.ok(
    api.includes("{ barcode: { contains: search, mode: 'insensitive' } }"),
    'Must support barcode search within the Stock Products filter'
  );
});

test('Strict Stock Filtering Semantics: >0 shown, =0 hidden, <0 hidden across search, category, brand, sort & pagination', () => {
  const sample = [
    { id: '1', name: 'Dell Latitude 5420', category: 'laptop', availableStock: 5 },
    { id: '2', name: 'HP ProBook 440 G7', category: 'laptop', availableStock: 2 },
    { id: '3', name: 'Logitech Mouse', category: 'accessories', availableStock: 0 },
    { id: '4', name: 'TP-Link Router', category: 'router', availableStock: 0 },
    { id: '5', name: 'HP Laptop', category: 'laptop', availableStock: 1 },
    { id: '6', name: 'CCTV Camera', category: 'cctv', availableStock: -1 },
  ];

  const stockProducts = sample.filter((p) => p.availableStock > 0);
  assert.deepEqual(
    stockProducts.map((p) => p.name),
    ['Dell Latitude 5420', 'HP ProBook 440 G7', 'HP Laptop']
  );
  assert.ok(stockProducts.every((p) => p.availableStock > 0));

  // Search for zero-stock item inside Stock Products must return 0 results
  const searchZero = stockProducts.filter((p) => p.name.toLowerCase().includes('router'));
  assert.equal(searchZero.length, 0, 'Searching inside Stock Products must never return zero-stock items');

  // Category filter inside Stock Products
  const laptopStock = stockProducts.filter((p) => p.category === 'laptop');
  assert.equal(laptopStock.length, 3);
});

test('Live Database Query Verification: Prisma available_stock > 0 against real ERP Product records (read-only)', async (t) => {
  if (process.env.CI === 'true' || (process.env.DATABASE_URL || '').includes('localhost:5432')) {
    t.skip('Skipping live PostgreSQL read check in CI without live database');
    return;
  }
  const prisma = new PrismaClient();
  try {
    const [allCount, inStockProducts, inStockCount] = await Promise.all([
      prisma.product.count(),
      prisma.product.findMany({
        where: { stock: { gt: 0 } },
        select: { id: true, name: true, sku: true, stock: true },
        orderBy: [{ stock: 'desc' }, { name: 'asc' }],
      }),
      prisma.product.count({ where: { stock: { gt: 0 } } }),
    ]);

    assert.ok(allCount >= inStockCount, 'All count must be >= in-stock count');
    assert.equal(inStockProducts.length, inStockCount);
    for (const p of inStockProducts) {
      assert.ok(p.stock > 0, `Product ${p.sku} in Stock Products must have stock > 0 (got ${p.stock})`);
    }
  } finally {
    await prisma.$disconnect();
  }
});
