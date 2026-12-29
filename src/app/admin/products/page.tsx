'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Package, Boxes, Plus, Search, RefreshCw,
  Edit2, Trash2, Archive, CheckSquare, Square, Download, X, Star,
  ChevronDown, ChevronUp, ScanBarcode, ChevronLeft, ChevronRight
} from 'lucide-react';
import { invalidateFastCache } from '@/lib/fastFetch';
import { useAuth } from '@/lib/context/AuthContext';
import { hasPermission } from '@/lib/permissions';
import BarcodeScannerModal from '@/components/admin/BarcodeScannerModal';

interface Product {
  id: string;
  name: string;
  slug: string;
  sku: string;
  barcode?: string | null;
  price: number;
  costPrice?: number | null;
  discountPrice?: number | null;
  stock: number;
  availableStock?: number;
  condition: string;
  warrantyPeriodMonths: number;
  shortDescription?: string | null;
  description?: string | null;
  images: string[] | string;
  isFeatured: boolean;
  isActive: boolean;
  category?: { id: string; name: string; slug: string };
  brand?: { id: string; name: string; slug: string };
  createdAt: string;
}

const BRANCH_OPTIONS = [
  'Moulvibazar Headquarters',
  'Sreemangal Regional Branch',
  'Sylhet Central Hub',
  'Dhaka Enterprise Center',
];

export default function AdminProductsPage() {
  const { user } = useAuth();
  const canWrite = hasPermission(user, 'products:write');
  const canSeeCost =
    hasPermission(user, 'purchases:read') ||
    hasPermission(user, 'suppliers:finance') ||
    canWrite;

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [brands, setBrands] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [counts, setCounts] = useState<{ all: number; inStock: number }>({ all: 0, inStock: 0 });
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, limit: 30 });
  const [loading, setLoading] = useState(true);

  // Stock View Tab: 'ALL' vs 'IN_STOCK' (Stock Products)
  const [stockTab, setStockTab] = useState<'ALL' | 'IN_STOCK'>('ALL');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('');
  const [selectedWarehouseId, setSelectedWarehouseId] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('default');
  const [page, setPage] = useState(1);
  const [scannerOpen, setScannerOpen] = useState(false);

  // Selection for bulk actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  // Collapsible sections in Add/Edit product form
  const [openSections, setOpenSections] = useState({
    basic: true,
    pricing: true,
    inventory: true,
    specs: false,
    media: false,
  });

  // Form state
  const [form, setForm] = useState({
    name: '',
    categorySlug: '',
    brandName: '',
    price: 3500,
    salePrice: '',
    sku: '',
    barcode: '',
    stockQuantity: 10,
    warehouse: 'Main Warehouse',
    branch: BRANCH_OPTIONS[0],
    reorderLevel: 5,
    warrantyMonths: 12,
    shortDescription: '',
    seoTitle: '',
    metaDescription: '',
    condition: 'NEW',
    images: '/logo.png',
    isFeatured: false,
    isActive: true,
  });

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Debounce search for fast server-side filtering
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 200);
    return () => clearTimeout(t);
  }, [search]);

  const loadProducts = useCallback(async (_forceRefresh = false) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        includeAll: 'true',
        limit: '30',
        page: String(page),
        status: statusFilter,
        sort: sortBy,
      });
      if (stockTab === 'IN_STOCK') params.set('inStockOnly', 'true');
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (selectedCategory) params.set('category', selectedCategory);
      if (selectedBrand) params.set('brand', selectedBrand);
      if (selectedWarehouseId) params.set('warehouseId', selectedWarehouseId);

      const res = await fetch(`/api/v1/products?${params.toString()}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products || []);
        if (data.categories) setCategories(data.categories);
        if (data.brands) setBrands(data.brands);
        if (data.warehouses) setWarehouses(data.warehouses);
        if (data.counts) setCounts(data.counts);
        if (data.pagination) setPagination(data.pagination);
        if (data.categories?.length > 0) {
          setForm((prev) => (prev.categorySlug ? prev : { ...prev, categorySlug: data.categories[0].slug }));
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, sortBy, stockTab, debouncedSearch, selectedCategory, selectedBrand, selectedWarehouseId]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('search');
      if (q) setSearch(q);
      if (params.get('stock') === 'in_stock') setStockTab('IN_STOCK');
      if (params.get('action') === 'new' && canWrite) {
        setShowAddModal(true);
      }
    }
  }, [canWrite]);

  const handleOpenAdd = () => {
    setForm({
      name: '',
      categorySlug: categories[0]?.slug || '',
      brandName: brands[0]?.name || 'NEED ELECTRO',
      price: 1500,
      salePrice: '',
      sku: `NE-${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
      barcode: '',
      stockQuantity: 10,
      warehouse: 'Main Warehouse',
      branch: BRANCH_OPTIONS[0],
      reorderLevel: 5,
      warrantyMonths: 12,
      shortDescription: '',
      seoTitle: '',
      metaDescription: '',
      condition: 'NEW',
      images: '/logo.png',
      isFeatured: false,
      isActive: true,
    });
    setOpenSections({ basic: true, pricing: true, inventory: true, specs: false, media: false });
    setShowAddModal(true);
  };

  const handleOpenEdit = (p: Product) => {
    setEditingProduct(p);
    setForm({
      name: p.name,
      categorySlug: p.category?.slug || categories[0]?.slug || '',
      brandName: p.brand?.name || '',
      price: p.price,
      salePrice: p.discountPrice ? String(p.discountPrice) : '',
      sku: p.sku,
      barcode: p.sku,
      stockQuantity: p.stock,
      warehouse: 'Main Warehouse',
      branch: BRANCH_OPTIONS[0],
      reorderLevel: 5,
      warrantyMonths: p.warrantyPeriodMonths || 12,
      shortDescription: p.shortDescription || '',
      seoTitle: p.name,
      metaDescription: p.shortDescription || '',
      condition: p.condition || 'NEW',
      images: Array.isArray(p.images) ? p.images[0] : (p.images || '/logo.png'),
      isFeatured: p.isFeatured,
      isActive: p.isActive,
    });
    setOpenSections({ basic: true, pricing: true, inventory: true, specs: false, media: false });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setMessage('');
    try {
      const effectiveSku = form.sku.trim() || form.barcode.trim();
      if (editingProduct) {
        const res = await fetch('/api/v1/products', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingProduct.id,
            name: form.name,
            categorySlug: form.categorySlug,
            price: Number(form.price),
            discountPrice: form.salePrice ? Number(form.salePrice) : null,
            stock: Number(form.stockQuantity),
            sku: effectiveSku,
            condition: form.condition,
            warrantyPeriodMonths: Number(form.warrantyMonths),
            shortDescription: form.shortDescription,
            description: form.metaDescription || form.shortDescription,
            images: form.images,
            isFeatured: form.isFeatured,
            isActive: form.isActive,
          }),
        });
        if (res.ok) {
          setMessage('Product updated successfully!');
          setEditingProduct(null);
          invalidateFastCache('/api/v1/products');
          loadProducts(true);
        } else {
          const err = await res.json().catch(() => ({}));
          setMessage(err.error || 'Failed to update product.');
        }
      } else {
        const res = await fetch('/api/v1/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...form,
            sku: effectiveSku,
            categorySlug: form.categorySlug || categories[0]?.slug,
          }),
        });
        if (res.ok) {
          setMessage('Product added successfully!');
          setShowAddModal(false);
          invalidateFastCache('/api/v1/products');
          loadProducts(true);
        } else {
          const err = await res.json().catch(() => ({}));
          setMessage(err.error || 'Failed to create product.');
        }
      }
    } catch {
      setMessage('Network error while saving product.');
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveOrDelete = async (id: string, permanent = false) => {
    const actionText = permanent ? 'permanently delete' : 'archive';
    if (!confirm(`Are you sure you want to ${actionText} this product?`)) return;

    try {
      const res = await fetch(`/api/v1/products?id=${id}${permanent ? '&permanent=true' : ''}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok) {
        setMessage(data.message || 'Operation successful.');
        invalidateFastCache('/api/v1/products');
        loadProducts(true);
      } else {
        alert(data.error || 'Failed to remove product.');
      }
    } catch {
      alert('Network error.');
    }
  };

  const handleBulkAction = async (action: 'ACTIVATE' | 'DEACTIVATE' | 'ARCHIVE') => {
    if (selectedIds.length === 0) return;
    if (!confirm(`Apply ${action} to ${selectedIds.length} selected product(s)?`)) return;

    setSaving(true);
    try {
      await Promise.all(
        selectedIds.map((id) =>
          fetch('/api/v1/products', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id,
              isActive: action === 'ACTIVATE',
            }),
          })
        )
      );
      setSelectedIds([]);
      invalidateFastCache('/api/v1/products');
      loadProducts(true);
    } catch {
      alert('Bulk operation failed');
    } finally {
      setSaving(false);
    }
  };

  const exportSelectedCsv = () => {
    const listToExport = selectedIds.length > 0
      ? products.filter((p) => selectedIds.includes(p.id))
      : filteredProducts;

    let csv = 'data:text/csv;charset=utf-8,ID,SKU,Name,Category,Brand,Price,SalePrice,Stock,Status\n';
    listToExport.forEach((p) => {
      csv += `"${p.id}","${p.sku}","${p.name}","${p.category?.name || ''}","${p.brand?.name || ''}",${p.price},${p.discountPrice || ''},${p.stock},"${p.isActive ? 'Active' : 'Archived'}"\n`;
    });

    const encoded = encodeURI(csv);
    const link = document.createElement('a');
    link.href = encoded;
    link.download = `products_export_${new Date().toISOString().substring(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Strict defensive enforcement alongside server-side available_stock > 0 filter
  const getAvailableStock = (p: Product) =>
    typeof p.availableStock === 'number' ? p.availableStock : Number(p.stock ?? 0);

  const filteredProducts = products.filter((p) => {
    if (stockTab === 'IN_STOCK' && getAvailableStock(p) <= 0) return false;
    return true;
  });

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredProducts.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredProducts.map((p) => p.id));
    }
  };

  const getThumb = (p: Product) => {
    if (Array.isArray(p.images)) return p.images[0] || '/logo.png';
    if (typeof p.images === 'string' && p.images.trim()) return p.images.split(',')[0].trim();
    return '/logo.png';
  };

  return (
    <div className="p-3 sm:p-5 lg:p-6 space-y-4 max-w-[1600px] mx-auto">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div>
          <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Package className="w-5 h-5 text-[#008CFF]" />
            Product Catalog
          </h1>
          <p className="text-xs text-slate-500 hidden sm:block">
            Manage SKUs, pricing, stock, categories, and storefront visibility.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={exportSelectedCsv}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 transition shadow-2xs"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>
          {canWrite && (
            <button
              onClick={handleOpenAdd}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#008CFF] text-white rounded-xl text-xs font-bold hover:bg-blue-600 transition shadow-2xs app-tap"
            >
              <Plus className="w-4 h-4" />
              Add Product
            </button>
          )}
          <button
            onClick={() => loadProducts(true)}
            className="p-2 border border-slate-300 rounded-xl text-slate-700 bg-white hover:bg-slate-50 shadow-2xs"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {message && (
        <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center justify-between">
          <span>{message}</span>
          <button onClick={() => setMessage('')}><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Compact 2-Column Mobile / 4-Column Desktop KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-[11px] font-bold text-slate-500">All Matching SKUs</p>
          <p className="text-lg font-black text-slate-900 mt-0.5">{counts.all || products.length}</p>
        </div>
        <div className="bg-white p-3 rounded-xl border border-emerald-200 bg-emerald-50/20 shadow-sm">
          <p className="text-[11px] font-bold text-emerald-700">In Stock (&gt;0)</p>
          <p className="text-lg font-black text-emerald-800 mt-0.5">{counts.inStock}</p>
        </div>
        <div className="bg-white p-3 rounded-xl border border-amber-200 bg-amber-50/20 shadow-sm">
          <p className="text-[11px] font-bold text-amber-700">Low Stock (&le;5)</p>
          <p className="text-lg font-black text-amber-800 mt-0.5">
            {filteredProducts.filter((p) => getAvailableStock(p) > 0 && getAvailableStock(p) <= 5).length}
          </p>
        </div>
        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-[11px] font-bold text-slate-500">Out of Stock (0)</p>
          <p className="text-lg font-black text-rose-700 mt-0.5">
            {Math.max(0, (counts.all || 0) - (counts.inStock || 0))}
          </p>
        </div>
      </div>

      {/* Horizontal View Switcher Row: [ All ] [ Stock Products ] + Search & Filters */}
      <div className="bg-white p-2.5 sm:p-3 rounded-xl border border-slate-200 shadow-sm space-y-2.5">
        <div
          role="tablist"
          aria-label="Product Stock View"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={stockTab === 'ALL'}
            onClick={() => {
              setStockTab('ALL');
              setPage(1);
              setSelectedIds([]);
            }}
            className={`h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition app-tap ${
              stockTab === 'ALL'
                ? 'bg-[#008CFF] text-white shadow-sm'
                : 'bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>All</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                stockTab === 'ALL' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              {counts.all}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={stockTab === 'IN_STOCK'}
            onClick={() => {
              setStockTab('IN_STOCK');
              setPage(1);
              setSelectedIds([]);
            }}
            className={`h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition app-tap ${
              stockTab === 'IN_STOCK'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Boxes className="w-3.5 h-3.5" />
            <span>Stock Products</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                stockTab === 'IN_STOCK' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {counts.inStock}
            </span>
          </button>

          {warehouses.length > 0 && (
            <select
              aria-label="Filter by Warehouse"
              value={selectedWarehouseId}
              onChange={(e) => {
                setSelectedWarehouseId(e.target.value);
                setPage(1);
              }}
              className="h-9 px-2.5 ml-auto rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 shrink-0"
            >
              <option value="">All Warehouses (Consolidated)</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex gap-1.5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, model, SKU, barcode..."
              className="w-full h-10 pl-9 pr-3 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#008CFF]"
            />
          </div>
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="h-10 px-3 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 app-tap"
            title="Scan Barcode"
          >
            <ScanBarcode className="w-4 h-4 text-emerald-400" />
            <span className="hidden sm:inline">Scan</span>
          </button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          <select
            aria-label="Filter by Status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 px-2.5 border border-slate-200 rounded-xl text-xs font-semibold bg-slate-50 text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Only</option>
            <option value="ARCHIVED">Archived</option>
          </select>
          <select
            aria-label="Filter by Category"
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setPage(1);
            }}
            className="h-9 px-2.5 border border-slate-200 rounded-xl text-xs font-semibold bg-slate-50 text-slate-700"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </select>
          <select
            aria-label="Filter by Brand"
            value={selectedBrand}
            onChange={(e) => {
              setSelectedBrand(e.target.value);
              setPage(1);
            }}
            className="h-9 px-2.5 border border-slate-200 rounded-xl text-xs font-semibold bg-slate-50 text-slate-700"
          >
            <option value="">All Brands</option>
            {brands.map((b) => (
              <option key={b.slug} value={b.slug}>{b.name}</option>
            ))}
          </select>
          <select
            aria-label="Sort Products"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(1);
            }}
            className="h-9 px-2.5 border border-slate-200 rounded-xl text-xs font-semibold bg-slate-50 text-slate-700"
          >
            <option value="default">Sort: Featured &amp; Newest</option>
            <option value="stock_desc">Stock: High to Low</option>
            <option value="stock_asc">Stock: Low to High</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name_asc">Name: A to Z</option>
          </select>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && canWrite && (
        <div className="bg-blue-50 border border-blue-200 p-2.5 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-blue-900">
            {selectedIds.length} selected
          </span>
          <div className="flex items-center gap-1.5">
            <button onClick={() => handleBulkAction('ACTIVATE')} className="px-2.5 py-1.5 bg-emerald-600 text-white rounded-lg font-bold">
              Active
            </button>
            <button onClick={() => handleBulkAction('DEACTIVATE')} className="px-2.5 py-1.5 bg-amber-600 text-white rounded-lg font-bold">
              Inactive
            </button>
            <button onClick={() => setSelectedIds([])} className="px-2 py-1.5 text-slate-600 font-semibold">
              Clear
            </button>
          </div>
        </div>
      )}

      {/* MOBILE COMPACT PRODUCT ROWS (<768px) */}
      <div className="md:hidden bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden divide-y divide-slate-100">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-400">Loading catalog...</div>
        ) : filteredProducts.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">No products found.</div>
        ) : (
          filteredProducts.map((p) => (
            <div key={p.id} className="p-2.5 flex items-center gap-2.5">
              <img
                src={getThumb(p)}
                alt={p.name}
                loading="lazy"
                className="w-11 h-11 rounded-lg object-cover bg-slate-100 border border-slate-200 shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1">
                  <p className="text-[13px] font-bold text-slate-900 truncate">{p.name}</p>
                  {p.isFeatured && <Star className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />}
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mt-0.5 flex-wrap">
                  <span className="font-mono bg-slate-100 px-1.5 py-0.2 rounded">{p.sku}</span>
                  <span className="truncate max-w-[110px]">{p.category?.name || 'General'}</span>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs font-black text-slate-950">
                    ৳{(p.discountPrice ?? p.price).toLocaleString()}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                      getAvailableStock(p) <= 0
                        ? 'bg-rose-50 text-rose-700'
                        : getAvailableStock(p) <= 5
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {getAvailableStock(p)} in stock
                  </span>
                  {!p.isActive && (
                    <span className="text-[10px] font-bold text-slate-400">Archived</span>
                  )}
                </div>
              </div>
              {canWrite && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => handleOpenEdit(p)}
                    className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center app-tap"
                    aria-label="Edit Product"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleArchiveOrDelete(p.id, false)}
                    className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center app-tap"
                    aria-label="Archive Product"
                  >
                    <Archive className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* DESKTOP PRODUCTS TABLE (>=768px — Preserved) */}
      <div className="hidden md:block bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 w-8">
                  <button onClick={toggleSelectAll}>
                    {selectedIds.length > 0 && selectedIds.length === filteredProducts.length ? (
                      <CheckSquare className="w-4 h-4 text-[#008CFF]" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400" />
                    )}
                  </button>
                </th>
                <th className="px-4 py-3">Product Name &amp; SKU</th>
                <th className="px-4 py-3">Category / Brand</th>
                <th className="px-4 py-3">Pricing (BDT)</th>
                <th className="px-4 py-3">Inventory</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#008CFF]" />
                    Loading catalog...
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    No products found matching filters.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  const isSelected = selectedIds.includes(p.id);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => {
                            if (e.target.checked) setSelectedIds([...selectedIds, p.id]);
                            else setSelectedIds(selectedIds.filter((id) => id !== p.id));
                          }}
                          className="rounded text-[#008CFF]"
                        />
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={getThumb(p)}
                            alt={p.name}
                            className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 flex items-center gap-1.5 truncate">
                              <span className="truncate">{p.name}</span>
                              {p.isFeatured && (
                                <span title="Featured"><Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" /></span>
                              )}
                            </div>
                            <div className="text-xs text-slate-400 font-mono">SKU: {p.sku}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-semibold text-slate-800">{p.category?.name || 'General'}</div>
                        <div className="text-xs text-slate-400">{p.brand?.name || 'Brand'}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">৳{p.price.toLocaleString()}</div>
                        {p.discountPrice && (
                          <div className="text-xs text-emerald-600 font-semibold">
                            Sale: ৳{p.discountPrice.toLocaleString()}
                          </div>
                        )}
                        {canSeeCost && typeof p.costPrice === 'number' && (
                          <div className="text-[11px] text-slate-500 font-mono">
                            Cost: ৳{p.costPrice.toLocaleString()}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`font-semibold text-xs px-2 py-0.5 rounded ${
                            getAvailableStock(p) <= 0
                              ? 'bg-rose-50 text-rose-700'
                              : getAvailableStock(p) <= 5
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {getAvailableStock(p)} units
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 text-xs font-semibold rounded-full border ${
                            p.isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border-slate-200'
                          }`}
                        >
                          {p.isActive ? 'Active' : 'Archived'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                        {canWrite && (
                          <>
                            <button
                              onClick={() => handleOpenEdit(p)}
                              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                              title="Edit Product"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleArchiveOrDelete(p.id, false)}
                              className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition"
                              title="Archive / Hide"
                            >
                              <Archive className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleArchiveOrDelete(p.id, true)}
                              className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Server-Side Pagination Controls */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between bg-white px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs">
          <span className="text-slate-600 font-medium">
            Page <strong>{pagination.page}</strong> of <strong>{pagination.totalPages}</strong> ({pagination.total} items)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-bold text-slate-700 disabled:opacity-40 inline-flex items-center gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages || loading}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-bold text-slate-700 disabled:opacity-40 inline-flex items-center gap-1"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* MOBILE-FRIENDLY ADD / EDIT PRODUCT MODAL WITH COLLAPSIBLE SECTIONS & STICKY SAVE */}
      {(showAddModal || editingProduct) && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-sm">
          <form
            onSubmit={handleSaveProduct}
            className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 w-full sm:max-w-xl overflow-hidden max-h-[92vh] flex flex-col"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50">
              <h2 className="text-sm sm:text-base font-black text-slate-900 truncate">
                {editingProduct ? `Edit: ${editingProduct.name}` : 'Add New Product'}
              </h2>
              <button
                type="button"
                onClick={() => { setShowAddModal(false); setEditingProduct(null); }}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 overflow-y-auto flex-1">
              {/* Section 1: Basic Information */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleSection('basic')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 flex items-center justify-between text-xs font-black text-slate-800 uppercase tracking-wide"
                >
                  <span>Basic Information</span>
                  {openSections.basic ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {openSections.basic && (
                  <div className="p-3 space-y-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Product Name *</label>
                      <input
                        type="text"
                        required
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        placeholder="e.g. Dahua 2MP Full Color Bullet Camera"
                        className="w-full h-10 px-3 border border-slate-300 rounded-xl text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Category *</label>
                        <select
                          value={form.categorySlug}
                          onChange={(e) => setForm({ ...form, categorySlug: e.target.value })}
                          className="w-full h-10 px-2.5 border border-slate-300 rounded-xl text-xs bg-white"
                        >
                          {categories.map((c) => (
                            <option key={c.slug} value={c.slug}>{c.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Brand *</label>
                        <input
                          type="text"
                          required
                          value={form.brandName}
                          onChange={(e) => setForm({ ...form, brandName: e.target.value })}
                          placeholder="e.g. Dahua, HP, Dell"
                          className="w-full h-10 px-3 border border-slate-300 rounded-xl text-xs"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">SKU *</label>
                        <input
                          type="text"
                          required
                          value={form.sku}
                          onChange={(e) => setForm({ ...form, sku: e.target.value })}
                          className="w-full h-10 px-3 border border-slate-300 rounded-xl text-xs uppercase font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Barcode</label>
                        <input
                          type="text"
                          value={form.barcode}
                          onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                          placeholder="Optional barcode"
                          className="w-full h-10 px-3 border border-slate-300 rounded-xl text-xs font-mono"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Section 2: Pricing */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleSection('pricing')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 flex items-center justify-between text-xs font-black text-slate-800 uppercase tracking-wide"
                >
                  <span>Pricing (BDT ৳)</span>
                  {openSections.pricing ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {openSections.pricing && (
                  <div className="p-3 grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Selling Price (৳) *</label>
                      <input
                        type="number"
                        inputMode="decimal"
                        required
                        min={0}
                        value={form.price}
                        onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                        className="w-full h-10 px-3 border border-slate-300 rounded-xl text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Discounted Price (৳)</label>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        value={form.salePrice}
                        onChange={(e) => setForm({ ...form, salePrice: e.target.value })}
                        placeholder="Optional offer price"
                        className="w-full h-10 px-3 border border-slate-300 rounded-xl text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Section 3: Inventory */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleSection('inventory')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 flex items-center justify-between text-xs font-black text-slate-800 uppercase tracking-wide"
                >
                  <span>Inventory &amp; Warehouse</span>
                  {openSections.inventory ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {openSections.inventory && (
                  <div className="p-3 grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Stock Quantity *</label>
                      <input
                        type="number"
                        inputMode="numeric"
                        required
                        min={0}
                        value={form.stockQuantity}
                        onChange={(e) => setForm({ ...form, stockQuantity: Number(e.target.value) })}
                        className="w-full h-10 px-3 border border-slate-300 rounded-xl text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Reorder Alert Level</label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        value={form.reorderLevel}
                        onChange={(e) => setForm({ ...form, reorderLevel: Number(e.target.value) })}
                        className="w-full h-10 px-3 border border-slate-300 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Warehouse</label>
                      <input
                        type="text"
                        value={form.warehouse}
                        onChange={(e) => setForm({ ...form, warehouse: e.target.value })}
                        className="w-full h-10 px-3 border border-slate-300 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Branch</label>
                      <select
                        value={form.branch}
                        onChange={(e) => setForm({ ...form, branch: e.target.value })}
                        className="w-full h-10 px-2.5 border border-slate-300 rounded-xl text-xs bg-white"
                      >
                        {BRANCH_OPTIONS.map((b) => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Section 4: Specifications (Collapsed by default on mobile) */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleSection('specs')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 flex items-center justify-between text-xs font-black text-slate-800 uppercase tracking-wide"
                >
                  <span>Specifications &amp; Warranty</span>
                  {openSections.specs ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {openSections.specs && (
                  <div className="p-3 grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Condition</label>
                      <select
                        value={form.condition}
                        onChange={(e) => setForm({ ...form, condition: e.target.value })}
                        className="w-full h-10 px-2.5 border border-slate-300 rounded-xl text-xs bg-white"
                      >
                        <option value="NEW">Brand New</option>
                        <option value="REFURBISHED">Refurbished</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Warranty (Months)</label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        value={form.warrantyMonths}
                        onChange={(e) => setForm({ ...form, warrantyMonths: Number(e.target.value) })}
                        className="w-full h-10 px-3 border border-slate-300 rounded-xl text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Section 5: Media & SEO (Collapsed by default on mobile) */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleSection('media')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 flex items-center justify-between text-xs font-black text-slate-800 uppercase tracking-wide"
                >
                  <span>Media, Description &amp; SEO</span>
                  {openSections.media ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {openSections.media && (
                  <div className="p-3 space-y-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Product Image URL</label>
                      <input
                        type="text"
                        value={form.images}
                        onChange={(e) => setForm({ ...form, images: e.target.value })}
                        placeholder="/logo.png or https://..."
                        className="w-full h-10 px-3 border border-slate-300 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Short Description</label>
                      <textarea
                        rows={2}
                        value={form.shortDescription}
                        onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
                        placeholder="Key highlights and specs..."
                        className="w-full p-2.5 border border-slate-300 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">SEO Title</label>
                      <input
                        type="text"
                        value={form.seoTitle}
                        onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
                        placeholder="Optional SEO title"
                        className="w-full h-10 px-3 border border-slate-300 rounded-xl text-xs"
                      />
                    </div>
                    <div className="flex items-center gap-5 pt-1">
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.isFeatured}
                          onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                          className="rounded text-[#008CFF]"
                        />
                        Featured
                      </label>
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.isActive}
                          onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                          className="rounded text-[#008CFF]"
                        />
                        Active Online
                      </label>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Sticky Save Product Footer */}
            <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center gap-2 pb-safe">
              <button
                type="button"
                onClick={() => { setShowAddModal(false); setEditingProduct(null); }}
                className="h-10 px-4 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 bg-white hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 h-10 bg-[#008CFF] text-white rounded-xl text-xs font-black hover:bg-blue-600 shadow-sm disabled:opacity-50 app-tap"
              >
                {saving ? 'Saving...' : editingProduct ? 'Save Product Changes' : 'Save Product'}
              </button>
            </div>
          </form>
        </div>
      )}

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => setSearch(code)}
        title="Scan Product Barcode"
      />
    </div>
  );
}
