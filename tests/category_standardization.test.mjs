import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const EXPECTED_24 = [
  ['Laptop', 'laptop'],
  ['Desktop Computer', 'desktop-computer'],
  ['CCTV Camera', 'cctv-camera'],
  ['Computer Accessories', 'computer-accessories'],
  ['Router', 'router'],
  ['Networking Products', 'networking-products'],
  ['Printer', 'printer'],
  ['Scanner', 'scanner'],
  ['Smartphone', 'smartphone'],
  ['Tablet', 'tablet'],
  ['Monitor', 'monitor'],
  ['Computer Components', 'computer-components'],
  ['Keyboard & Mouse', 'keyboard-mouse'],
  ['Headphones & Speakers', 'headphones-speakers'],
  ['Storage Devices', 'storage-devices'],
  ['UPS & Power Backup', 'ups-power-backup'],
  ['Cables & Connectors', 'cables-connectors'],
  ['Electrical Products', 'electrical-products'],
  ['Smart Gadgets', 'smart-gadgets'],
  ['Office Equipment', 'office-equipment'],
  ['Software & Licenses', 'software-licenses'],
  ['Gaming Accessories', 'gaming-accessories'],
  ['Mobile Accessories', 'mobile-accessories'],
  ['Other Products', 'other-products'],
];

test('Standardization: Official 24 categories exist in exact order in src/lib/config/categories.ts', () => {
  const filePath = path.resolve(process.cwd(), 'src/lib/config/categories.ts');
  const content = fs.readFileSync(filePath, 'utf8');

  let lastIdx = -1;
  for (let i = 0; i < EXPECTED_24.length; i++) {
    const [name, slug] = EXPECTED_24[i];
    const orderMarker = `order: ${i + 1},`;
    const nameMarker = `name: '${name}',`;
    const slugMarker = `slug: '${slug}',`;

    const idxOrder = content.indexOf(orderMarker);
    const idxName = content.indexOf(nameMarker);
    const idxSlug = content.indexOf(slugMarker);

    assert.ok(idxOrder > lastIdx, `Category #${i + 1} (${name}) must be in exact order`);
    assert.ok(idxName > idxOrder, `Category name '${name}' must follow order ${i + 1}`);
    assert.ok(idxSlug > idxName, `Category slug '${slug}' must follow name '${name}'`);
    lastIdx = idxSlug;
  }
});

test('Standardization: No legacy category slugs remain in active storefront pages', () => {
  const storefrontFiles = [
    'src/app/page.tsx',
    'src/app/categories/page.tsx',
    'src/app/category/[slug]/page.tsx',
    'src/app/moulvibazar-showroom/page.tsx',
    'src/lib/data/blogGuides.ts',
    'src/app/admin/categories/page.tsx',
  ];
  const legacySlugs = [
    'laptops-computers',
    'cctv-surveillance',
    'networking-accessories',
    'electrical-smart-devices',
    'computer-accesories',
  ];

  for (const rel of storefrontFiles) {
    const text = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    for (const oldSlug of legacySlugs) {
      assert.ok(!text.includes(oldSlug), `Legacy slug '${oldSlug}' must not appear in ${rel}`);
    }
  }
});
