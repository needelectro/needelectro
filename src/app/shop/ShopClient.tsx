'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  ShoppingBag,
  Search,
  Filter,
  Check,
  ShieldCheck,
  Truck,
  X,
  ArrowUpDown,
} from 'lucide-react';
import { useCart } from '@/lib/context/CartContext';
import ProductCard from '@/components/common/ProductCard';

interface ShopClientProps {
  initialProducts: any[];
  categories: { id: string; name: string; slug: string; productCount: number }[];
  brands: { id: string; name: string; slug: string; productCount: number }[];
}

export default function ShopClient({
  initialProducts,
  categories,
  brands,
}: ShopClientProps) {
  const { addToCart } = useCart();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [selectedCategory, setSelectedCategory] = useState<string>(
    searchParams.get('category') || 'all'
  );
  const [selectedBrand, setSelectedBrand] = useState<string>(
    searchParams.get('brand') || 'all'
  );
  const [selectedCondition, setSelectedCondition] = useState<string>(
    searchParams.get('condition') || 'all'
  );
  const [inStockOnly, setInStockOnly] = useState<boolean>(
    searchParams.get('inStock') === 'true'
  );
  const [sortBy, setSortBy] = useState<string>(
    searchParams.get('sort') || 'featured'
  );
  const [searchQuery, setSearchQuery] = useState<string>(
    searchParams.get('q') || searchParams.get('search') || ''
  );
  const [addedNotice, setAddedNotice] = useState<string | null>(null);

  // Sync if URL query params change via navigation (e.g. header search or category links)
  useEffect(() => {
    const q = searchParams.get('q') || searchParams.get('search') || '';
    const cat = searchParams.get('category') || 'all';
    const br = searchParams.get('brand') || 'all';
    const cond = searchParams.get('condition') || 'all';
    setSearchQuery(q);
    setSelectedCategory(cat);
    setSelectedBrand(br);
    setSelectedCondition(cond);
  }, [searchParams]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = initialProducts.filter((p) => {
      if (selectedCategory !== 'all' && p.category?.slug !== selectedCategory) {
        return false;
      }
      if (selectedBrand !== 'all' && p.brand?.slug !== selectedBrand) {
        return false;
      }
      if (selectedCondition !== 'all' && p.condition !== selectedCondition) {
        return false;
      }
      if (inStockOnly && (typeof p.stock !== 'number' || p.stock <= 0)) {
        return false;
      }
      if (q) {
        const haystack = [
          p.name,
          p.sku,
          p.brand?.name,
          p.category?.name,
          p.shortDescription,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') {
      sorted.sort((a, b) => (a.discountPrice ?? a.price) - (b.discountPrice ?? b.price));
    } else if (sortBy === 'price-desc') {
      sorted.sort((a, b) => (b.discountPrice ?? b.price) - (a.discountPrice ?? a.price));
    } else if (sortBy === 'newest') {
      sorted.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    return sorted;
  }, [
    initialProducts,
    selectedCategory,
    selectedBrand,
    selectedCondition,
    inStockOnly,
    sortBy,
    searchQuery,
  ]);

  const handleReset = () => {
    setSelectedCategory('all');
    setSelectedBrand('all');
    setSelectedCondition('all');
    setInStockOnly(false);
    setSortBy('featured');
    setSearchQuery('');
    router.replace('/shop', { scroll: false });
  };

  const handleAddToCart = (product: any, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    addToCart(product, 1);
    setAddedNotice(product.name);
    setTimeout(() => setAddedNotice(null), 3000);
  };

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    selectedBrand !== 'all' ||
    selectedCondition !== 'all' ||
    inStockOnly ||
    Boolean(searchQuery.trim());

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Toast Notification */}
      {addedNotice && (
        <div className="fixed top-20 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-3 text-xs border border-slate-700 animate-in slide-in-from-top-4">
          <div className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center">
            <Check className="w-3.5 h-3.5" />
          </div>
          <div>
            <p className="font-bold">Added to Cart!</p>
            <p className="text-[11px] text-slate-400 line-clamp-1">{addedNotice}</p>
          </div>
          <Link href="/cart" className="ml-2 btn-primary text-[10px] py-1 px-2.5">
            View Cart
          </Link>
        </div>
      )}

      {/* Header Banner */}
      <div className="glass-card-dark text-white rounded-3xl p-6 sm:p-10 md:p-12 relative overflow-hidden shadow-2xl">
        <div className="absolute -top-20 -right-20 w-80 h-80 bg-[radial-gradient(circle,rgba(8,127,229,0.25)_0%,rgba(8,127,229,0)_70%)] pointer-events-none rounded-full" />
        <div className="max-w-2xl relative z-10 space-y-3">
          <span className="text-xs font-bold uppercase tracking-wider text-brand-400">
            NEED ELECTRO Store • {initialProducts.length} Published Products
          </span>
          <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
            Laptops, Computers, CCTV &amp; Electronics in Bangladesh
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Shop verified HP, Dell, and Microsoft laptops, CCTV surveillance, routers, and electrical products. Pickup at our Moulvibazar showroom (MR Plaza, Shop No: 4, Kusumbag) or order with nationwide 64-district delivery.
          </p>
          <div className="flex flex-wrap gap-4 pt-1 text-[11px] text-slate-300">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" /> Digital Serial Warranty
            </span>
            <span className="flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-brand-400" /> ৳60 Moulvibazar • ৳120 Nationwide
            </span>
          </div>
        </div>
      </div>

      {/* Search, Brand, Condition, Stock & Sort Toolbar */}
      <div className="space-y-4">
        <div className="bg-white p-3 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          {/* Search input */}
          <div className="flex-1 flex items-center gap-2 px-2 py-1 rounded-xl bg-slate-50 border border-slate-200/80 min-w-0">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              placeholder="Search by product name, model, brand, or SKU..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full text-xs sm:text-sm bg-transparent border-none focus:outline-hidden text-slate-800 placeholder:text-slate-400 py-1.5"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg shrink-0"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filter Dropdowns */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by brand"
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value)}
              className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 focus:outline-brand-500"
            >
              <option value="all">All Brands</option>
              {brands.map((b) => (
                <option key={b.id} value={b.slug}>
                  {b.name} ({b.productCount})
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by condition"
              value={selectedCondition}
              onChange={(e) => setSelectedCondition(e.target.value)}
              className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 focus:outline-brand-500"
            >
              <option value="all">All Conditions</option>
              <option value="NEW">Brand New</option>
              <option value="REFURBISHED">Refurbished / Used</option>
            </select>

            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="rounded text-brand-600 focus:ring-brand-500"
              />
              In Stock Only
            </label>

            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
              <select
                aria-label="Sort products"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="text-xs font-semibold bg-transparent text-slate-700 focus:outline-hidden"
              >
                <option value="featured">Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="newest">Newest First</option>
              </select>
            </div>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all border ${
              selectedCategory === 'all'
                ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200'
            }`}
          >
            All Products ({initialProducts.length})
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCategory(c.slug)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all border ${
                selectedCategory === c.slug
                  ? 'bg-brand-600 text-white border-brand-600 shadow-xs'
                  : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200'
              }`}
            >
              {c.name} ({c.productCount})
            </button>
          ))}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-1.5 rounded-full text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 whitespace-nowrap flex items-center gap-1 transition-colors"
            >
              <X className="w-3 h-3" />
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>
          Showing <strong className="text-slate-900">{filteredProducts.length}</strong> of{' '}
          {initialProducts.length} products
        </span>
        <Link href="/categories" className="font-semibold text-brand-600 hover:underline flex items-center gap-1">
          <Filter className="w-3.5 h-3.5" /> Browse Category Pages
        </Link>
      </div>

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-3xl border border-slate-200 space-y-3">
          <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">No Matching Products Found</h2>
          <p className="text-xs text-slate-500">Try clearing your filters or searching another model or brand.</p>
          <button type="button" onClick={handleReset} className="btn-primary text-xs py-2 px-5">
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onAddToCart={(p, e) => handleAddToCart(p, e)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
