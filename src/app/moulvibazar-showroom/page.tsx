import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import prisma from '@/lib/db';
import ProductCard from '@/components/common/ProductCard';
import { BUSINESS_CONFIG } from '@/lib/config/business';
import {
  MapPin,
  Phone,
  Mail,
  ShieldCheck,
  Truck,
  Laptop,
  Camera,
  Wifi,
  Zap,
  ExternalLink,
  CheckCircle2,
  HelpCircle,
} from 'lucide-react';

export const revalidate = 120;

export const metadata: Metadata = {
  title: 'NEED ELECTRO Moulvibazar Showroom — Laptop, Computer & CCTV Shop',
  description:
    'Visit the official NEED ELECTRO showroom at MR Plaza, Shop No: 4, Kusumbag, Moulvibazar, Bangladesh for laptops, desktop computers, CCTV cameras, networking devices, and technical support.',
  alternates: {
    canonical: 'https://www.needelectro.store/moulvibazar-showroom',
  },
  openGraph: {
    title: 'NEED ELECTRO Moulvibazar Showroom | MR Plaza, Shop No: 4, Kusumbag',
    description:
      'Trusted laptop, computer, CCTV, and electronics showroom in Moulvibazar: MR Plaza, Shop No: 4, Kusumbag, Moulvibazar, Bangladesh.',
    url: 'https://www.needelectro.store/moulvibazar-showroom',
    type: 'website',
  },
};

const SHOWROOM_FAQS = [
  {
    q: 'What is the exact showroom address of NEED ELECTRO in Moulvibazar?',
    a: 'NEED ELECTRO showroom is located at MR Plaza, Shop No: 4, Kusumbag, Moulvibazar, Bangladesh.',
  },
  {
    q: 'Can I inspect and test laptops in person at the Moulvibazar showroom?',
    a: 'Yes. Customers can inspect display quality, keyboard, ports, and hardware specifications in person at MR Plaza, Shop No: 4, Kusumbag, Moulvibazar before purchasing.',
  },
  {
    q: 'Does NEED ELECTRO have other physical branches outside Moulvibazar?',
    a: 'Our physical showroom is located at MR Plaza, Shop No: 4, Kusumbag, Moulvibazar. Customers across all 64 districts of Bangladesh can order online with nationwide courier delivery.',
  },
  {
    q: 'What products and services are available at the Moulvibazar showroom?',
    a: 'We offer new and used laptops (HP, Dell, Microsoft Surface), desktop computers, computer accessories, CCTV cameras, Wi-Fi routers, electrical products, digital warranty support, EMI verification, and certified local technician dispatch.',
  },
];

async function fetchShowroomProducts() {
  return prisma.product.findMany({
    where: { isActive: true, approvalStatus: 'APPROVED' },
    include: { brand: true, category: true },
    orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
    take: 8,
  });
}

export default async function MoulvibazarShowroomPage() {
  let featuredProducts: Awaited<ReturnType<typeof fetchShowroomProducts>> = [];
  try {
    featuredProducts = await fetchShowroomProducts();
  } catch (error) {
    console.error('[MoulvibazarShowroomPage] Error fetching featured products:', error);
  }

  const localBusinessSchema = {
    '@context': 'https://schema.org',
    '@type': 'ComputerStore',
    name: 'NEED ELECTRO',
    description:
      'Trusted Electrical and Technological Solutions — physical showroom for laptops, computers, CCTV cameras, routers, and electronics in Moulvibazar, Bangladesh.',
    url: 'https://www.needelectro.store/moulvibazar-showroom',
    image: 'https://www.needelectro.store/brand/needelectro-logo.png',
    telephone: BUSINESS_CONFIG.contact.phoneRaw,
    email: BUSINESS_CONFIG.contact.email,
    priceRange: '৳৳',
    address: {
      '@type': 'PostalAddress',
      streetAddress: BUSINESS_CONFIG.showroom.streetAddress,
      addressLocality: BUSINESS_CONFIG.showroom.locality,
      addressRegion: BUSINESS_CONFIG.showroom.region,
      addressCountry: BUSINESS_CONFIG.showroom.countryCode,
    },
    areaServed: [
      { '@type': 'City', name: 'Moulvibazar' },
      { '@type': 'Country', name: 'Bangladesh' },
    ],
  };

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: SHOWROOM_FAQS.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      {/* Hero */}
      <section className="glass-card-dark text-white rounded-3xl p-8 sm:p-12 space-y-5 relative overflow-hidden">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-500/20 border border-brand-400/30 text-brand-300 text-xs font-bold">
          <MapPin className="w-3.5 h-3.5" />
          Official Physical Showroom • Moulvibazar
        </div>
        <h1 className="text-2xl sm:text-4xl md:text-5xl font-black tracking-tight max-w-3xl leading-tight">
          NEED ELECTRO Showroom — Laptop, Computer &amp; Electronics Shop in Moulvibazar
        </h1>
        <p className="text-xs sm:text-base text-slate-300 max-w-2xl leading-relaxed">
          Visit us in person at <strong>{BUSINESS_CONFIG.showroom.fullAddress}</strong> for quality-tested laptops, desktop computers, CCTV surveillance cameras, routers, and electrical solutions.
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <a
            href={BUSINESS_CONFIG.showroom.mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary text-xs py-3 px-5 inline-flex items-center gap-2"
          >
            <MapPin className="w-4 h-4" />
            Get Directions on Google Maps
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href={`tel:${BUSINESS_CONFIG.contact.phoneRaw}`}
            className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/20 inline-flex items-center gap-2 transition"
          >
            <Phone className="w-4 h-4 text-brand-300" />
            Call {BUSINESS_CONFIG.contact.phone}
          </a>
        </div>
      </section>

      {/* Showroom Details vs Nationwide Delivery */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-4">
          <h2 className="text-lg font-black text-slate-900">Verified Showroom Information</h2>
          <div className="space-y-3 text-xs sm:text-sm text-slate-600">
            <p className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
              <span>
                <strong className="text-slate-900 block">Address</strong>
                {BUSINESS_CONFIG.showroom.fullAddress}
              </span>
            </p>
            <p className="flex items-start gap-2.5">
              <Phone className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
              <span>
                <strong className="text-slate-900 block">Phone / WhatsApp</strong>
                <a href={`tel:${BUSINESS_CONFIG.contact.phoneRaw}`} className="hover:text-brand-600">
                  {BUSINESS_CONFIG.contact.phone}
                </a>
              </span>
            </p>
            <p className="flex items-start gap-2.5">
              <Mail className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
              <span>
                <strong className="text-slate-900 block">Email</strong>
                {BUSINESS_CONFIG.contact.email}
              </span>
            </p>
          </div>
          <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
            <p className="font-bold text-slate-900">In-Showroom Shopping Services:</p>
            <p className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Hands-on laptop &amp; hardware testing before purchase</p>
            <p className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Direct warranty verification &amp; technical lab diagnostics</p>
            <p className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Transparent EMI eligibility verification</p>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-4">
          <h2 className="text-lg font-black text-slate-900">Showroom vs. Nationwide Delivery</h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            NEED ELECTRO operates its physical retail showroom at <strong>MR Plaza, Shop No: 4, Kusumbag, Moulvibazar</strong> and serves customers across all 64 districts of Bangladesh through our online store.
          </p>
          <div className="space-y-3 text-xs text-slate-600">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-start gap-2.5">
              <Truck className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-900">Moulvibazar Delivery:</strong> ৳60 (24–48 hours, free on orders ≥ ৳10,000) or free showroom pickup.
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-900">Nationwide Online Delivery (63 Other Districts):</strong> ৳120 (3–5 business days, free on orders ≥ ৳15,000).
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
            {[
              { href: '/category/laptop', label: 'Laptop', icon: Laptop },
              { href: '/category/cctv-camera', label: 'CCTV Camera', icon: Camera },
              { href: '/category/router', label: 'Router', icon: Wifi },
              { href: '/category/electrical-products', label: 'Electrical Products', icon: Zap },
            ].map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="flex flex-col items-center gap-1.5 p-3 rounded-2xl bg-brand-50/60 hover:bg-brand-100/70 text-brand-700 text-xs font-bold transition"
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Available Products */}
      {featuredProducts.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-black text-slate-900">
              In-Stock Products Available at Moulvibazar Showroom
            </h2>
            <Link href="/shop" className="text-xs font-bold text-brand-600 hover:underline">
              View All Products &rarr;
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {featuredProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Local FAQs */}
      <section className="space-y-4">
        <h2 className="text-xl font-black text-slate-900">Moulvibazar Showroom FAQs</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SHOWROOM_FAQS.map((faq) => (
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
    </div>
  );
}
