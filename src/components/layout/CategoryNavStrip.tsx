'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Layers } from 'lucide-react';
import { OFFICIAL_PRODUCT_CATEGORIES } from '@/lib/config/categories';
import CategoryIcon from '@/components/common/CategoryIcon';

export default function CategoryNavStrip() {
  const pathname = usePathname();

  return (
    <div
      aria-label="Official Product Categories"
      className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-[0_1px_4px_rgba(15,23,42,0.03)]"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 xl:px-8">
        <div className="flex items-center gap-2 py-2 overflow-x-auto no-scrollbar scroll-smooth">
          <Link
            href="/shop"
            prefetch={false}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-all shrink-0 ${
              pathname === '/shop'
                ? 'bg-[#008CFF] text-white border-[#008CFF] shadow-xs'
                : 'bg-white text-slate-700 border-slate-200/90 hover:border-[#008CFF]/60 hover:text-[#008CFF] hover:bg-blue-50/40'
            }`}
          >
            <Layers
              className={`w-3.5 h-3.5 shrink-0 ${
                pathname === '/shop' ? 'text-white' : 'text-[#008CFF]'
              }`}
            />
            <span>All Products</span>
          </Link>

          {OFFICIAL_PRODUCT_CATEGORIES.map((cat) => {
            const href = `/category/${cat.slug}`;
            const isActive = pathname === href;
            return (
              <Link
                key={cat.slug}
                href={href}
                prefetch={false}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-all shrink-0 ${
                  isActive
                    ? 'bg-[#008CFF] text-white border-[#008CFF] shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200/90 hover:border-[#008CFF]/60 hover:text-[#008CFF] hover:bg-blue-50/40'
                }`}
              >
                <CategoryIcon
                  icon={cat.icon}
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isActive ? 'text-white' : 'text-[#008CFF]'
                  }`}
                />
                <span>{cat.name}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
