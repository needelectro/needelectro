import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import prisma from '@/lib/db';
import ShopClient from './ShopClient';

export const revalidate = 120;

export const metadata: Metadata = {
  title: 'Shop Laptops, Computers, CCTV & Electronics in Bangladesh',
  description:
    'Browse genuine HP, Dell, and Microsoft laptops, desktop computers, CCTV cameras, routers, and electrical products in Bangladesh with warranty and nationwide delivery.',
  alternates: {
    canonical: 'https://www.needelectro.store/shop',
  },
  openGraph: {
    title: 'Shop Laptops, Computers, CCTV & Electronics | NEED ELECTRO',
    description:
      'Genuine laptops, CCTV cameras, routers, and electrical products with digital warranty and nationwide delivery across all 64 districts of Bangladesh.',
    url: 'https://www.needelectro.store/shop',
    type: 'website',
  },
};

export default async function ShopPage() {
  let products: Array<{
    id: string;
    name: string;
    slug: string;
    sku: string;
    shortDescription: string | null;
    price: number;
    discountPrice: number | null;
    stock: number;
    condition: string;
    warrantyPeriodMonths: number;
    images: string;
    isFeatured: boolean;
    createdAt: Date;
    category: { id: string; name: string; slug: string };
    brand: { id: string; name: string; slug: string } | null;
  }> = [];
  let rawCategories: Array<{
    id: string;
    name: string;
    slug: string;
    _count: { products: number };
  }> = [];
  let rawBrands: Array<{
    id: string;
    name: string;
    slug: string;
    _count: { products: number };
  }> = [];

  try {
    [products, rawCategories, rawBrands] = await Promise.all([
      prisma.product.findMany({
        where: { isActive: true, approvalStatus: 'APPROVED' },
        select: {
          id: true,
          name: true,
          slug: true,
          sku: true,
          shortDescription: true,
          price: true,
          discountPrice: true,
          stock: true,
          condition: true,
          warrantyPeriodMonths: true,
          images: true,
          isFeatured: true,
          createdAt: true,
          category: { select: { id: true, name: true, slug: true } },
          brand: { select: { id: true, name: true, slug: true } },
        },
        orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.productCategory.findMany({
        where: { isActive: true },
        include: {
          _count: { select: { products: { where: { isActive: true, approvalStatus: 'APPROVED' } } } },
        },
        orderBy: { sortOrder: 'asc' },
      }),
      prisma.brand.findMany({
        include: {
          _count: { select: { products: { where: { isActive: true, approvalStatus: 'APPROVED' } } } },
        },
        orderBy: { name: 'asc' },
      }),
    ]);
  } catch (error) {
    console.error('[ShopPage] Error fetching catalog data:', error);
  }

  const formattedProducts = products.map((p) => ({
    ...p,
    createdAt: p.createdAt.toISOString(),
    images: p.images ? p.images.split(',').map((s) => s.trim()).filter(Boolean) : [],
  }));

  const categories = rawCategories.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    productCount: c._count.products,
  }));

  const brands = rawBrands
    .filter((b) => b._count.products > 0)
    .map((b) => ({
      id: b.id,
      name: b.name,
      slug: b.slug,
      productCount: b._count.products,
    }));

  const itemListSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'NEED ELECTRO Product Marketplace',
    url: 'https://www.needelectro.store/shop',
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: formattedProducts.length,
      itemListElement: formattedProducts.slice(0, 30).map((p, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        url: `https://www.needelectro.store/product/${p.slug}`,
        name: p.name,
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListSchema) }}
      />
      <Suspense fallback={<div className="max-w-7xl mx-auto px-4 py-12 text-xs text-slate-400">Loading store...</div>}>
        <ShopClient
          initialProducts={formattedProducts}
          categories={categories}
          brands={brands}
        />
      </Suspense>
    </>
  );
}
