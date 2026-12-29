'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ShoppingBag, Search, RefreshCw, Printer, ChevronDown, ChevronUp,
  Phone, CreditCard, CheckCircle2, ScanBarcode
} from 'lucide-react';
import { fastFetch, invalidateFastCache } from '@/lib/fastFetch';
import { useAuth } from '@/lib/context/AuthContext';
import { hasPermission } from '@/lib/permissions';
import OfficialInvoiceModal, { OfficialInvoiceData } from '@/components/admin/OfficialInvoiceModal';

const STATUS_OPTIONS = [
  'PLACED',
  'PAYMENT_CONFIRMED',
  'PROCESSING',
  'PACKED',
  'SHIPPED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
];

const STATUS_COLORS: Record<string, string> = {
  PLACED: 'bg-amber-100 text-amber-800 border-amber-200',
  PAYMENT_CONFIRMED: 'bg-brand-100 text-brand-800 border-brand-200',
  PROCESSING: 'bg-blue-100 text-blue-800 border-blue-200',
  PACKED: 'bg-purple-100 text-purple-800 border-purple-200',
  SHIPPED: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  OUT_FOR_DELIVERY: 'bg-sky-100 text-sky-800 border-sky-200',
  DELIVERED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  CANCELLED: 'bg-red-100 text-red-800 border-red-200',
  REFUNDED: 'bg-slate-100 text-slate-800 border-slate-200',
};

export default function AdminOrdersPage() {
  const { user } = useAuth();
  const canEditOrders = hasPermission(user, 'orders:write');
  const canPos = hasPermission(user, 'pos:access');

  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [invoiceData, setInvoiceData] = useState<OfficialInvoiceData | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const st = params.get('status');
      if (st) {
        setStatusFilter(st === 'PENDING' ? 'PLACED' : st);
      }
    }
    loadOrders();
  }, []);

  const loadOrders = async (forceRefresh = false) => {
    if (orders.length === 0) setLoading(true);
    try {
      const data = await fastFetch('/api/v1/orders', { forceRefresh });
      if (data) {
        setOrders(data.orders || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (orderId: string, newStatus: string) => {
    if (!canEditOrders) return;
    setActionLoading(orderId);
    try {
      const res = await fetch(`/api/v1/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        invalidateFastCache('/api/v1/orders');
        setToast(`Order status updated to ${newStatus}`);
        setTimeout(() => setToast(null), 2000);
        await loadOrders(true);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setActionLoading(null);
    }
  };

  const handleMarkPaid = async (orderId: string) => {
    if (!canEditOrders) return;
    setActionLoading(orderId);
    try {
      const res = await fetch(`/api/v1/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentStatus: 'PAID' }),
      });
      if (res.ok) {
        invalidateFastCache('/api/v1/orders');
        setToast('Payment marked as PAID');
        setTimeout(() => setToast(null), 2000);
        await loadOrders(true);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setActionLoading(null);
    }
  };

  const openInvoiceForOrder = (o: any) => {
    setInvoiceData({
      invoiceNumber: o.orderNumber,
      createdAt: o.createdAt,
      status: o.status,
      customer: {
        name: o.customer?.user?.name || o.deliveryAddress?.recipientName || 'Customer',
        phone: o.deliveryAddress?.phone || o.customer?.user?.phone || 'N/A',
        email: o.customer?.user?.email || '',
        address: o.deliveryAddress
          ? `${o.deliveryAddress.addressLine}, ${o.deliveryAddress.area}, ${o.deliveryAddress.district}`
          : undefined,
      },
      items: (o.items || []).map((it: any) => ({
        name: it.product?.name || 'Product',
        sku: it.product?.sku,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        totalPrice: it.totalPrice,
      })),
      subtotal: o.subtotal,
      discount: o.discount,
      additionalCharge: o.deliveryCharge,
      grandTotal: o.totalAmount,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      transactionRef: o.paymentTrxId,
    });
  };

  const filteredOrders = orders.filter((o) => {
    const matchesSearch =
      o.orderNumber?.toLowerCase().includes(search.toLowerCase()) ||
      o.customer?.user?.name?.toLowerCase().includes(search.toLowerCase()) ||
      o.customer?.user?.phone?.includes(search) ||
      o.deliveryAddress?.phone?.includes(search);

    const matchesStatus = statusFilter === 'ALL' || o.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalRevenue = orders.reduce((sum, o) => sum + (o.status !== 'CANCELLED' ? o.totalAmount : 0), 0);
  const pendingCount = orders.filter((o) => ['PLACED', 'PAYMENT_CONFIRMED', 'PROCESSING'].includes(o.status)).length;
  const deliveredCount = orders.filter((o) => o.status === 'DELIVERED').length;

  return (
    <div className="p-3 sm:p-5 lg:p-6 space-y-4 max-w-[1600px] mx-auto">
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-emerald-700 text-white px-4 py-2 rounded-full text-xs font-bold shadow-lg flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{toast}</span>
        </div>
      )}

      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div>
          <h1 className="text-lg sm:text-xl font-black text-slate-950 flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-brand-500" />
            Orders &amp; Invoicing
          </h1>
          <p className="text-xs text-slate-500 hidden sm:block">
            Track orders, update statuses, collect payments, and generate official invoices.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canPos && (
            <Link
              href="/admin/pos"
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs app-tap"
            >
              <ScanBarcode className="w-4 h-4" />
              New POS Bill
            </Link>
          )}
          <button
            onClick={() => loadOrders(true)}
            className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition"
            title="Refresh Orders"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Compact 2-Column Mobile / 4-Column Desktop Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500">Total Orders</span>
          <div className="text-lg font-black text-slate-950 mt-0.5">{orders.length}</div>
        </div>
        <div className="bg-white p-3 rounded-xl border border-amber-200/80 shadow-2xs">
          <span className="text-[11px] font-bold text-amber-600">Pending</span>
          <div className="text-lg font-black text-amber-700 mt-0.5">{pendingCount}</div>
        </div>
        <div className="bg-white p-3 rounded-xl border border-emerald-200/80 shadow-2xs">
          <span className="text-[11px] font-bold text-emerald-600">Delivered</span>
          <div className="text-lg font-black text-emerald-700 mt-0.5">{deliveredCount}</div>
        </div>
        <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500">Total Volume</span>
          <div className="text-lg font-black text-slate-950 mt-0.5 truncate">৳{totalRevenue.toLocaleString()}</div>
        </div>
      </div>

      {/* Search & Horizontal Status Tabs */}
      <div className="bg-white p-2.5 sm:p-3 rounded-xl border border-slate-200/80 shadow-2xs space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Order #, Customer, Phone..."
            className="w-full h-10 pl-9 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-hidden focus:border-brand-500"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 text-[11px]">
          {['ALL', 'PLACED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1.5 rounded-lg font-bold whitespace-nowrap transition app-tap ${
                statusFilter === st
                  ? 'bg-slate-950 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* MOBILE ORDER CARDS (<768px) */}
      <div className="md:hidden space-y-2.5">
        {loading ? (
          <div className="bg-white rounded-xl p-8 text-center text-xs text-slate-400">Loading orders...</div>
        ) : filteredOrders.length === 0 ? (
          <div className="bg-white rounded-xl p-8 text-center text-xs text-slate-400">No orders matching filters.</div>
        ) : (
          filteredOrders.map((o) => {
            const isExpanded = expandedOrderId === o.id;
            const customerName = o.customer?.user?.name || o.deliveryAddress?.recipientName || 'Customer';
            const customerPhone = o.deliveryAddress?.phone || o.customer?.user?.phone || '';

            return (
              <div key={o.id} className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
                <button
                  type="button"
                  onClick={() => setExpandedOrderId(isExpanded ? null : o.id)}
                  className="w-full p-3 text-left space-y-1.5 app-tap"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-black text-brand-700">{o.orderNumber}</span>
                    <span className="text-sm font-black text-slate-950">৳{o.totalAmount?.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-800 truncate">{customerName}</span>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {new Date(o.createdAt).toLocaleDateString('en-GB')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
                          STATUS_COLORS[o.status] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {o.status?.replace(/_/g, ' ')}
                      </span>
                      <span
                        className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                          o.paymentStatus === 'PAID'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {o.paymentStatus} · {o.paymentMethod?.replace(/_/g, ' ')}
                      </span>
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </div>
                </button>

                {/* Expandable Details & Actions */}
                {isExpanded && (
                  <div className="px-3 pb-3 pt-2 border-t border-slate-100 bg-slate-50/70 space-y-2.5 text-xs">
                    {/* Items List */}
                    <div className="bg-white rounded-lg border border-slate-200/80 divide-y divide-slate-100">
                      {(o.items || []).map((it: any) => (
                        <div key={it.id} className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-slate-800 truncate">
                            {it.product?.name || 'Item'} × {it.quantity}
                          </span>
                          <span className="font-bold text-slate-900 shrink-0">
                            ৳{it.totalPrice?.toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Status Dropdown (Only if authorized) */}
                    {canEditOrders && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-slate-500">Order Status:</span>
                        <select
                          value={o.status}
                          disabled={actionLoading === o.id}
                          onChange={(e) => handleStatusChange(o.id, e.target.value)}
                          className="h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900"
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Action Row */}
                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      {customerPhone ? (
                        <a
                          href={`tel:${customerPhone}`}
                          className="h-9 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold text-[11px] flex items-center justify-center gap-1"
                        >
                          <Phone className="w-3.5 h-3.5 text-brand-600" /> Call
                        </a>
                      ) : (
                        <div />
                      )}

                      {canEditOrders && o.paymentStatus !== 'PAID' ? (
                        <button
                          type="button"
                          onClick={() => handleMarkPaid(o.id)}
                          disabled={actionLoading === o.id}
                          className="h-9 rounded-lg bg-emerald-600 text-white font-bold text-[11px] flex items-center justify-center gap-1"
                        >
                          <CreditCard className="w-3.5 h-3.5" /> Mark Paid
                        </button>
                      ) : (
                        <div className="h-9 rounded-lg bg-emerald-50 text-emerald-700 font-bold text-[11px] flex items-center justify-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Settled
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => openInvoiceForOrder(o)}
                        className="h-9 rounded-lg bg-brand-600 text-white font-bold text-[11px] flex items-center justify-center gap-1"
                      >
                        <Printer className="w-3.5 h-3.5" /> Invoice
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* DESKTOP ORDERS TABLE (>=768px — Preserved) */}
      <div className="hidden md:block bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-xs">Loading orders...</div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs">No orders matching your criteria.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-black tracking-wider text-[10px] border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Order #</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Items</th>
                  <th className="py-3 px-4">Total (BDT)</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filteredOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3 px-4 font-mono font-black text-slate-900">{o.orderNumber}</td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{o.customer?.user?.name || o.deliveryAddress?.recipientName || 'Customer'}</div>
                      <div className="text-[11px] text-slate-400">{o.deliveryAddress?.phone || o.customer?.user?.phone || 'No phone'}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{o.items?.length || 0} items</td>
                    <td className="py-3 px-4 font-extrabold text-slate-950">৳{o.totalAmount?.toLocaleString()}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-700">{o.paymentMethod}</div>
                      <span className={`inline-block text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded ${o.paymentStatus === 'PAID' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                        {o.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {canEditOrders ? (
                        <select
                          value={o.status}
                          disabled={actionLoading === o.id}
                          onChange={(e) => handleStatusChange(o.id, e.target.value)}
                          className={`text-[11px] font-bold rounded-xl px-2.5 py-1 border transition cursor-pointer ${STATUS_COLORS[o.status] || 'bg-slate-100 text-slate-800'}`}
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      ) : (
                        <span className={`text-[11px] font-bold rounded-xl px-2.5 py-1 border ${STATUS_COLORS[o.status] || 'bg-slate-100 text-slate-800'}`}>
                          {o.status}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-400 text-[11px]">
                      {new Date(o.createdAt).toLocaleDateString('en-GB')}
                    </td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      {canEditOrders && o.paymentStatus !== 'PAID' && (
                        <button
                          onClick={() => handleMarkPaid(o.id)}
                          disabled={actionLoading === o.id}
                          className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[11px] hover:bg-emerald-100"
                        >
                          Mark Paid
                        </button>
                      )}
                      <button
                        onClick={() => openInvoiceForOrder(o)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition inline-flex items-center"
                        title="Official Invoice (Print / PDF / Share)"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Reusable Official Invoice Modal with Print / PDF / Share */}
      <OfficialInvoiceModal
        invoice={invoiceData}
        onClose={() => setInvoiceData(null)}
      />
    </div>
  );
}
