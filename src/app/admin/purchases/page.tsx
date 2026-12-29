'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  PackagePlus,
  Search,
  RefreshCw,
  Plus,
  Minus,
  Trash2,
  ScanBarcode,
  CheckCircle2,
  XCircle,
  Building2,
  Warehouse as WarehouseIcon,
  CreditCard,
  Eye,
  Edit3,
  RotateCcw,
  FileText,
  Loader2,
  BookOpen,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '@/lib/context/AuthContext';
import { hasPermission } from '@/lib/permissions';
import BarcodeScannerModal from '@/components/admin/BarcodeScannerModal';
import {
  PAYMENT_METHOD_OPTIONS,
  NewSupplierModal,
  QuickProductModal,
  RecordPaymentModal,
  CancelPurchaseModal,
  PurchaseDetailModal,
  createClientKey,
  safeJson,
} from '@/components/admin/purchases/PurchaseModals';

interface DraftItemRow {
  productId: string;
  name: string;
  sku: string;
  barcode?: string | null;
  categoryName?: string | null;
  currentStock: number;
  quantity: number;
  unitCost: number;
  discount: number;
}

const STATUS_BADGES: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-200',
  PENDING: 'bg-amber-100 text-amber-800 border-amber-200',
  CONFIRMED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  CANCELLED: 'bg-red-100 text-red-800 border-red-200',
};

const PAY_BADGES: Record<string, string> = {
  UNPAID: 'bg-red-50 text-red-700 border-red-200',
  PARTIALLY_PAID: 'bg-amber-50 text-amber-800 border-amber-200',
  PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REFUNDED: 'bg-purple-50 text-purple-700 border-purple-200',
};

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export default function AdminPurchasesPage() {
  const { user, isLoading: authLoading } = useAuth();
  const canRead = hasPermission(user, 'purchases:read');
  const canCreate = hasPermission(user, 'purchases:create');
  const canConfirm = hasPermission(user, 'purchases:confirm');
  const canPay = hasPermission(user, 'purchases:pay');
  const canCancel = hasPermission(user, 'purchases:cancel');
  const canSeeSupplierFinance = hasPermission(user, 'suppliers:finance');
  const canCreateProduct = hasPermission(user, 'products:write');

  const [activeTab, setActiveTab] = useState<'inflow' | 'history' | 'suppliers'>('inflow');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Core loaded datasets
  const [purchases, setPurchases] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);

  // Purchase Inflow Form State
  const [editingPurchaseId, setEditingPurchaseId] = useState<string | null>(null);
  const [supplierSearch, setSupplierSearch] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [items, setItems] = useState<DraftItemRow[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [taxAmount, setTaxAmount] = useState('0');
  const [additionalCharges, setAdditionalCharges] = useState('0');
  const [paidAmount, setPaidAmount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [mixedSplits, setMixedSplits] = useState<Array<{ method: string; amount: string; reference: string }>>([
    { method: 'CASH', amount: '', reference: '' },
    { method: 'BKASH', amount: '', reference: '' },
  ]);
  const [paymentReference, setPaymentReference] = useState('');
  const [notes, setNotes] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => createClientKey('pur'));
  const [submitting, setSubmitting] = useState(false);

  // History filters
  const [historySearch, setHistorySearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');

  // Supplier Ledger state
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);
  const [supplierLedger, setSupplierLedger] = useState<any | null>(null);
  const [loadingLedger, setLoadingLedger] = useState(false);

  // Modals
  const [scannerOpen, setScannerOpen] = useState(false);
  const [newSupplierOpen, setNewSupplierOpen] = useState(false);
  const [quickProductOpen, setQuickProductOpen] = useState(false);
  const [detailPurchaseId, setDetailPurchaseId] = useState<string | null>(null);
  const [payingPurchase, setPayingPurchase] = useState<any | null>(null);
  const [cancellingPurchase, setCancellingPurchase] = useState<any | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (tab === 'new' || tab === 'inflow') setActiveTab('inflow');
      else if (tab === 'history') setActiveTab('history');
      else if (tab === 'suppliers') setActiveTab('suppliers');
    }
  }, []);

  const loadAll = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [purRes, supRes, invRes] = await Promise.all([
        fetch('/api/v1/admin/purchases?limit=60', { credentials: 'include', cache: 'no-store' }),
        fetch('/api/v1/admin/suppliers', { credentials: 'include', cache: 'no-store' }),
        fetch('/api/v1/admin/inventory?filter=all', { credentials: 'include', cache: 'no-store' }),
      ]);

      const [purData, supData, invData] = await Promise.all([
        safeJson(purRes),
        safeJson(supRes),
        safeJson(invRes),
      ]);

      if (purRes.ok && purData?.success) {
        setPurchases(purData.purchases || []);
        setStats(purData.stats || null);
        const whs = purData.warehouses || [];
        setWarehouses(whs);
        setBranches(purData.branches || []);
        if (whs.length > 0) {
          setWarehouseId((prev) => prev || whs.find((w: any) => w.isDefault)?.id || whs[0].id);
        }
      }

      if (supRes.ok && supData?.success) {
        setSuppliers(supData.suppliers || []);
      }

      if (invRes.ok && invData?.success) {
        setProducts(invData.products || []);
        setCategories(invData.categories || []);
      }
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to load purchase data.');
    } finally {
      setLoading(false);
    }
  }, [canRead, showToast]);

  useEffect(() => {
    if (!authLoading && canRead) {
      loadAll();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, canRead, loadAll]);

  // Sync branchId when warehouse changes
  useEffect(() => {
    const wh = warehouses.find((w) => w.id === warehouseId);
    if (wh?.branchId) {
      setBranchId(wh.branchId);
    }
  }, [warehouseId, warehouses]);

  const loadSupplierLedger = useCallback(
    async (id: string) => {
      if (!canSeeSupplierFinance) return;
      setSelectedSupplierId(id);
      setLoadingLedger(true);
      try {
        const res = await fetch(`/api/v1/admin/suppliers/${id}/ledger`, {
          credentials: 'include',
          cache: 'no-store',
        });
        const data = await safeJson(res);
        if (!res.ok || !data?.success) {
          showToast('error', data?.error || 'Failed to load supplier ledger.');
          return;
        }
        setSupplierLedger(data);
      } catch (err: any) {
        showToast('error', err?.message || 'Network error loading ledger.');
      } finally {
        setLoadingLedger(false);
      }
    },
    [canSeeSupplierFinance, showToast]
  );

  // Calculations
  const subtotal = useMemo(
    () =>
      round2(
        items.reduce(
          (sum, it) => sum + Math.max(0, round2(it.quantity * it.unitCost - it.discount)),
          0
        )
      ),
    [items]
  );

  const numericDiscount = Math.max(0, Number(discountAmount || 0));
  const numericTax = Math.max(0, Number(taxAmount || 0));
  const numericCharges = Math.max(0, Number(additionalCharges || 0));
  const grandTotal = useMemo(
    () => Math.max(0, round2(subtotal - numericDiscount + numericTax + numericCharges)),
    [subtotal, numericDiscount, numericTax, numericCharges]
  );
  const numericPaid = Math.min(grandTotal, Math.max(0, Number(paidAmount || 0)));
  const dueAmount = useMemo(() => Math.max(0, round2(grandTotal - numericPaid)), [grandTotal, numericPaid]);

  // Filtered dropdown lists
  const filteredSuppliers = useMemo(() => {
    const q = supplierSearch.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter(
      (s) =>
        s.name?.toLowerCase().includes(q) ||
        s.companyName?.toLowerCase().includes(q) ||
        s.phone?.toLowerCase().includes(q) ||
        s.code?.toLowerCase().includes(q)
    );
  }, [suppliers, supplierSearch]);

  const filteredProductMatches = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products.slice(0, 8);
    return products
      .filter(
        (p) =>
          p.name?.toLowerCase().includes(q) ||
          p.sku?.toLowerCase().includes(q) ||
          (p.barcode && String(p.barcode).toLowerCase().includes(q))
      )
      .slice(0, 10);
  }, [products, productSearch]);

  const filteredPurchases = useMemo(() => {
    return purchases.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (paymentFilter !== 'all' && p.paymentStatus !== paymentFilter) return false;
      if (historySearch.trim()) {
        const q = historySearch.trim().toLowerCase();
        const match =
          p.purchaseNumber?.toLowerCase().includes(q) ||
          p.supplierInvoiceNo?.toLowerCase().includes(q) ||
          p.supplier?.name?.toLowerCase().includes(q) ||
          p.supplier?.phone?.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [purchases, statusFilter, paymentFilter, historySearch]);

  // Add product (merges duplicates safely!)
  const addProductToPurchase = useCallback(
    (prod: any) => {
      setItems((prev) => {
        const existingIdx = prev.findIndex((i) => i.productId === prod.id);
        if (existingIdx >= 0) {
          const updated = [...prev];
          updated[existingIdx] = {
            ...updated[existingIdx],
            quantity: updated[existingIdx].quantity + 1,
          };
          showToast('success', `Merged quantity for ${prod.name} (${updated[existingIdx].quantity} units)`);
          return updated;
        }
        return [
          ...prev,
          {
            productId: prod.id,
            name: prod.name,
            sku: prod.sku,
            barcode: prod.barcode || null,
            categoryName: prod.category?.name || null,
            currentStock: Number(prod.stock || 0),
            quantity: 1,
            unitCost: Number(prod.costPrice ?? prod.price ?? 0),
            discount: 0,
          },
        ];
      });
      setProductSearch('');
    },
    [showToast]
  );

  const handleBarcodeDetected = useCallback(
    (code: string) => {
      const clean = code.trim().toLowerCase();
      const matched = products.find(
        (p) =>
          p.sku?.toLowerCase() === clean ||
          (p.barcode && String(p.barcode).toLowerCase() === clean)
      );
      if (matched) {
        addProductToPurchase(matched);
      } else {
        setProductSearch(code.trim());
        showToast('error', `No product matched code "${code.trim()}". Search or create it.`);
      }
    },
    [products, addProductToPurchase, showToast]
  );

  const updateItemField = (productId: string, field: 'quantity' | 'unitCost' | 'discount', val: number) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.productId !== productId) return it;
        if (field === 'quantity') return { ...it, quantity: Math.max(1, Math.floor(val || 1)) };
        if (field === 'unitCost') return { ...it, unitCost: Math.max(0, Number(val || 0)) };
        return { ...it, discount: Math.max(0, Number(val || 0)) };
      })
    );
  };

  const removeItem = (productId: string) => {
    setItems((prev) => prev.filter((it) => it.productId !== productId));
  };

  const resetForm = () => {
    setEditingPurchaseId(null);
    setSupplierInvoiceNo('');
    setPurchaseDate(new Date().toISOString().slice(0, 10));
    setItems([]);
    setDiscountAmount('0');
    setTaxAmount('0');
    setAdditionalCharges('0');
    setPaidAmount('0');
    setPaymentMethod('CASH');
    setPaymentReference('');
    setNotes('');
    setIdempotencyKey(createClientKey('pur'));
  };

  const startEditingDraft = (purchase: any) => {
    setEditingPurchaseId(purchase.id);
    setSupplierId(purchase.supplierId);
    setWarehouseId(purchase.warehouseId);
    setBranchId(purchase.branchId || '');
    setSupplierInvoiceNo(purchase.supplierInvoiceNo || '');
    setPurchaseDate(
      purchase.purchaseDate ? new Date(purchase.purchaseDate).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10)
    );
    setItems(
      (purchase.items || []).map((it: any) => ({
        productId: it.productId,
        name: it.productName,
        sku: it.sku,
        barcode: it.barcode,
        categoryName: it.categoryName,
        currentStock: products.find((p) => p.id === it.productId)?.stock ?? 0,
        quantity: it.quantity,
        unitCost: it.unitCost,
        discount: it.discount || 0,
      }))
    );
    setDiscountAmount(String(purchase.discountAmount || 0));
    setTaxAmount(String(purchase.taxAmount || 0));
    setAdditionalCharges(String(purchase.additionalCharges || 0));
    setPaidAmount(String(purchase.paidAmount || 0));
    setPaymentMethod(purchase.paymentMethod || 'CASH');
    setPaymentReference(purchase.paymentReference || '');
    setNotes(purchase.notes || '');
    setActiveTab('inflow');
  };

  const handleSubmitPurchase = async (targetStatus: 'DRAFT' | 'PENDING' | 'CONFIRMED') => {
    if (submitting) return;
    if (!supplierId) {
      showToast('error', 'Please select or create a supplier first.');
      return;
    }
    if (!warehouseId) {
      showToast('error', 'Please select a destination warehouse.');
      return;
    }
    if (items.length === 0) {
      showToast('error', 'Add at least one purchased product.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: any = {
        supplierId,
        warehouseId,
        branchId: branchId || null,
        supplierInvoiceNo: supplierInvoiceNo.trim() || null,
        purchaseDate,
        status: targetStatus,
        items: items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          unitCost: i.unitCost,
          discount: i.discount,
        })),
        discountAmount: numericDiscount,
        taxAmount: numericTax,
        additionalCharges: numericCharges,
        paidAmount: numericPaid,
        paymentMethod: numericPaid > 0 ? paymentMethod : null,
        paymentReference: paymentReference.trim() || null,
        notes: notes.trim() || null,
        idempotencyKey,
      };

      if (numericPaid > 0 && paymentMethod === 'MIXED') {
        payload.paymentSplits = mixedSplits
          .filter((s) => Number(s.amount) > 0)
          .map((s) => ({
            method: s.method,
            amount: Number(s.amount),
            reference: s.reference.trim() || undefined,
          }));
      }

      if (editingPurchaseId) {
        // Update draft/pending first
        const patchRes = await fetch(`/api/v1/admin/purchases/${editingPurchaseId}`, {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...payload,
            status: targetStatus === 'CONFIRMED' ? 'PENDING' : targetStatus,
          }),
        });
        const patchData = await safeJson(patchRes);
        if (!patchRes.ok || !patchData?.success) {
          showToast('error', patchData?.error || `Failed to update draft (HTTP ${patchRes.status}).`);
          return;
        }

        if (targetStatus === 'CONFIRMED') {
          const confRes = await fetch(`/api/v1/admin/purchases/${editingPurchaseId}/confirm`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              paidAmount: numericPaid,
              paymentMethod: numericPaid > 0 ? paymentMethod : null,
              paymentSplits: payload.paymentSplits,
              paymentReference: paymentReference.trim() || null,
            }),
          });
          const confData = await safeJson(confRes);
          if (!confRes.ok || !confData?.success) {
            showToast('error', confData?.error || `Confirmation failed (HTTP ${confRes.status}).`);
            return;
          }
          showToast(
            'success',
            `Purchase ${confData.purchase.purchaseNumber} confirmed! Inventory & supplier ledger updated.`
          );
        } else {
          showToast('success', `Purchase ${patchData.purchase.purchaseNumber} updated as ${targetStatus}.`);
        }
      } else {
        const res = await fetch('/api/v1/admin/purchases', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await safeJson(res);
        if (!res.ok || !data?.success) {
          showToast('error', data?.error || `Failed to save purchase (HTTP ${res.status}).`);
          return;
        }
        showToast(
          'success',
          targetStatus === 'CONFIRMED'
            ? `Purchase ${data.purchase.purchaseNumber} confirmed! Stock, ledger & accounting updated.`
            : `Purchase ${data.purchase.purchaseNumber} saved as ${targetStatus} (stock unchanged).`
        );
      }

      resetForm();
      await loadAll();
      setActiveTab('history');
    } catch (err: any) {
      showToast('error', err?.message || 'Network error submitting purchase.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickConfirm = async (purchase: any) => {
    if (confirmingId) return;
    setConfirmingId(purchase.id);
    try {
      const res = await fetch(`/api/v1/admin/purchases/${purchase.id}/confirm`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await safeJson(res);
      if (!res.ok || !data?.success) {
        showToast('error', data?.error || `Confirm failed (HTTP ${res.status}).`);
        return;
      }
      showToast(
        'success',
        data.idempotentReplay
          ? `${purchase.purchaseNumber} was already confirmed.`
          : `${purchase.purchaseNumber} confirmed! Warehouse stock & supplier ledger updated.`
      );
      await loadAll();
    } catch (err: any) {
      showToast('error', err?.message || 'Network error confirming purchase.');
    } finally {
      setConfirmingId(null);
    }
  };

  if (!authLoading && !canRead) {
    return (
      <div className="p-6 max-w-xl mx-auto">
        <div className="bg-white rounded-2xl border border-red-200 p-6 text-center space-y-2 shadow-sm">
          <ShieldAlert className="w-8 h-8 text-red-600 mx-auto" />
          <h1 className="text-base font-black text-slate-900">Purchase Management Access Denied</h1>
          <p className="text-xs text-slate-500">
            Your account does not have <code className="font-mono font-bold">purchases:read</code> permission.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-3 sm:p-5 lg:p-6 space-y-4 max-w-[1600px] mx-auto pb-28 lg:pb-8">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full text-xs font-bold shadow-xl flex items-center gap-2 max-w-[92vw] ${
            toast.type === 'success' ? 'bg-emerald-700 text-white' : 'bg-red-700 text-white'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 shrink-0" />
          )}
          <span className="truncate">{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-black text-slate-950 flex items-center gap-2">
            <PackagePlus className="w-5 h-5 text-emerald-600" />
            Purchase Management &amp; Stock Inflow
          </h1>
          <p className="text-xs text-slate-500 hidden sm:block">
            Record supplier purchases, update warehouse inventory atomically, track supplier dues, and post balanced double-entry accounting.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canCreate && (
            <button
              type="button"
              onClick={() => {
                resetForm();
                setActiveTab('inflow');
              }}
              className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              New Purchase
            </button>
          )}
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="h-9 w-9 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 flex items-center justify-center"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-sm">
          <span className="text-[11px] font-bold text-slate-500">Confirmed Purchases</span>
          <div className="text-lg font-black text-slate-950 mt-0.5">
            {stats?.confirmedCount || 0}
          </div>
          <span className="text-[10px] text-slate-400">
            {stats?.draftCount || 0} Draft &bull; {stats?.pendingCount || 0} Pending
          </span>
        </div>
        <div className="bg-white p-3 rounded-xl border border-emerald-200/80 shadow-sm">
          <span className="text-[11px] font-bold text-emerald-700">Total Purchased</span>
          <div className="text-lg font-black text-emerald-900 mt-0.5 truncate">
            ৳{Number(stats?.confirmedTotalAmount || 0).toLocaleString()}
          </div>
          <span className="text-[10px] text-emerald-600">Inventory Asset Value</span>
        </div>
        <div className="bg-white p-3 rounded-xl border border-blue-200/80 shadow-sm">
          <span className="text-[11px] font-bold text-blue-700">Total Paid</span>
          <div className="text-lg font-black text-blue-900 mt-0.5 truncate">
            ৳{Number(stats?.confirmedPaidAmount || 0).toLocaleString()}
          </div>
          <span className="text-[10px] text-blue-600">Cash / Bank / MFS Outflow</span>
        </div>
        <div className="bg-white p-3 rounded-xl border border-red-200/80 shadow-sm">
          <span className="text-[11px] font-bold text-red-700">Supplier Payable Due</span>
          <div className="text-lg font-black text-red-900 mt-0.5 truncate">
            ৳{Number(stats?.confirmedDueAmount || 0).toLocaleString()}
          </div>
          <span className="text-[10px] text-red-600">Accounts Payable Balance</span>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex bg-white p-1 rounded-xl border border-slate-200 shadow-sm gap-1">
        {canCreate && (
          <button
            type="button"
            onClick={() => setActiveTab('inflow')}
            className={`flex-1 py-2 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              activeTab === 'inflow' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <PackagePlus className="w-3.5 h-3.5" />
            <span>{editingPurchaseId ? 'Edit Draft' : 'Product Inflow'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`flex-1 py-2 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
            activeTab === 'history' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Purchases ({purchases.length})</span>
        </button>
        {canSeeSupplierFinance && (
          <button
            type="button"
            onClick={() => setActiveTab('suppliers')}
            className={`flex-1 py-2 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              activeTab === 'suppliers' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Suppliers ({suppliers.length})</span>
          </button>
        )}
      </div>

      {/* ==================== TAB 1: PRODUCT PURCHASE INFLOW ==================== */}
      {activeTab === 'inflow' && canCreate && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Column (8 cols on desktop): Supplier, Warehouse, Products, Payment */}
          <div className="lg:col-span-8 space-y-4">
            {/* 1. Supplier, Warehouse & Reference */}
            <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-brand-600" />
                  1. Supplier, Warehouse &amp; Reference
                </h2>
                <button
                  type="button"
                  onClick={() => setNewSupplierOpen(true)}
                  className="text-xs font-bold text-brand-600 hover:text-brand-700 inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> New Supplier
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-slate-700">Supplier *</label>
                  <input
                    type="search"
                    value={supplierSearch}
                    onChange={(e) => setSupplierSearch(e.target.value)}
                    placeholder="Filter suppliers by name or phone..."
                    className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:bg-white focus:outline-none focus:border-brand-500"
                  />
                  <select
                    aria-label="Select Supplier"
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-semibold bg-white focus:outline-none focus:border-brand-500"
                  >
                    <option value="">-- Select Supplier --</option>
                    {filteredSuppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.phone}){canSeeSupplierFinance && s.balanceDue > 0 ? ` — Due ৳${s.balanceDue}` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                      <WarehouseIcon className="w-3.5 h-3.5 text-slate-500" />
                      Destination Warehouse *
                    </label>
                    <select
                      aria-label="Select Warehouse"
                      value={warehouseId}
                      onChange={(e) => setWarehouseId(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-semibold bg-white focus:outline-none focus:border-brand-500"
                    >
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} ({w.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Branch</label>
                    <select
                      aria-label="Select Branch"
                      value={branchId}
                      onChange={(e) => setBranchId(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-500"
                    >
                      <option value="">Auto (Warehouse Branch)</option>
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Supplier Invoice / Ref</label>
                  <input
                    type="text"
                    value={supplierInvoiceNo}
                    onChange={(e) => setSupplierInvoiceNo(e.target.value)}
                    placeholder="e.g. INV-2026-884"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Purchase Date</label>
                  <input
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>
            </div>

            {/* 2. Product Search, Barcode Scan & Line Items */}
            <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-800">
                  2. Purchased Products ({items.length})
                </h2>
                {canCreateProduct && (
                  <button
                    type="button"
                    onClick={() => setQuickProductOpen(true)}
                    className="text-xs font-bold text-brand-600 hover:text-brand-700 inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> New Product
                  </button>
                )}
              </div>

              <div className="flex gap-1.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Search by product name, SKU, or barcode..."
                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:bg-white focus:outline-none focus:border-brand-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="h-10 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                >
                  <ScanBarcode className="w-4 h-4 text-emerald-400" />
                  <span className="hidden sm:inline">Scan</span>
                </button>
              </div>

              {/* Quick-add search results */}
              {(productSearch.trim().length > 0 || items.length === 0) && (
                <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-48 overflow-y-auto bg-slate-50/40">
                  {filteredProductMatches.length === 0 ? (
                    <div className="p-3 text-center text-xs text-slate-500">
                      No products matched &ldquo;{productSearch}&rdquo;.
                    </div>
                  ) : (
                    filteredProductMatches.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => addProductToPurchase(p)}
                        className="w-full px-3 py-2 text-left hover:bg-blue-50/70 flex items-center justify-between gap-2 transition"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">{p.name}</div>
                          <div className="text-[10px] font-mono text-slate-500">
                            {p.sku} &bull; {p.category?.name || 'General'} &bull; Stock: {p.stock}
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-brand-600 text-white text-[11px] font-bold shrink-0">
                          + Add
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}

              {/* Compact Mobile & Desktop Line Items */}
              {items.length > 0 && (
                <div className="space-y-2 pt-1">
                  {items.map((it) => {
                    const lineTotal = Math.max(0, round2(it.quantity * it.unitCost - it.discount));
                    return (
                      <div
                        key={it.productId}
                        className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-slate-900 leading-snug">
                              {it.name}
                            </div>
                            <div className="text-[10px] font-mono text-slate-500">
                              SKU: {it.sku}
                              {it.barcode ? ` • Barcode: ${it.barcode}` : ''}
                              {it.categoryName ? ` • ${it.categoryName}` : ''} • Current Stock: {it.currentStock}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(it.productId)}
                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 shrink-0"
                            aria-label={`Remove ${it.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-end">
                          {/* Quantity Stepper */}
                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 mb-1">Qty *</label>
                            <div className="flex items-center border border-slate-200 rounded-lg bg-white overflow-hidden h-9">
                              <button
                                type="button"
                                onClick={() => updateItemField(it.productId, 'quantity', it.quantity - 1)}
                                className="w-8 h-full flex items-center justify-center text-slate-600 hover:bg-slate-100"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <input
                                type="number"
                                inputMode="numeric"
                                min="1"
                                value={it.quantity}
                                onChange={(e) => updateItemField(it.productId, 'quantity', Number(e.target.value))}
                                className="w-full text-center text-xs font-mono font-bold focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => updateItemField(it.productId, 'quantity', it.quantity + 1)}
                                className="w-8 h-full flex items-center justify-center text-slate-600 hover:bg-slate-100"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Unit Purchase Cost */}
                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 mb-1">Unit Cost (৳)</label>
                            <input
                              type="number"
                              inputMode="decimal"
                              min="0"
                              step="0.01"
                              value={it.unitCost}
                              onChange={(e) => updateItemField(it.productId, 'unitCost', Number(e.target.value))}
                              className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-mono font-bold focus:outline-none focus:border-brand-500"
                            />
                          </div>

                          {/* Item Discount */}
                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 mb-1">Discount (৳)</label>
                            <input
                              type="number"
                              inputMode="decimal"
                              min="0"
                              step="0.01"
                              value={it.discount}
                              onChange={(e) => updateItemField(it.productId, 'discount', Number(e.target.value))}
                              className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-mono focus:outline-none focus:border-brand-500"
                            />
                          </div>

                          {/* Line Total */}
                          <div className="text-right">
                            <span className="block text-[10px] font-bold text-slate-500">Item Total</span>
                            <span className="text-sm font-black font-mono text-slate-950">
                              ৳{lineTotal.toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 3. Adjustments & Payment Section */}
            <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-emerald-600" />
                3. Charges, Payment &amp; Supplier Settlement
              </h2>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">Discount (৳)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={discountAmount}
                    onChange={(e) => setDiscountAmount(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">Tax / VAT (৳)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={taxAmount}
                    onChange={(e) => setTaxAmount(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">Extra Charges (৳)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={additionalCharges}
                    onChange={(e) => setAdditionalCharges(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>

              {/* Payment Presets */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setPaidAmount(String(grandTotal))}
                  className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold"
                >
                  Full Paid (৳{grandTotal.toLocaleString()})
                </button>
                <button
                  type="button"
                  onClick={() => setPaidAmount('0')}
                  className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold"
                >
                  Full Credit / Due
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Paid Now (৳)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    max={grandTotal}
                    step="0.01"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:border-emerald-500"
                  >
                    {PAYMENT_METHOD_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Payment Ref / TrxID</label>
                  <input
                    type="text"
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="Optional ref"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {numericPaid > 0 && paymentMethod === 'MIXED' && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-700">
                      Mixed Payment Breakdown (must total ৳{numericPaid.toLocaleString()})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setMixedSplits([...mixedSplits, { method: 'BANK_TRANSFER', amount: '', reference: '' }])
                      }
                      className="text-[11px] font-bold text-brand-600 inline-flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Add Split
                    </button>
                  </div>
                  {mixedSplits.map((sp, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                      <select
                        value={sp.method}
                        onChange={(e) => {
                          const next = [...mixedSplits];
                          next[idx].method = e.target.value;
                          setMixedSplits(next);
                        }}
                        className="col-span-5 h-9 px-2 rounded-lg border border-slate-200 text-xs bg-white"
                      >
                        {PAYMENT_METHOD_OPTIONS.filter((m) => m.value !== 'MIXED').map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        inputMode="decimal"
                        placeholder="Amount"
                        value={sp.amount}
                        onChange={(e) => {
                          const next = [...mixedSplits];
                          next[idx].amount = e.target.value;
                          setMixedSplits(next);
                        }}
                        className="col-span-5 h-9 px-2 rounded-lg border border-slate-200 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setMixedSplits(mixedSplits.filter((_, i) => i !== idx))}
                        disabled={mixedSplits.length <= 2}
                        className="col-span-2 h-9 rounded-lg border border-slate-200 flex items-center justify-center text-red-500 disabled:opacity-30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Purchase Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional delivery / warranty / credit terms note"
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-brand-500"
                />
              </div>
            </div>
          </div>

          {/* Right Column (4 cols on desktop): Sticky Purchase Summary */}
          <div className="lg:col-span-4 lg:sticky lg:top-20">
            <div className="bg-white p-4 rounded-2xl border-2 border-slate-200 shadow-sm space-y-3">
              <h2 className="text-sm font-black text-slate-900">Purchase Summary</h2>

              <div className="space-y-1.5 text-xs border-b border-slate-100 pb-3">
                <div className="flex justify-between text-slate-600">
                  <span>Items ({items.reduce((s, i) => s + i.quantity, 0)} units)</span>
                  <span className="font-mono font-bold text-slate-900">৳{subtotal.toLocaleString()}</span>
                </div>
                {numericDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span className="font-mono">-৳{numericDiscount.toLocaleString()}</span>
                  </div>
                )}
                {numericTax > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Tax / VAT</span>
                    <span className="font-mono">+৳{numericTax.toLocaleString()}</span>
                  </div>
                )}
                {numericCharges > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Additional Charges</span>
                    <span className="font-mono">+৳{numericCharges.toLocaleString()}</span>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-baseline">
                  <span className="text-xs font-bold text-slate-700">Grand Total</span>
                  <span className="text-xl font-black font-mono text-slate-950">
                    ৳{grandTotal.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-emerald-700 font-bold">
                  <span>Paid Now</span>
                  <span className="font-mono">৳{numericPaid.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-xs text-red-700 font-bold">
                  <span>Due (Accounts Payable)</span>
                  <span className="font-mono">৳{dueAmount.toLocaleString()}</span>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
                <div>
                  <strong>Double-Entry Preview:</strong>
                </div>
                <div>DR Inventory Asset: ৳{grandTotal.toLocaleString()}</div>
                {numericPaid > 0 && <div>CR {paymentMethod}: ৳{numericPaid.toLocaleString()}</div>}
                {dueAmount > 0 && <div>CR Accounts Payable: ৳{dueAmount.toLocaleString()}</div>}
              </div>

              <div className="space-y-2 pt-1">
                {canConfirm && (
                  <button
                    type="button"
                    disabled={submitting || items.length === 0 || !supplierId || !warehouseId}
                    onClick={() => handleSubmitPurchase('CONFIRMED')}
                    className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-sm flex items-center justify-center gap-2 disabled:opacity-40 transition"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    Confirm Purchase &amp; Update Stock
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={submitting || items.length === 0 || !supplierId || !warehouseId}
                    onClick={() => handleSubmitPurchase('DRAFT')}
                    className="h-9 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold disabled:opacity-40"
                  >
                    Save Draft
                  </button>
                  <button
                    type="button"
                    disabled={submitting || items.length === 0 || !supplierId || !warehouseId}
                    onClick={() => handleSubmitPurchase('PENDING')}
                    className="h-9 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold disabled:opacity-40"
                  >
                    Save Pending
                  </button>
                </div>

                {editingPurchaseId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="w-full h-8 rounded-lg text-xs font-bold text-slate-500 hover:text-slate-800"
                  >
                    Cancel Editing Draft
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Sticky Mobile Confirmation Bar (<1024px) */}
          <div className="lg:hidden fixed bottom-16 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-3 py-2.5 shadow-lg flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[10px] font-bold text-slate-500 uppercase">
                Total ({items.reduce((s, i) => s + i.quantity, 0)} qty)
              </div>
              <div className="text-sm font-black font-mono text-slate-950 truncate">
                ৳{grandTotal.toLocaleString()}{' '}
                <span className="text-[10px] font-semibold text-red-600">Due ৳{dueAmount.toLocaleString()}</span>
              </div>
            </div>
            {canConfirm ? (
              <button
                type="button"
                disabled={submitting || items.length === 0 || !supplierId || !warehouseId}
                onClick={() => handleSubmitPurchase('CONFIRMED')}
                className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shrink-0 disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Confirm Purchase
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting || items.length === 0 || !supplierId || !warehouseId}
                onClick={() => handleSubmitPurchase('PENDING')}
                className="h-10 px-4 rounded-xl bg-amber-600 text-white text-xs font-black shrink-0 disabled:opacity-40"
              >
                Save Pending
              </button>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 2: PURCHASE HISTORY ==================== */}
      {activeTab === 'history' && (
        <div className="space-y-3">
          <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search purchase #, invoice #, or supplier..."
                className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:bg-white focus:outline-none focus:border-brand-500"
              />
            </div>
            <div className="flex gap-2">
              <select
                aria-label="Filter by Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 px-2.5 rounded-xl border border-slate-200 text-xs bg-white font-semibold"
              >
                <option value="all">All Statuses</option>
                <option value="DRAFT">Draft</option>
                <option value="PENDING">Pending</option>
                <option value="CONFIRMED">Confirmed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
              <select
                aria-label="Filter by Payment"
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
                className="h-9 px-2.5 rounded-xl border border-slate-200 text-xs bg-white font-semibold"
              >
                <option value="all">All Payments</option>
                <option value="UNPAID">Unpaid</option>
                <option value="PARTIALLY_PAID">Partially Paid</option>
                <option value="PAID">Paid</option>
                <option value="REFUNDED">Refunded</option>
              </select>
            </div>
          </div>

          {filteredPurchases.length === 0 ? (
            <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-xs text-slate-500">
              No purchases match your current filters.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredPurchases.map((p) => (
                <div
                  key={p.id}
                  className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-mono font-black text-slate-900">
                          {p.purchaseNumber}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${
                            STATUS_BADGES[p.status] || 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {p.status}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${
                            PAY_BADGES[p.paymentStatus] || 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {p.paymentStatus.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-slate-700 mt-1">
                        {p.supplier?.name}{' '}
                        <span className="font-normal text-slate-500">
                          &bull; {p.warehouse?.name} &bull; {p.items?.length || 0} SKU(s)
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {new Date(p.purchaseDate).toLocaleDateString()}
                        {p.supplierInvoiceNo ? ` • Inv: ${p.supplierInvoiceNo}` : ''}
                      </div>
                    </div>

                    <div className="text-right font-mono">
                      <div className="text-sm font-black text-slate-950">
                        ৳{Number(p.totalAmount).toLocaleString()}
                      </div>
                      <div className="text-[11px] text-emerald-700 font-bold">
                        Paid: ৳{Number(p.paidAmount).toLocaleString()}
                      </div>
                      {Number(p.dueAmount) > 0 && (
                        <div className="text-[11px] text-red-600 font-bold">
                          Due: ৳{Number(p.dueAmount).toLocaleString()}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setDetailPurchaseId(p.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" /> Detail &amp; Journal
                    </button>

                    {(p.status === 'DRAFT' || p.status === 'PENDING') && canCreate && (
                      <button
                        type="button"
                        onClick={() => startEditingDraft(p)}
                        className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit Draft
                      </button>
                    )}

                    {(p.status === 'DRAFT' || p.status === 'PENDING') && canConfirm && (
                      <button
                        type="button"
                        disabled={confirmingId === p.id}
                        onClick={() => handleQuickConfirm(p)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        {confirmingId === p.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        Confirm &amp; Stock In
                      </button>
                    )}

                    {p.status === 'CONFIRMED' && Number(p.dueAmount) > 0 && canPay && (
                      <button
                        type="button"
                        onClick={() => setPayingPurchase(p)}
                        className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <CreditCard className="w-3.5 h-3.5" /> Record Payment
                      </button>
                    )}

                    {p.status !== 'CANCELLED' && canCancel && (
                      <button
                        type="button"
                        onClick={() => setCancellingPurchase(p)}
                        className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-bold inline-flex items-center gap-1 ml-auto"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        {p.status === 'CONFIRMED' ? 'Reverse / Cancel' : 'Cancel'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: SUPPLIERS & LEDGER ==================== */}
      {activeTab === 'suppliers' && canSeeSupplierFinance && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-700">
                Suppliers ({suppliers.length})
              </h2>
              {canCreate && (
                <button
                  type="button"
                  onClick={() => setNewSupplierOpen(true)}
                  className="text-xs font-bold text-brand-600 inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> New Supplier
                </button>
              )}
            </div>

            {suppliers.length === 0 ? (
              <div className="bg-white p-6 rounded-2xl border border-slate-200 text-center text-xs text-slate-500">
                No suppliers created yet.
              </div>
            ) : (
              suppliers.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => loadSupplierLedger(s.id)}
                  className={`w-full text-left bg-white p-3.5 rounded-2xl border transition shadow-sm ${
                    selectedSupplierId === s.id
                      ? 'border-brand-500 ring-2 ring-brand-500/20'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-black text-slate-900">{s.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {s.code} &bull; {s.phone}
                      </div>
                    </div>
                    <div className="text-right font-mono">
                      <div className="text-xs font-black text-red-700">
                        Due: ৳{Number(s.balanceDue || 0).toLocaleString()}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Bought: ৳{Number(s.totalPurchased || 0).toLocaleString()}
                      </div>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-7">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-xs font-black text-slate-900">
                  {supplierLedger?.supplier
                    ? `Supplier Ledger — ${supplierLedger.supplier.name}`
                    : 'Select a supplier to inspect ledger'}
                </h3>
                {supplierLedger?.supplier && (
                  <span className="text-xs font-mono font-black text-red-700">
                    Payable Due: ৳{Number(supplierLedger.supplier.balanceDue || 0).toLocaleString()}
                  </span>
                )}
              </div>

              {loadingLedger ? (
                <div className="p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin text-brand-600" />
                  Loading ledger entries...
                </div>
              ) : !supplierLedger ? (
                <div className="p-10 text-center text-xs text-slate-500">
                  Click any supplier on the left to view chronological bills, payments, reversals, and running payable balance.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50/80 text-[10px] uppercase text-slate-500 border-b border-slate-100">
                      <tr>
                        <th className="px-3 py-2">Date &amp; Ref</th>
                        <th className="px-3 py-2">Type</th>
                        <th className="px-3 py-2 text-right">Credit (Bill)</th>
                        <th className="px-3 py-2 text-right">Debit (Paid/Rev)</th>
                        <th className="px-3 py-2 text-right">Running Due</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(supplierLedger.ledgerEntries || []).map((le: any) => (
                        <tr key={le.id} className="hover:bg-slate-50/50">
                          <td className="px-3 py-2">
                            <div className="font-mono font-bold text-slate-900">{le.referenceNumber}</div>
                            <div className="text-[10px] text-slate-500">
                              {new Date(le.createdAt).toLocaleString()}
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <span className="font-bold text-slate-700">{le.entryType.replace(/_/g, ' ')}</span>
                            {le.notes && <div className="text-[10px] text-slate-500 line-clamp-1">{le.notes}</div>}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-red-700 font-bold">
                            {le.credit > 0 ? `৳${Number(le.credit).toLocaleString()}` : '-'}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-emerald-700 font-bold">
                            {le.debit > 0 ? `৳${Number(le.debit).toLocaleString()}` : '-'}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-black text-slate-950">
                            ৳{Number(le.runningBalance).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={handleBarcodeDetected}
        title="Scan Product Barcode / SKU"
      />
      <NewSupplierModal
        open={newSupplierOpen}
        onClose={() => setNewSupplierOpen(false)}
        onCreated={(sup) => {
          setSuppliers((prev) => [sup, ...prev]);
          setSupplierId(sup.id);
          showToast('success', `Supplier "${sup.name}" created and selected.`);
        }}
      />
      <QuickProductModal
        open={quickProductOpen}
        categories={categories}
        onClose={() => setQuickProductOpen(false)}
        onCreated={(prod) => {
          setProducts((prev) => [prod, ...prev]);
          addProductToPurchase(prod);
          showToast('success', `Product "${prod.name}" created (0 stock) and added to purchase.`);
        }}
      />
      <PurchaseDetailModal
        purchaseId={detailPurchaseId}
        onClose={() => setDetailPurchaseId(null)}
      />
      <RecordPaymentModal
        purchase={payingPurchase}
        onClose={() => setPayingPurchase(null)}
        onSuccess={async () => {
          showToast('success', 'Supplier payment posted! Ledger & accounting updated.');
          await loadAll();
          if (selectedSupplierId) loadSupplierLedger(selectedSupplierId);
        }}
      />
      <CancelPurchaseModal
        purchase={cancellingPurchase}
        onClose={() => setCancellingPurchase(null)}
        onSuccess={async () => {
          showToast('success', 'Purchase reversed/cancelled cleanly. All historical records preserved.');
          await loadAll();
          if (selectedSupplierId) loadSupplierLedger(selectedSupplierId);
        }}
      />
    </div>
  );
}
