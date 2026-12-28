import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import type { Metadata } from 'next';
import prisma from '@/lib/db';
import ProductCard from '@/components/common/ProductCard';
import CategoryIcon from '@/components/common/CategoryIcon';
import HomeSearchBar from '@/components/home/HomeSearchBar';
import { BUSINESS_CONFIG } from '@/lib/config/business';
import { getOfficialCategoryBySlug } from '@/lib/config/categories';
import { BLOG_GUIDES } from '@/lib/data/blogGuides';
import {
  Zap,
  ShieldCheck,
  Wrench,
  ShoppingBag,
  PhoneCall,
  Clock,
  MapPin,
  CheckCircle2,
  ArrowRight,
  Truck,
  CalendarCheck,
  BookOpen,
  HelpCircle,
  Layers,
} from 'lucide-react';

export const revalidate = 120;

export const metadata: Metadata = {
  title: {
    absolute:
      'NEED ELECTRO | Laptop, Computer, CCTV & Electrical Solutions in Moulvibazar',
  },
  description:
    'Discover NEED ELECTRO in Moulvibazar for laptops, desktop computers, CCTV cameras, networking products, electrical solutions, software development and modern technology products.',
  alternates: {
    canonical: 'https://www.needelectro.store',
  },
};

const HOME_FAQS = [
  {
    q: 'Where is NEED ELECTRO located?',
    a: 'Our physical showroom is located at MR Plaza, Shop No: 4, Kusumbag, Moulvibazar, Bangladesh. We also deliver products online across all 64 districts of Bangladesh.',
  },
  {
    q: 'Does NEED ELECTRO deliver laptops and electronics nationwide?',
    a: 'Yes. Inside Moulvibazar delivery takes 24–48 hours (৳60, free over ৳10,000), and nationwide courier delivery to all other 63 districts takes 3–5 business days (৳120, free over ৳15,000).',
  },
  {
    q: 'What laptop brands are available at NEED ELECTRO?',
    a: 'We stock quality-tested HP EliteBook, HP ProBook, Dell Latitude, and Microsoft Surface laptops with transparent BDT prices and serial-tracked warranties.',
  },
  {
    q: 'Does NEED ELECTRO offer laptop EMI?',
    a: 'Installment (EMI) financing is available on eligible laptops and electronics through showroom verification at MR Plaza, Shop No: 4, Kusumbag, Moulvibazar. Exact terms are shared transparently before confirmation.',
  },
];

async function fetchHomeData() {
  return Promise.all([
    prisma.product.findMany({
      where: { isActive: true, approvalStatus: 'APPROVED', isFeatured: true },
      include: { brand: true, category: true },
      orderBy: { createdAt: 'desc' },
      take: 8,
    }),
    prisma.product.findMany({
      where: { isActive: true, approvalStatus: 'APPROVED' },
      include: { brand: true, category: true },
      orderBy: { createdAt: 'desc' },
      take: 4,
    }),
    prisma.productCategory.findMany({
      where: { isActive: true },
      include: {
        _count: {
          select: { products: { where: { isActive: true, approvalStatus: 'APPROVED' } } },
        },
      },
      orderBy: { sortOrder: 'asc' },
    }),
    prisma.brand.findMany({
      include: {
        _count: {
          select: { products: { where: { isActive: true, approvalStatus: 'APPROVED' } } },
        },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.service.findMany({
      where: { isActive: true },
      include: { category: true },
      orderBy: { sortOrder: 'asc' },
      take: 4,
    }),
    prisma.product.count({
      where: { isActive: true, approvalStatus: 'APPROVED' },
    }),
  ]);
}

export default async function HomePage() {
  let homeData: Awaited<ReturnType<typeof fetchHomeData>> = [[], [], [], [], [], 0];
  try {
    homeData = await fetchHomeData();
  } catch (error) {
    console.error('[HomePage] Error fetching homepage data:', error);
  }
  const [featuredProducts, latestProducts, categories, brands, services, totalActiveProducts] =
    homeData;

  const activeBrands = brands.filter((b) => b._count.products > 0);
  const displayFeatured = featuredProducts.length > 0 ? featuredProducts : latestProducts;

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: HOME_FAQS.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  return (
    <div className="flex flex-col space-y-12 sm:space-y-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden pt-6 pb-6 md:pt-10 md:pb-8">
        <div className="absolute top-10 left-1/2 -translate-x-1/2 w-[700px] h-[350px] bg-[radial-gradient(ellipse_at_center,rgba(0,140,255,0.16)_0%,rgba(0,140,255,0)_70%)] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/85 backdrop-blur-xl text-slate-800 text-xs font-semibold border border-white/90 shadow-xs">
              <Image
                src="/brand/needelectro-icon.png"
                alt="NEED ELECTRO"
                width={18}
                height={18}
                className="w-4.5 h-4.5 object-contain"
                priority
              />
              <span className="text-slate-600">
                {BUSINESS_CONFIG.brand.tagline} &bull; {totalActiveProducts} Verified Products in Catalog
              </span>
            </div>

            <h1 className="text-3xl sm:text-5xl md:text-6xl font-black text-slate-950 tracking-tight leading-[1.15]">
              NEED ELECTRO &mdash;{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#008CFF] via-brand-600 to-[#002B5B]">
                Laptops, Computers, CCTV &amp; Electronics in Bangladesh
              </span>
            </h1>

            <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
              Shop quality-tested HP, Dell, and Microsoft laptops, CCTV surveillance, routers, and electrical products with digital warranty. Visit our showroom at{' '}
              <strong className="text-slate-800">{BUSINESS_CONFIG.showroom.fullAddress}</strong> or order with nationwide delivery across all 64 districts.
            </p>

            {/* Prominent Product Search Bar */}
            <div className="pt-1">
              <HomeSearchBar />
            </div>

            {/* Primary CTAs */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <Link
                href="/shop"
                className="btn-primary w-full sm:w-auto text-sm py-3 px-6 justify-center shadow-lg shadow-brand-500/25"
              >
                <ShoppingBag className="w-4 h-4 mr-2 shrink-0" />
                Shop All Products ({totalActiveProducts})
              </Link>
              <Link
                href="/moulvibazar-showroom"
                className="btn-secondary w-full sm:w-auto text-sm py-3 px-6 justify-center"
              >
                <MapPin className="w-4 h-4 mr-2 text-brand-600 shrink-0" />
                Visit Moulvibazar Showroom
              </Link>
              <Link
                href="/booking"
                className="btn-outline w-full sm:w-auto text-sm py-3 px-5 justify-center"
              >
                <Wrench className="w-4 h-4 mr-2 shrink-0" />
                Book Technical Service
              </Link>
            </div>

            {/* Trust Highlights */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 max-w-4xl mx-auto text-left">
              <div className="glass-card p-3.5 rounded-2xl flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900">Digital Warranty</p>
                  <p className="text-[11px] text-slate-500">Serial-tracked coverage</p>
                </div>
              </div>
              <div className="glass-card p-3.5 rounded-2xl flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-brand-500/15 text-brand-600 flex items-center justify-center shrink-0">
                  <Truck className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900">64-District Delivery</p>
                  <p className="text-[11px] text-slate-500">৳60 local • ৳120 nationwide</p>
                </div>
              </div>
              <div className="glass-card p-3.5 rounded-2xl flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-600 flex items-center justify-center shrink-0">
                  <MapPin className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900">Moulvibazar Showroom</p>
                  <p className="text-[11px] text-slate-500">MR Plaza, Shop No: 4</p>
                </div>
              </div>
              <div className="glass-card p-3.5 rounded-2xl flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 flex items-center justify-center shrink-0">
                  <CalendarCheck className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900">EMI Available</p>
                  <p className="text-[11px] text-slate-500">3–12 mo showroom plans</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. PRODUCT CATEGORIES (Dynamic Counts) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full space-y-5">
        <div className="flex items-end justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-brand-600">
              Browse by Category
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
              Product Categories
            </h2>
          </div>
          <Link
            href="/categories"
            className="text-xs sm:text-sm font-bold text-brand-600 hover:underline flex items-center gap-1"
          >
            All Categories <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {categories.map((cat) => {
            const meta = getOfficialCategoryBySlug(cat.slug);
            return (
              <Link
                key={cat.id}
                href={`/category/${cat.slug}`}
                prefetch={false}
                className="bg-white rounded-2xl border border-slate-200 hover:border-[#008CFF] hover:shadow-md p-3.5 transition flex flex-col justify-between space-y-2.5 group"
              >
                <div className="w-9 h-9 rounded-xl bg-[#008CFF]/10 text-[#008CFF] group-hover:bg-[#008CFF] group-hover:text-white flex items-center justify-center transition-colors">
                  <CategoryIcon icon={meta?.icon} className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900 group-hover:text-[#008CFF] leading-snug transition-colors">
                    {cat.name}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {cat._count.products} {cat._count.products === 1 ? 'Product' : 'Products'}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. FEATURED PRODUCTS (SSR from PostgreSQL) */}
      {displayFeatured.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full space-y-6">
          <div className="flex items-end justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-brand-600">
                Curated &amp; Tested Hardware
              </span>
              <h2 className="text-xl sm:text-3xl font-black text-slate-900 mt-0.5">
                Featured Laptops &amp; Electronics
              </h2>
            </div>
            <Link
              href="/shop"
              className="text-xs sm:text-sm font-bold text-brand-600 hover:underline flex items-center gap-1"
            >
              Explore All <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {displayFeatured.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* 4. BRAND COLLECTION & EMI PROMOTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-4">
          <h2 className="text-lg sm:text-xl font-black text-slate-900">
            Shop by Verified Brand
          </h2>
          <p className="text-xs text-slate-600">
            Browse genuine hardware from leading global laptop and electronics brands available in our catalog.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            {activeBrands.map((brand) => (
              <Link
                key={brand.id}
                href={`/shop?brand=${brand.slug}`}
                prefetch={false}
                className="px-4 py-2.5 rounded-2xl bg-slate-50 hover:bg-brand-50 border border-slate-200 hover:border-brand-400 text-xs sm:text-sm font-bold text-slate-800 hover:text-brand-700 transition"
              >
                {brand.name}{' '}
                <span className="text-slate-400 font-medium">({brand._count.products})</span>
              </Link>
            ))}
          </div>
        </div>

        <div className="bg-gradient-to-br from-[#002B5B] to-slate-900 text-white rounded-3xl p-6 sm:p-8 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-brand-300 uppercase tracking-wider">
              <CalendarCheck className="w-3.5 h-3.5" /> Flexible Installments
            </span>
            <h2 className="text-lg font-black">Laptop EMI Inquiry</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Installment financing (3–12 months) is available on eligible laptops through our Moulvibazar showroom with transparent terms.
            </p>
          </div>
          <Link
            href="/emi"
            className="btn-primary text-xs py-2.5 px-4 text-center justify-center inline-flex items-center gap-1.5"
          >
            Check EMI Eligibility <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

      {/* 5. TECHNICAL SERVICES (SSR from PostgreSQL) */}
      {services.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full space-y-5">
          <div className="flex items-end justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-brand-600">
                Moulvibazar &amp; Verified Sylhet Hubs
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
                On-Site Electrical &amp; Technical Services
              </h2>
            </div>
            <Link
              href="/services"
              className="text-xs sm:text-sm font-bold text-brand-600 hover:underline flex items-center gap-1"
            >
              All Services <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {services.map((s) => (
              <div
                key={s.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between space-y-4 hover:shadow-md transition"
              >
                <div className="space-y-2">
                  <span className="text-[10px] font-bold text-brand-700 bg-brand-50 px-2.5 py-0.5 rounded-full">
                    {s.category?.name || 'Technical Service'}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 leading-snug">
                    <Link href={`/services/${s.slug}`} prefetch={false} className="hover:text-brand-600">
                      {s.name}
                    </Link>
                  </h3>
                  <p className="text-xs text-slate-500 line-clamp-2">{s.shortDescription}</p>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="font-black text-slate-900">
                    ৳{s.basePrice.toLocaleString('en-BD')}
                  </span>
                  <Link
                    href={`/services/${s.slug}`}
                    prefetch={false}
                    className="font-bold text-brand-600 hover:underline"
                  >
                    Book / Details &rarr;
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 6. BUYING GUIDES & KNOWLEDGE CENTER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full space-y-5">
        <div className="flex items-end justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-brand-600">
              Buying Guides &amp; Comparisons
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
              Helpful Guides for Bangladesh Buyers
            </h2>
          </div>
          <Link
            href="/blog"
            className="text-xs sm:text-sm font-bold text-brand-600 hover:underline flex items-center gap-1"
          >
            All Guides <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {BLOG_GUIDES.slice(0, 3).map((guide) => (
            <Link
              key={guide.slug}
              href={`/blog/${guide.slug}`}
              prefetch={false}
              className="bg-white rounded-2xl border border-slate-200 hover:border-brand-400 p-5 space-y-2.5 transition hover:shadow-md"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="font-bold text-brand-600 flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5" /> {guide.category}
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {guide.readTime}
                </span>
              </div>
              <h3 className="text-sm font-black text-slate-900 leading-snug">
                {guide.title}
              </h3>
              <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                {guide.excerpt}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* 7. HOMEPAGE FAQs (AEO/GEO) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full space-y-5">
        <div className="flex items-end justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-brand-600">
              Quick Answers
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
              Frequently Asked Questions
            </h2>
          </div>
          <Link href="/faq" className="text-xs sm:text-sm font-bold text-brand-600 hover:underline">
            View All FAQs &rarr;
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {HOME_FAQS.map((faq) => (
            <div
              key={faq.q}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5"
            >
              <h3 className="text-sm font-bold text-slate-900 flex items-start gap-2">
                <HelpCircle className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                <span>{faq.q}</span>
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed pl-6">{faq.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 8. SHOWROOM & NATIONWIDE DELIVERY CALLOUT */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full pb-12">
        <div className="bg-gradient-to-r from-[#002B5B] via-slate-900 to-brand-950 text-white rounded-3xl p-6 sm:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 shadow-2xl">
          <div className="space-y-2.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-bold text-brand-300">
              <MapPin className="w-3.5 h-3.5" /> Physical Showroom &amp; Nationwide Delivery
            </span>
            <h2 className="text-xl sm:text-3xl font-black">
              Visit Our Moulvibazar Showroom or Order Online Anywhere in Bangladesh
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              <strong>Showroom Address:</strong> {BUSINESS_CONFIG.showroom.fullAddress} &bull;{' '}
              <strong>Hotline:</strong> {BUSINESS_CONFIG.contact.phone} &bull;{' '}
              Nationwide courier delivery available across all 64 districts.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0 w-full lg:w-auto">
            <a
              href={`tel:${BUSINESS_CONFIG.contact.phoneRaw}`}
              className="btn-primary text-xs py-3 px-5 justify-center inline-flex items-center gap-2"
            >
              <PhoneCall className="w-4 h-4" />
              Call {BUSINESS_CONFIG.contact.phone}
            </a>
            <Link
              href="/moulvibazar-showroom"
              className="px-5 py-3 rounded-xl border border-white/30 bg-white/10 hover:bg-white/20 text-white text-xs font-bold text-center transition"
            >
              Showroom Details
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
