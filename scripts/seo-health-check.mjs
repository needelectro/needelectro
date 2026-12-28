#!/usr/bin/env node
/**
 * NEED ELECTRO STORE — Automated SEO & Data Integrity Health Check
 * Usage: node scripts/seo-health-check.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const OFFICIAL_SHOWROOM = 'MR Plaza, Shop No: 4, Kusumbag, Moulvibazar';

const issues = [];
const addIssue = (severity, category, message, target) => {
  issues.push({ severity, category, message, target });
};

function walkFiles(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, exts));
    } else if (exts.includes(path.extname(entry.name))) {
      out.push(full);
    }
  }
  return out;
}

async function runCodeChecks() {
  const files = walkFiles(SRC_DIR, ['.ts', '.tsx', '.js', '.mjs']);

  for (const file of files) {
    const rel = path.relative(ROOT, file);
    const content = fs.readFileSync(file, 'utf8');

    // 1. Outdated Shop No. 5 check
    if (/shop\s*(no\.?|#|:)?\s*5\b/i.test(content)) {
      addIssue('CRITICAL', 'Address', 'Outdated "Shop No. 5" reference found in code', rel);
    }

    // 2. Check images missing alt attributes
    const imgTags = content.match(/<img\b[^>]*>/g) || [];
    for (const tag of imgTags) {
      if (!/\balt\s*=/.test(tag)) {
        addIssue('MEDIUM', 'Image SEO', '<img> tag missing alt attribute', rel);
      }
    }
  }

  // 3. Check required SEO routes exist
  const requiredRoutes = [
    'src/app/robots.ts',
    'src/app/sitemap.ts',
    'src/app/page.tsx',
    'src/app/shop/page.tsx',
    'src/app/category/[slug]/page.tsx',
    'src/app/product/[slug]/page.tsx',
    'src/app/moulvibazar-showroom/page.tsx',
    'src/app/delivery-policy/page.tsx',
    'src/app/emi/page.tsx',
    'src/app/blog/page.tsx',
    'src/app/blog/[slug]/page.tsx',
  ];
  for (const r of requiredRoutes) {
    if (!fs.existsSync(path.join(ROOT, r))) {
      addIssue('HIGH', 'Technical SEO', `Missing required SEO route: ${r}`, r);
    }
  }

  // 4. Verify canonical & metadata presence on key public server pages
  const metadataPages = [
    'src/app/page.tsx',
    'src/app/shop/page.tsx',
    'src/app/about/page.tsx',
    'src/app/contact/page.tsx',
    'src/app/faq/page.tsx',
    'src/app/warranty/page.tsx',
    'src/app/delivery-policy/page.tsx',
    'src/app/emi/page.tsx',
    'src/app/moulvibazar-showroom/page.tsx',
    'src/app/blog/page.tsx',
  ];
  for (const p of metadataPages) {
    const full = path.join(ROOT, p);
    if (!fs.existsSync(full)) continue;
    const text = fs.readFileSync(full, 'utf8');
    if (!/export\s+(const\s+metadata|async\s+function\s+generateMetadata)/.test(text)) {
      addIssue('HIGH', 'Metadata', 'Missing metadata export', p);
    }
    if (!/canonical/.test(text)) {
      addIssue('MEDIUM', 'Metadata', 'Missing canonical URL declaration', p);
    }
  }
}

async function runDatabaseChecks() {
  const prisma = new PrismaClient();
  try {
    const [products, branches, settings] = await Promise.all([
      prisma.product.findMany({
        where: { isActive: true, approvalStatus: 'APPROVED' },
        include: { brand: true, category: true },
      }),
      prisma.branch.findMany({ where: { isActive: true } }),
      prisma.systemSetting.findMany(),
    ]);

    // 1. Check DB for Shop #5
    for (const b of branches) {
      if (/shop\s*(no\.?|#|:)?\s*5\b/i.test(b.address)) {
        addIssue('CRITICAL', 'Database Address', `Active branch "${b.slug}" still references Shop #5`, `Branch:${b.slug}`);
      }
      if (b.isHeadquarters && !b.address.includes(OFFICIAL_SHOWROOM)) {
        addIssue('CRITICAL', 'Database Address', `HQ branch address does not match official Shop No: 4`, `Branch:${b.slug}`);
      }
    }
    for (const s of settings) {
      if (/shop\s*(no\.?|#|:)?\s*5\b/i.test(s.value)) {
        addIssue('CRITICAL', 'Database Address', `SystemSetting "${s.key}" still references Shop #5`, `SystemSetting:${s.key}`);
      }
    }

    // 2. Check active products for missing price, brand mismatch, duplicate names, thin descriptions
    const nameCounts = new Map();
    for (const p of products) {
      nameCounts.set(p.name.trim().toLowerCase(), (nameCounts.get(p.name.trim().toLowerCase()) || 0) + 1);
      if (!p.price || p.price <= 0) {
        addIssue('CRITICAL', 'Product Data', `Product "${p.name}" has invalid price`, `/product/${p.slug}`);
      }
      if (p.name.toLowerCase().includes('dell') && p.brand?.name?.toLowerCase() !== 'dell') {
        addIssue('HIGH', 'Product Data', `Dell product mapped to wrong brand (${p.brand?.name})`, `/product/${p.slug}`);
      }
      if ((p.description || '').trim().length < 50) {
        addIssue('LOW', 'Product Content', `Thin product description (${(p.description || '').trim().length} chars)`, `/product/${p.slug}`);
      }
      if (!p.images || !p.images.trim()) {
        addIssue('MEDIUM', 'Product Media', `Product "${p.name}" missing images`, `/product/${p.slug}`);
      }
    }
    for (const [name, count] of nameCounts.entries()) {
      if (count > 1) {
        addIssue('MEDIUM', 'Product Data', `Duplicate active product title "${name}" (${count}x)`, 'Product');
      }
    }

    console.log(`Checked ${products.length} active products, ${branches.length} active branches, ${settings.length} settings.`);
  } finally {
    await prisma.$disconnect();
  }
}

async function main() {
  console.log('=== NEED ELECTRO Automated SEO Health Check ===');
  await runCodeChecks();
  await runDatabaseChecks();

  const critical = issues.filter((i) => i.severity === 'CRITICAL');
  const high = issues.filter((i) => i.severity === 'HIGH');
  const medium = issues.filter((i) => i.severity === 'MEDIUM');
  const low = issues.filter((i) => i.severity === 'LOW');

  console.log(`\nSummary: CRITICAL=${critical.length} | HIGH=${high.length} | MEDIUM=${medium.length} | LOW=${low.length}`);
  for (const issue of issues) {
    console.log(`[${issue.severity}] [${issue.category}] ${issue.target}: ${issue.message}`);
  }

  if (critical.length > 0 || high.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('SEO health check failed:', err);
  process.exit(1);
});
