import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import prisma from '@/lib/db';
import CategoryIcon from '@/components/common/CategoryIcon';
import { OFFICIAL_PRODUCT_CATEGORIES } from '@/lib/config/categories';
import {
  ShieldCheck,
  Zap,
  Cpu,
  HardDrive,
  Wrench,
  ArrowRight,
  Layers,
  ShoppingBag,
  ChevronRight,
} from 'lucide-react';

export const revalidate = 120;

export const metadata: Metadata = {
  title: 'All 24 Product Categories | NEED ELECTRO Bangladesh',
  description:
    'Explore all 24 official NEED ELECTRO product categories: Laptop, Desktop Computer, CCTV Camera, Computer Accessories, Router, Networking Products, Printer, Scanner, Smartphone, Monitor, UPS, Electrical Products & more.',
  alternates: {
    canonical: 'https://www.needelectro.store/categories',
  },
};

export default async function CategoriesPage() {
  let dbCategories: any[] = [];
  try {
    dbCategories = await prisma.productCategory.findMany({
      where: { isActive: true },
      include: {
        _count: { select: { products: { where: { isActive: true, approvalStatus: 'APPROVED' } } } },
      },
      orderBy: { sortOrder: 'asc' },
    });
  } catch (err) {
    console.warn('[CategoriesPage] Error fetching categories:', err);
  }

  const countBySlug = new Map<string, number>(
    dbCategories.map((c) => [c.slug, c._count?.products ?? 0])
  );

  const serviceHighlights = [
    {
      title: 'Complete House & Building Wiring',
      slug: 'complete-house-electrical-wiring',
      href: '/services/complete-house-electrical-wiring',
      icon: Zap,
      color: 'text-amber-500 bg-amber-500/10',
      description: 'Conduit laying, DB dressing, load balance & earthing testing by licensed technicians.',
    },
    {
      title: 'CCTV Camera Setup & Networking',
      slug: 'cctv-camera-installation-setup',
      href: '/services/cctv-camera-installation-setup',
      icon: ShieldCheck,
      color: 'text-brand-600 bg-brand-500/10',
      description: 'IP/HD camera positioning, cabling, NVR storage & remote mobile monitoring.',
    },
    {
      title: 'Laptop & Desktop Hardware Servicing',
      slug: 'laptop-desktop-hardware-servicing',
      href: '/services/laptop-desktop-hardware-servicing',
      icon: HardDrive,
      color: 'text-purple-600 bg-purple-500/10',
      description: 'Thermal repasting, motherboard diagnostics, display replacement & OS setup.',
    },
    {
      title: 'IPS, UPS & Solar Inverter Setup',
      slug: 'ips-ups-solar-inverter-installation',
      href: '/services/ips-ups-solar-inverter-installation',
      icon: Cpu,
      color: 'text-emerald-600 bg-emerald-500/10',
      description: 'Battery bank maintenance, automatic changeover switch & solar hybrid wiring.',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-10">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-[#002B5B] to-slate-900 text-white rounded-3xl p-6 sm:p-10 relative overflow-hidden shadow-xl border border-white/10">
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#008CFF]/20 blur-3xl rounded-full pointer-events-none" />
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-[11px] font-bold text-brand-300 border border-white/15">
            <Layers className="w-3.5 h-3.5" />
            Official 24 Product Categories
          </div>
          <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
            Explore All Product Categories
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Browse NEED ELECTRO&apos;s standardized catalog of laptops, desktop computers, CCTV cameras, networking devices, printers, smart gadgets, and electrical products across Bangladesh.
          </p>
          <div className="pt-2 flex items-center gap-3">
            <Link
              href="/shop"
              className="btn-primary text-xs py-2 px-4 inline-flex items-center gap-1.5"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              All Products
            </Link>
            <Link
              href="/services"
              className="text-xs font-bold px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 transition inline-flex items-center gap-1.5"
            >
              <Wrench className="w-3.5 h-3.5" />
              All Services
            </Link>
          </div>
        </div>
      </div>

      {/* 1. ALL 24 OFFICIAL PRODUCT CATEGORIES (Exact Order 1–24) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-brand-600">
              Hardware &amp; Technology Directory
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
              Official Product Categories ({OFFICIAL_PRODUCT_CATEGORIES.length})
            </h2>
          </div>
          <Link
            href="/shop"
            className="text-xs font-bold text-brand-600 hover:text-brand-700 flex items-center gap-1 group"
          >
            <span>Shop All</span>
            <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {OFFICIAL_PRODUCT_CATEGORIES.map((cat) => {
            const count = countBySlug.get(cat.slug) ?? 0;
            return (
              <Link
                key={cat.slug}
                href={`/category/${cat.slug}`}
                prefetch={false}
                className="bg-white rounded-2xl border border-slate-200/90 hover:border-[#008CFF] hover:shadow-md p-5 flex flex-col justify-between transition group space-y-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-10 h-10 rounded-xl bg-[#008CFF]/10 text-[#008CFF] group-hover:bg-[#008CFF] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                      <CategoryIcon icon={cat.icon} className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                      {count} {count === 1 ? 'Item' : 'Items'}
                    </span>
                  </div>
                  <h3 className="text-sm font-black text-slate-900 group-hover:text-[#008CFF] transition-colors">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed line-clamp-2">
                    {cat.shortDescription}
                  </p>
                </div>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-[#008CFF]">
                  <span>Browse {cat.name}</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 2. SERVICES SECTION */}
      <section className="space-y-4 pt-4 border-t border-slate-200/60">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600">
              On-Site Technical Services
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
              Professional Electrical &amp; Tech Services
            </h2>
          </div>
          <Link
            href="/services"
            className="text-xs font-bold text-amber-600 hover:text-amber-700 flex items-center gap-1 group"
          >
            <span>View All</span>
            <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {serviceHighlights.map((srv) => {
            const Icon = srv.icon;
            return (
              <Link
                key={srv.slug}
                href={srv.href}
                prefetch={false}
                className="card-premium p-4 sm:p-5 rounded-2xl flex flex-col justify-between hover:shadow-md transition-all duration-200 group"
              >
                <div className="space-y-2.5">
                  <div className={`w-10 h-10 rounded-xl ${srv.color} flex items-center justify-center`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 group-hover:text-brand-600 transition-colors leading-snug">
                    {srv.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 leading-relaxed line-clamp-2">
                    {srv.description}
                  </p>
                </div>
                <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-brand-600">
                  <span>Book Service</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
