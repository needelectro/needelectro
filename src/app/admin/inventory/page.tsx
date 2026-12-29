'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Boxes, Search, RefreshCw, Plus, Minus, ArrowRightLeft,
  History, X, ScanBarcode, CheckCircle2, Building2, PackagePlus
} from 'lucide-react';
import { useAuth } from '@/lib/context/AuthContext';
import { hasPermission } from '@/lib/permissions';
import BarcodeScannerModal from '@/components/admin/BarcodeScannerModal';

const BRANCHES = [
  'Moulvibazar Headquarters',
  'Sreemangal Regional Branch',
  'Sylhet Central Hub',
  'Dhaka Enterprise Center',
];

const WAREHOUSES = ['Main Warehouse', 'Showroom Display', 'Service Parts Vault'];

export default function AdminInventoryPage() {
  const { user } = useAuth();
  const canAdjust = hasPermission(user, 'inventory:adjust');
  const canCreatePurchase = hasPermission(user, 'purchases:create');

  const [products, setProducts] = useState<any[]>([]);
  const [movements, setMovements] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'low' | 'out'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'stock' | 'history'>('stock');
  const [selectedBranch, setSelectedBranch] = useState(BRANCHES[0]);
  const [selectedWarehouse, setSelectedWarehouse] = useState(WAREHOUSES[0]);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Adjustment / Transfer Modal
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null);
  const [adjustQty, setAdjustQty] = useState<number>(1);
  const [adjustType, setAdjustType] = useState<'ADD' | 'REMOVE' | 'TRANSFER'>('ADD');
  const [adjustReason, setAdjustReason] = useState('PURCHASE');
  const [targetBranch, setTargetBranch] = useState(BRANCHES[1]);
  const [adjustNotes, setAdjustNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlFilter = params.get('filter');
      if (urlFilter === 'low' || urlFilter === 'out') setFilter(urlFilter);
    }
  }, []);

  useEffect(() => {
    loadInventory();
  }, [filter, selectedCategory]);

  const loadInventory = async () => {
    setLoading(true);
    try {
      const catParam = selectedCategory !== 'all' ? `&category=${encodeURIComponent(selectedCategory)}` : '';
      const res = await fetch(`/api/v1/admin/inventory?filter=${filter}${catParam}`);
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products || []);
        setMovements(data.movements || []);
        setCategories(data.categories || []);
        setStats(data.stats || null);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const openAdjustFor = (product: any, mode: 'ADD' | 'REMOVE' | 'TRANSFER' = 'ADD') => {
    setSelectedProduct(product);
    setAdjustType(mode);
    setAdjustQty(1);
    setAdjustReason(mode === 'ADD' ? 'PURCHASE' : mode === 'TRANSFER' ? 'TRANSFER' : 'ADJUSTMENT');
    setAdjustNotes('');
    setShowAdjustModal(true);
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct || saving) return;
    setSaving(true);

    try {
      const changeQty = adjustType === 'ADD' ? Math.abs(adjustQty) : -Math.abs(adjustQty);
      const res = await fetch('/api/v1/admin/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: selectedProduct.id,
          changeQty,
          reason: adjustType === 'TRANSFER' ? 'TRANSFER' : adjustReason,
          notes: adjustNotes,
          branch: selectedBranch,
          warehouse: selectedWarehouse,
          targetBranch: adjustType === 'TRANSFER' ? targetBranch : undefined,
        }),
      });

      if (res.ok) {
        setShowAdjustModal(false);
        setToast(`Stock updated for ${selectedProduct.name}`);
        setTimeout(() => setToast(null), 2500);
        await loadInventory();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const filteredProducts = products.filter((p) =>
    p.name?.toLowerCase().includes(search.toLowerCase()) ||
    p.sku?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-3 sm:p-5 lg:p-6 space-y-4 max-w-[1600px] mx-auto">
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-emerald-700 text-white px-4 py-2 rounded-full text-xs font-bold shadow-lg flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{toast}</span>
        </div>
      )}

      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
        <div>
          <h1 className="text-lg sm:text-xl font-black text-slate-950 flex items-center gap-2">
            <Boxes className="w-5 h-5 text-brand-500" />
            Inventory &amp; Stock
          </h1>
          <p className="text-xs text-slate-500 hidden sm:block">
            Add stock, adjust quantities, transfer across branches, and inspect stock audit history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canCreatePurchase && (
            <Link
              href="/admin/purchases?tab=new"
              className="h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition"
            >
              <PackagePlus className="w-3.5 h-3.5" />
              <span>Purchase Inflow</span>
            </Link>
          )}
          <select
            aria-label="Select Branch"
            value={selectedBranch}
            onChange={(e) => setSelectedBranch(e.target.value)}
            className="h-9 px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-700"
          >
            {BRANCHES.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
          <select
            aria-label="Select Warehouse"
            value={selectedWarehouse}
            onChange={(e) => setSelectedWarehouse(e.target.value)}
            className="h-9 px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-700"
          >
            {WAREHOUSES.map((w) => (
              <option key={w} value={w}>{w}</option>
            ))}
          </select>
          <button
            onClick={loadInventory}
            className="h-9 w-9 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 flex items-center justify-center"
            title="Refresh Inventory"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Compact 2-Col Mobile / 4-Col Desktop Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500">Total SKUs</span>
          <div className="text-lg font-black text-slate-950 mt-0.5">{stats?.totalSkus || 0}</div>
        </div>
        <button
          type="button"
          onClick={() => setFilter(filter === 'low' ? 'all' : 'low')}
          className="text-left bg-white p-3 rounded-xl border border-amber-200/90 shadow-2xs"
        >
          <span className="text-[11px] font-bold text-amber-600">Low Stock (&le;5)</span>
          <div className="text-lg font-black text-amber-700 mt-0.5">{stats?.lowStockCount || 0}</div>
        </button>
        <button
          type="button"
          onClick={() => setFilter(filter === 'out' ? 'all' : 'out')}
          className="text-left bg-white p-3 rounded-xl border border-red-200/90 shadow-2xs"
        >
          <span className="text-[11px] font-bold text-red-600">Out of Stock</span>
          <div className="text-lg font-black text-red-700 mt-0.5">{stats?.outOfStockCount || 0}</div>
        </button>
        <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500">Stock Valuation</span>
          <div className="text-lg font-black text-slate-950 mt-0.5 truncate">
            ৳{stats?.totalValuation?.toLocaleString() || 0}
          </div>
        </div>
      </div>

      {/* Mobile Tab Switcher (Stock Levels vs History) */}
      <div className="flex bg-white p-1 rounded-xl border border-slate-200 shadow-2xs gap-1">
        <button
          type="button"
          onClick={() => setActiveTab('stock')}
          className={`flex-1 py-2 rounded-lg text-xs font-bold transition ${
            activeTab === 'stock' ? 'bg-slate-900 text-white' : 'text-slate-600'
          }`}
        >
          Stock Levels ({filteredProducts.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`flex-1 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
            activeTab === 'history' ? 'bg-slate-900 text-white' : 'text-slate-600'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          Stock History ({movements.length})
        </button>
      </div>

      {activeTab === 'stock' && (
        <>
          {/* Filter, Barcode Scan & Search Bar */}
          <div className="bg-white p-2.5 sm:p-3 rounded-xl border border-slate-200/80 shadow-2xs space-y-2">
            <div className="flex gap-1.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search product or SKU..."
                  className="w-full h-10 pl-9 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-hidden focus:border-brand-500"
                />
              </div>
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className="h-10 px-3 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 app-tap"
              >
                <ScanBarcode className="w-4 h-4 text-emerald-400" />
                <span className="hidden sm:inline">Scan</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <select
                aria-label="Filter inventory by category"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="h-8 px-2.5 rounded-lg text-xs font-bold bg-slate-50 border border-slate-200 text-slate-700"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>{c.name}</option>
                ))}
              </select>
              {(['all', 'low', 'out'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setFilter(mode)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition uppercase ${
                    filter === mode
                      ? 'bg-slate-950 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {mode === 'all' ? 'All' : mode === 'low' ? 'Low' : 'Out'}
                </button>
              ))}
            </div>
          </div>

          {/* MOBILE INVENTORY CARDS (<768px) */}
          <div className="md:hidden bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden divide-y divide-slate-100">
            {loading ? (
              <div className="p-8 text-center text-xs text-slate-400">Loading stock...</div>
            ) : filteredProducts.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">No inventory records match.</div>
            ) : (
              filteredProducts.map((p) => {
                const isOut = p.stock <= 0;
                const isLow = p.stock > 0 && p.stock <= 5;
                return (
                  <div key={p.id} className="p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13px] font-bold text-slate-950 leading-tight truncate">{p.name}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          <span className="font-mono">{p.sku}</span> · ৳{p.price?.toLocaleString()}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 px-2.5 py-1 rounded-lg text-xs font-black ${
                          isOut
                            ? 'bg-red-100 text-red-700'
                            : isLow
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {p.stock} qty
                      </span>
                    </div>
                    {canAdjust && (
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() => openAdjustFor(p, 'ADD')}
                          className="h-8 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold flex items-center justify-center gap-1 app-tap"
                        >
                          <Plus className="w-3 h-3" /> Add
                        </button>
                        <button
                          type="button"
                          onClick={() => openAdjustFor(p, 'REMOVE')}
                          className="h-8 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold flex items-center justify-center gap-1 app-tap"
                        >
                          <Minus className="w-3 h-3" /> Adjust
                        </button>
                        <button
                          type="button"
                          onClick={() => openAdjustFor(p, 'TRANSFER')}
                          className="h-8 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold flex items-center justify-center gap-1 app-tap"
                        >
                          <ArrowRightLeft className="w-3 h-3" /> Transfer
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* DESKTOP STOCK TABLE (>=768px — Preserved) */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-slate-400 text-xs">Loading stock levels...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase font-black tracking-wider text-[10px] border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">SKU</th>
                      <th className="py-3 px-4">Product Name</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Price</th>
                      <th className="py-3 px-4 text-center">Current Stock</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Stock Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {filteredProducts.map((p) => {
                      const isOut = p.stock <= 0;
                      const isLow = p.stock > 0 && p.stock <= 5;
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70 transition">
                          <td className="py-3 px-4 font-mono font-bold text-slate-700">{p.sku}</td>
                          <td className="py-3 px-4 font-bold text-slate-950 max-w-xs truncate">{p.name}</td>
                          <td className="py-3 px-4 text-slate-500">{p.category?.name || 'General'}</td>
                          <td className="py-3 px-4 font-extrabold text-slate-950">৳{p.price?.toLocaleString()}</td>
                          <td className="py-3 px-4 text-center">
                            <span className={`inline-block font-black text-sm px-2.5 py-0.5 rounded-full ${isOut ? 'bg-red-100 text-red-700' : isLow ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-800'}`}>
                              {p.stock}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            {isOut ? (
                              <span className="text-[10px] font-black uppercase text-red-600 bg-red-50 px-2 py-0.5 rounded-full">Out of Stock</span>
                            ) : isLow ? (
                              <span className="text-[10px] font-black uppercase text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">Low Stock</span>
                            ) : (
                              <span className="text-[10px] font-black uppercase text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">Healthy</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right space-x-1.5">
                            {canAdjust && (
                              <>
                                <button
                                  onClick={() => openAdjustFor(p, 'ADD')}
                                  className="px-2.5 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-700 font-bold text-xs transition"
                                >
                                  Adjust
                                </button>
                                <button
                                  onClick={() => openAdjustFor(p, 'TRANSFER')}
                                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition"
                                >
                                  Transfer
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* STOCK MOVEMENT AUDIT LOG */}
      {activeTab === 'history' && (
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-2xs overflow-hidden">
          <div className="md:hidden divide-y divide-slate-100">
            {movements.map((m) => (
              <div key={m.id} className="p-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 truncate">{m.product?.name}</span>
                  <span className={`font-black text-xs shrink-0 ${m.changeQty > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {m.changeQty > 0 ? `+${m.changeQty}` : m.changeQty}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>{m.previousStock} &rarr; <strong>{m.newStock}</strong> · {m.reason}</span>
                  <span>{new Date(m.createdAt).toLocaleDateString('en-GB')}</span>
                </div>
                {m.notes && <p className="text-[10px] text-slate-400 truncate">{m.notes}</p>}
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-black tracking-wider text-[10px] border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Date &amp; Time</th>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4 text-center">Change</th>
                  <th className="py-3 px-4 text-center">Previous &rarr; New</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-600">
                {movements.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-2.5 px-4 text-slate-400 font-mono text-[11px]">
                      {new Date(m.createdAt).toLocaleString('en-GB')}
                    </td>
                    <td className="py-2.5 px-4 font-bold text-slate-900">
                      {m.product?.name} <span className="font-mono text-slate-400 font-normal">({m.product?.sku})</span>
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <span className={`font-black text-xs ${m.changeQty > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                        {m.changeQty > 0 ? `+${m.changeQty}` : m.changeQty}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-center text-slate-500">
                      {m.previousStock} &rarr; <strong>{m.newStock}</strong>
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {m.reason}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-800 font-semibold">{m.actorName || 'System'}</td>
                    <td className="py-2.5 px-4 text-slate-400 truncate max-w-xs">{m.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MOBILE-FRIENDLY STOCK ENTRY / ADJUSTMENT / TRANSFER MODAL */}
      {showAdjustModal && selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
          <form
            onSubmit={handleAdjustSubmit}
            className="bg-white rounded-t-2xl sm:rounded-2xl max-w-md w-full overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
          >
            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div className="min-w-0">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Stock Operation</span>
                <h3 className="font-black text-sm text-slate-950 truncate">{selectedProduct.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAdjustModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs overflow-y-auto flex-1">
              <div className="p-2.5 bg-slate-50 rounded-xl flex justify-between items-center border border-slate-200">
                <span className="text-slate-600 font-medium">Available Stock ({selectedBranch})</span>
                <strong className="text-sm font-black text-slate-950">{selectedProduct.stock} units</strong>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'ADD', label: 'Add Stock', icon: Plus, active: 'bg-emerald-600 text-white border-emerald-600' },
                  { id: 'REMOVE', label: 'Adjust (-)', icon: Minus, active: 'bg-red-600 text-white border-red-600' },
                  { id: 'TRANSFER', label: 'Transfer', icon: ArrowRightLeft, active: 'bg-brand-600 text-white border-brand-600' },
                ].map(({ id, label, icon: Icon, active }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setAdjustType(id as any)}
                    className={`h-9 rounded-xl font-bold flex items-center justify-center gap-1 border transition app-tap ${
                      adjustType === id ? active : 'border-slate-200 text-slate-700 bg-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Quantity *</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  required
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(parseInt(e.target.value, 10) || 1)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-base font-black text-slate-950"
                />
              </div>

              {adjustType === 'TRANSFER' ? (
                <div>
                  <label className="font-bold text-slate-700 block mb-1 flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5" /> Destination Branch
                  </label>
                  <select
                    value={targetBranch}
                    onChange={(e) => setTargetBranch(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs bg-white"
                  >
                    {BRANCHES.filter((b) => b !== selectedBranch).map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Reason</label>
                  <select
                    value={adjustReason}
                    onChange={(e) => setAdjustReason(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs bg-white"
                  >
                    <option value="PURCHASE">Supplier Purchase / Goods Received</option>
                    <option value="RETURN">Customer Return Restock</option>
                    <option value="DAMAGE">Damaged / Defective Write-off</option>
                    <option value="ADJUSTMENT">Physical Audit Adjustment</option>
                  </select>
                </div>
              )}

              <div>
                <label className="font-bold text-slate-700 block mb-1">Notes</label>
                <input
                  type="text"
                  value={adjustNotes}
                  onChange={(e) => setAdjustNotes(e.target.value)}
                  placeholder="PO #, transfer ref, or audit comment..."
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs"
                />
              </div>
            </div>

            <div className="p-3 border-t border-slate-200 bg-slate-50 flex gap-2 pb-safe">
              <button
                type="button"
                onClick={() => setShowAdjustModal(false)}
                className="h-10 px-4 rounded-xl border border-slate-300 bg-white text-slate-700 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 h-10 rounded-xl bg-slate-950 text-white font-black text-xs hover:bg-slate-800 disabled:opacity-50 app-tap"
              >
                {saving ? 'Recording...' : 'Confirm Stock Update'}
              </button>
            </div>
          </form>
        </div>
      )}

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => setSearch(code)}
        title="Scan Inventory SKU / Barcode"
      />
    </div>
  );
}
