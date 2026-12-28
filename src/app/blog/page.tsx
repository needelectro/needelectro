import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { BLOG_GUIDES } from '@/lib/data/blogGuides';
import { BookOpen, Clock, ArrowRight } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Buying Guides & Tech Blog — Laptops, CCTV & Networking in Bangladesh',
  description:
    'Practical, verified buying guides for students, professionals, and homeowners in Bangladesh: laptop comparisons, used laptop inspection checklists, CCTV setup, and Wi-Fi router tips.',
  alternates: {
    canonical: 'https://www.needelectro.store/blog',
  },
};

export default function BlogIndexPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <section className="glass-card-dark text-white rounded-3xl p-8 sm:p-12 space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-bold text-brand-300">
          <BookOpen className="w-3.5 h-3.5" />
          NEED ELECTRO Knowledge Center
        </div>
        <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
          Electronics &amp; Laptop Buying Guides for Bangladesh
        </h1>
        <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
          Honest hardware comparisons, inspection checklists, and practical setup guides written to help buyers across Bangladesh choose the right laptop, CCTV system, or router.
        </p>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {BLOG_GUIDES.map((guide) => (
          <article
            key={guide.slug}
            className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col justify-between hover:shadow-md hover:border-brand-300 transition space-y-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-brand-700 bg-brand-50 px-2.5 py-0.5 rounded-full">
                  {guide.category}
                </span>
                <span className="text-slate-400 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {guide.readTime}
                </span>
              </div>
              <h2 className="text-base font-black text-slate-900 leading-snug">
                <Link href={`/blog/${guide.slug}`} className="hover:text-brand-600 transition">
                  {guide.title}
                </Link>
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                {guide.excerpt}
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <Link
                href={`/category/${guide.relatedCategorySlug}`}
                className="text-slate-500 hover:text-brand-600 font-medium"
              >
                {guide.relatedCategoryName}
              </Link>
              <Link
                href={`/blog/${guide.slug}`}
                className="font-bold text-brand-600 hover:text-brand-700 inline-flex items-center gap-1"
              >
                Read Guide <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
