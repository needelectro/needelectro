import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import prisma from '@/lib/db';
import ProductCard from '@/components/common/ProductCard';
import CategoryIcon from '@/components/common/CategoryIcon';
import { BUSINESS_CONFIG } from '@/lib/config/business';
import { getOfficialCategoryBySlug } from '@/lib/config/categories';
import { ChevronRight, ShieldCheck, Truck, MapPin, HelpCircle, ShoppingBag } from 'lucide-react';

export const revalidate = 120;

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = await prisma.productCategory.findUnique({
    where: { slug },
  });

  if (!category || !category.isActive) {
    return { title: 'Category Not Found' };
  }

  const preset = getOfficialCategoryBySlug(slug);
  const title = preset?.seoTitle || `${category.name} Price in Bangladesh`;
  const description =
    preset?.seoDescription ||
    `Shop genuine ${category.name} in Bangladesh at NEED ELECTRO. Transparent BDT pricing, digital warranty, Moulvibazar showroom pickup, and nationwide 64-district delivery.`;
  const canonicalUrl = `https://www.needelectro.store/category/${category.slug}`;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: `${title} | NEED ELECTRO`,
      description,
      url: canonicalUrl,
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | NEED ELECTRO`,
      description,
    },
  };
}

export default async function CategoryDetailPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const category = await prisma.productCategory.findUnique({
    where: { slug },
  });

  if (!category || !category.isActive) {
    notFound();
  }

  const [products, allCategories] = await Promise.all([
    prisma.product.findMany({
      where: {
        categoryId: category.id,
        isActive: true,
        approvalStatus: 'APPROVED',
      },
      include: {
        brand: true,
        category: true,
      },
      orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
    }),
    prisma.productCategory.findMany({
      where: {
        isActive: true,
        id: { not: category.id },
      },
      include: {
        _count: { select: { products: { where: { isActive: true, approvalStatus: 'APPROVED' } } } },
      },
      orderBy: { sortOrder: 'asc' },
    }),
  ]);

  const preset = getOfficialCategoryBySlug(slug);
  const introText =
    preset?.intro ||
    category.description ||
    `Browse verified ${category.name} products available at NEED ELECTRO with official warranty and nationwide Bangladesh delivery.`;
  const faqs = preset?.faqs || [];
  const canonicalUrl = `https://www.needelectro.store/category/${category.slug}`;

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://www.needelectro.store' },
      { '@type': 'ListItem', position: 2, name: 'Categories', item: 'https://www.needelectro.store/categories' },
      { '@type': 'ListItem', position: 3, name: category.name, item: canonicalUrl },
    ],
  };

  const collectionSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `${category.name} — NEED ELECTRO`,
    description: introText,
    url: canonicalUrl,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: products.length,
      itemListElement: products.map((p, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        url: `https://www.needelectro.store/product/${p.slug}`,
        name: p.name,
      })),
    },
  };

  const faqSchema =
    faqs.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: faqs.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        }
      : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionSchema) }}
      />
      {faqSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
        />
      )}

      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500">
        <Link href="/" className="hover:text-brand-600 transition">Home</Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <Link href="/categories" className="hover:text-brand-600 transition">Categories</Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <span className="text-slate-900 font-semibold">{category.name}</span>
      </nav>

      {/* Hero Header */}
      <section className="glass-card-dark text-white rounded-3xl p-7 sm:p-10 space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="w-8 h-8 rounded-xl bg-brand-500/20 border border-brand-400/30 text-brand-300 flex items-center justify-center">
            <CategoryIcon icon={preset?.icon} className="w-4 h-4" />
          </span>
          <span className="px-3 py-1 rounded-full bg-brand-500/20 border border-brand-400/30 text-brand-300 font-bold">
            {products.length} {products.length === 1 ? 'Product' : 'Products'} Available
          </span>
          <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-slate-200 font-medium">
            Nationwide Delivery • All 64 Districts
          </span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
          {category.name} Price in Bangladesh
        </h1>
        <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
          {introText}
        </p>
        <div className="flex flex-wrap gap-4 pt-2 text-xs text-slate-300">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400" /> Verified Warranty
          </span>
          <span className="flex items-center gap-1.5">
            <Truck className="w-4 h-4 text-brand-400" /> ৳60 Moulvibazar • ৳120 Nationwide
          </span>
          <span className="flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-sky-400" /> {BUSINESS_CONFIG.showroom.fullAddress}
          </span>
        </div>
      </section>

      {/* Product Grid */}
      {products.length > 0 ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-black text-slate-900">
              Available {category.name}
            </h2>
            <Link
              href={`/shop?category=${category.slug}`}
              className="text-xs font-bold text-brand-600 hover:underline"
            >
              Filter &amp; Sort in Shop &rarr;
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      ) : (
        <section className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3">
          <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">
            New {category.name} Stock Updating Soon
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Contact our Moulvibazar showroom ({BUSINESS_CONFIG.contact.phone}) at {BUSINESS_CONFIG.showroom.fullAddress} for current stock availability or browse all available products.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <Link href="/shop" className="btn-primary text-xs py-2.5 px-5 inline-flex">
              Browse All Products
            </Link>
            <Link href="/contact" className="btn-secondary text-xs py-2.5 px-5 inline-flex">
              Inquire Stock
            </Link>
          </div>
        </section>
      )}

      {/* FAQs */}
      {faqs.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg sm:text-xl font-black text-slate-900">
            Frequently Asked Questions — {category.name}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {faqs.map((faq) => (
              <div key={faq.q} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5">
                <h3 className="text-sm font-bold text-slate-900 flex items-start gap-2">
                  <HelpCircle className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                  <span>{faq.q}</span>
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed pl-6">{faq.a}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* All Official Categories Internal Links */}
      {allCategories.length > 0 && (
        <section className="pt-6 border-t border-slate-200 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Explore All Official Categories</h2>
          <div className="flex flex-wrap gap-2">
            {allCategories.map((c) => (
              <Link
                key={c.id}
                href={`/category/${c.slug}`}
                prefetch={false}
                className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-brand-400 hover:text-brand-600 text-xs font-semibold text-slate-700 transition"
              >
                {c.name} {c._count.products > 0 ? `(${c._count.products})` : ''}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
