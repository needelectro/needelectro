'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Link from 'next/link';
import {
  Search,
  ScanBarcode,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  CreditCard,
  User,
  UserPlus,
  CheckCircle2,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  Loader2,
  AlertCircle,
  Banknote,
  Smartphone,
  Building2,
  CalendarCheck,
  Layers,
  RefreshCw,
  Boxes,
  Laptop,
  History,
  Hash,
} from 'lucide-react';
import { useAuth } from '@/lib/context/AuthContext';
import { hasPermission } from '@/lib/permissions';
import { invalidateFastCache } from '@/lib/fastFetch';
import BarcodeScannerModal from '@/components/admin/BarcodeScannerModal';
import OfficialInvoiceModal, { OfficialInvoiceData } from '@/components/admin/OfficialInvoiceModal';

interface PosProduct {
  id: string;
  name: string;
  sku: string;
  price: number;
  discountPrice?: number | null;
  sellingPrice: number;
  stock: number;
  condition?: string;
  thumbnail: string;
  category?: { id: string; name: string; slug: string };
}

interface PosCategory {
  id: string;
  name: string;
  slug: string;
  productCount?: number;
  inStockCount?: number;
}

interface CartItem {
  product: PosProduct;
  quantity: number;
}

interface PosCustomer {
  id: string;
  name: string;
  phone: string;
  email: string;
}

interface PaymentSplit {
  method: string;
  amount: string;
  trxId: string;
}

const PAYMENT_METHODS = [
  { id: 'CASH', label: 'Cash', icon: Banknote },
  { id: 'BKASH', label: 'bKash', icon: Smartphone },
  { id: 'NAGAD', label: 'Nagad', icon: Smartphone },
  { id: 'ROCKET', label: 'Rocket', icon: Smartphone },
  { id: 'CARD', label: 'Card', icon: CreditCard },
  { id: 'BANK_TRANSFER', label: 'Bank', icon: Building2 },
  { id: 'EMI', label: 'EMI', icon: CalendarCheck },
  { id: 'MIXED', label: 'Mixed', icon: Layers },
] as const;

export default function PosDashboardPage() {
  const { user } = useAuth();
  const canDiscount = hasPermission(user, 'pos:discount');

  // Catalog state
  const [products, setProducts] = useState<PosProduct[]>([]);
  const [categories, setCategories] = useState<PosCategory[]>([]);
  const [catalogCounts, setCatalogCounts] = useState<{ all: number; inStock: number }>({
    all: 0,
    inStock: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  // Cart state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartExpanded, setCartExpanded] = useState(false);
  const [discountInput, setDiscountInput] = useState('');
  const [additionalChargeInput, setAdditionalChargeInput] = useState('');

  // Customer & EMI bar state (shared between top bar & checkout)
  const [customerMode, setCustomerMode] = useState<'WALK_IN' | 'EXISTING' | 'NEW'>('WALK_IN');
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [customerQuery, setCustomerQuery] = useState('');
  const [customerResults, setCustomerResults] = useState<PosCustomer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<PosCustomer | null>(null);
  const [newCustomerModalOpen, setNewCustomerModalOpen] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');

  // Laptop EMI Wizard state
  const [emiWizardOpen, setEmiWizardOpen] = useState(false);
  const [emiConfigured, setEmiConfigured] = useState(false);
  const [emiDownPaymentPct, setEmiDownPaymentPct] = useState(30);
  const [emiDownPaymentInput, setEmiDownPaymentInput] = useState('');
  const [emiTenureMonths, setEmiTenureMonths] = useState(6);
  const [serialNumber, setSerialNumber] = useState('');

  // Checkout / Payment Sheet state
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<string>('CASH');
  const [amountReceivedInput, setAmountReceivedInput] = useState('');
  const [transactionRef, setTransactionRef] = useState('');
  const [paymentSplits, setPaymentSplits] = useState<PaymentSplit[]>([
    { method: 'CASH', amount: '', trxId: '' },
    { method: 'BKASH', amount: '', trxId: '' },
  ]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [generatedInvoice, setGeneratedInvoice] = useState<OfficialInvoiceData | null>(null);

  const clientTxIdRef = useRef<string>('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const categoryScrollRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2200);
  }, []);

  // Load POS catalog
  const fetchCatalog = useCallback(async (q = '', cat = 'all', stockOnly = false) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (cat && cat !== 'all') params.set('category', cat);
      if (stockOnly) params.set('inStockOnly', 'true');
      const res = await fetch(`/api/v1/admin/pos?${params.toString()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products || []);
        if (data.categories?.length) setCategories(data.categories);
        if (data.counts) {
          setCatalogCounts({
            all: Number(data.counts.all) || 0,
            inStock: Number(data.counts.inStock) || 0,
          });
        }
      }
    } catch (err) {
      console.error('POS load error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCatalog(search, selectedCategory, inStockOnly);
    }, 150);
    return () => clearTimeout(timer);
  }, [search, selectedCategory, inStockOnly, fetchCatalog]);

  // Search existing customers when dropdown or checkout EXISTING tab is open
  useEffect(() => {
    if (!customerDropdownOpen && !(checkoutOpen && customerMode === 'EXISTING')) return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/v1/admin/pos?mode=customers&q=${encodeURIComponent(customerQuery)}`);
        if (res.ok) {
          const data = await res.json();
          setCustomerResults(data.customers || []);
        }
      } catch {}
    }, 160);
    return () => clearTimeout(timer);
  }, [customerDropdownOpen, checkoutOpen, customerMode, customerQuery]);

  // Cart operations
  const addToCart = useCallback(
    (product: PosProduct) => {
      if (product.stock <= 0) {
        showToast(`Out of stock: ${product.name}`);
        return;
      }
      setCart((prev) => {
        const idx = prev.findIndex((c) => c.product.id === product.id);
        if (idx >= 0) {
          const nextQty = Math.min(product.stock, prev[idx].quantity + 1);
          if (nextQty === prev[idx].quantity) {
            showToast(`Max available stock (${product.stock}) reached`);
            return prev;
          }
          const copy = [...prev];
          copy[idx] = { ...copy[idx], quantity: nextQty };
          return copy;
        }
        return [...prev, { product, quantity: 1 }];
      });
    },
    [showToast]
  );

  const updateCartQty = (productId: string, nextQty: number) => {
    setCart((prev) => {
      if (nextQty <= 0) {
        return prev.filter((c) => c.product.id !== productId);
      }
      return prev.map((c) =>
        c.product.id === productId
          ? { ...c, quantity: Math.min(c.product.stock, Math.max(1, nextQty)) }
          : c
      );
    });
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((c) => c.product.id !== productId));
  };

  // Handle Barcode Scan or Enter-key SKU lookup
  const handleBarcodeMatch = async (code: string) => {
    const normalized = code.trim().toLowerCase();
    if (!normalized) return;

    const localMatch = products.find(
      (p) => p.sku.toLowerCase() === normalized || p.name.toLowerCase() === normalized
    );
    if (localMatch) {
      addToCart(localMatch);
      showToast(`Added ${localMatch.name}`);
      setSearch('');
      return;
    }

    try {
      const res = await fetch(`/api/v1/admin/pos?q=${encodeURIComponent(code.trim())}`);
      if (res.ok) {
        const data = await res.json();
        const found: PosProduct | undefined =
          data.products?.find((p: PosProduct) => p.sku.toLowerCase() === normalized) ||
          data.products?.[0];
        if (found) {
          addToCart(found);
          showToast(`Scanned: ${found.name}`);
          setSearch('');
          return;
        }
      }
    } catch {}
    setSearch(code);
    showToast(`No exact SKU match for "${code}"`);
  };

  // Financial calculations (preview; server validates & recalculates)
  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    cart.forEach((c) => map.set(c.product.id, c.quantity));
    return map;
  }, [cart]);

  const totalItemsCount = useMemo(() => cart.reduce((acc, c) => acc + c.quantity, 0), [cart]);
  const subtotal = useMemo(
    () => cart.reduce((acc, c) => acc + c.product.sellingPrice * c.quantity, 0),
    [cart]
  );
  const discountAmount = canDiscount ? Math.min(subtotal, Math.max(0, Number(discountInput) || 0)) : 0;
  const additionalCharge = Math.max(0, Number(additionalChargeInput) || 0);
  const grandTotal = Math.max(0, subtotal - discountAmount + additionalCharge);

  // EMI calculations
  const wizardDownPayment = useMemo(() => {
    if (emiDownPaymentInput !== '') {
      return Math.min(grandTotal, Math.max(0, Number(emiDownPaymentInput) || 0));
    }
    return Math.round(grandTotal * (emiDownPaymentPct / 100));
  }, [emiDownPaymentInput, emiDownPaymentPct, grandTotal]);

  const wizardFinancedAmount = Math.max(0, grandTotal - wizardDownPayment);
  const wizardMonthlyInstallment =
    emiTenureMonths > 0 ? Math.round(wizardFinancedAmount / emiTenureMonths) : 0;

  const effectiveReceived = useMemo(() => {
    if (paymentMethod === 'MIXED') {
      return paymentSplits.reduce((acc, s) => acc + Math.max(0, Number(s.amount) || 0), 0);
    }
    if (amountReceivedInput === '') return grandTotal;
    return Math.max(0, Number(amountReceivedInput) || 0);
  }, [paymentMethod, paymentSplits, amountReceivedInput, grandTotal]);

  const changeAmount = Math.max(0, effectiveReceived - grandTotal);
  const remainingBalance = Math.max(0, grandTotal - effectiveReceived);

  const handleOpenCheckout = useCallback(
    (forceEmi = false) => {
      if (cart.length === 0) return;
      setErrorMsg(null);
      if (forceEmi || emiConfigured) {
        setPaymentMethod('EMI');
        setAmountReceivedInput(String(wizardDownPayment));
      } else if (paymentMethod === 'EMI') {
        setAmountReceivedInput(String(Math.round(grandTotal * 0.3)));
      } else {
        setAmountReceivedInput(String(grandTotal));
      }
      clientTxIdRef.current = `TX-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setCheckoutOpen(true);
    },
    [cart.length, emiConfigured, wizardDownPayment, paymentMethod, grandTotal]
  );

  // Keyboard shortcuts for fast laptop POS operation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

      if (e.key === 'F2') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (e.key === 'F4') {
        e.preventDefault();
        setCustomerDropdownOpen((prev) => !prev);
      } else if (e.key === 'F8' || ((e.ctrlKey || e.metaKey) && e.key === 'Enter')) {
        if (cart.length > 0 && !checkoutOpen && !emiWizardOpen && !newCustomerModalOpen) {
          e.preventDefault();
          handleOpenCheckout(false);
        }
      } else if (e.key === 'Escape') {
        setCustomerDropdownOpen(false);
        if (newCustomerModalOpen) setNewCustomerModalOpen(false);
        else if (emiWizardOpen) setEmiWizardOpen(false);
        else if (checkoutOpen && !submitting) setCheckoutOpen(false);
      } else if (e.key === '/' && !inInput) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cart.length, checkoutOpen, emiWizardOpen, newCustomerModalOpen, submitting, handleOpenCheckout]);

  const scrollCategories = (dir: 'left' | 'right') => {
    const el = categoryScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === 'left' ? -220 : 220, behavior: 'smooth' });
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || cart.length === 0) return;

    if (customerMode === 'EXISTING' && !selectedCustomer) {
      setErrorMsg('Please select an existing customer or switch to Walk-in.');
      return;
    }
    if (customerMode === 'NEW' && (!newCustomerName.trim() || !newCustomerPhone.trim())) {
      setErrorMsg('Please enter customer name and phone number.');
      return;
    }
    if (paymentMethod !== 'EMI' && remainingBalance > 0) {
      setErrorMsg(`Remaining balance ৳${remainingBalance.toLocaleString()} must be collected.`);
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const payload = {
        items: cart.map((c) => ({ productId: c.product.id, quantity: c.quantity })),
        customerMode,
        customerId: customerMode === 'EXISTING' ? selectedCustomer?.id : undefined,
        newCustomer:
          customerMode === 'NEW'
            ? { name: newCustomerName.trim(), phone: newCustomerPhone.trim() }
            : undefined,
        discount: discountAmount,
        additionalCharge,
        paymentMethod,
        amountReceived: effectiveReceived,
        transactionRef: transactionRef.trim(),
        paymentSplits:
          paymentMethod === 'MIXED'
            ? paymentSplits
                .filter((s) => Number(s.amount) > 0)
                .map((s) => ({
                  method: s.method,
                  amount: Number(s.amount),
                  trxId: s.trxId.trim(),
                }))
            : [],
        emiTenureMonths,
        serialNumber: serialNumber.trim(),
        notes: notes.trim(),
        clientTxId: clientTxIdRef.current,
      };

      const res = await fetch('/api/v1/admin/pos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Checkout failed. Please check payment details.');
        return;
      }

      setCheckoutOpen(false);
      setGeneratedInvoice(data.invoice);
      invalidateFastCache();
      fetchCatalog(search, selectedCategory, inStockOnly);
    } catch {
      setErrorMsg('Network error. Please retry safely — duplicate protection is active.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForNewSale = () => {
    setCart([]);
    setDiscountInput('');
    setAdditionalChargeInput('');
    setAmountReceivedInput('');
    setTransactionRef('');
    setSerialNumber('');
    setNotes('');
    setCustomerMode('WALK_IN');
    setSelectedCustomer(null);
    setNewCustomerName('');
    setNewCustomerPhone('');
    setPaymentMethod('CASH');
    setEmiConfigured(false);
    setEmiDownPaymentInput('');
    setEmiTenureMonths(6);
    setCartExpanded(false);
    setGeneratedInvoice(null);
    clientTxIdRef.current = '';
    searchInputRef.current?.focus();
  };

  const activeCustomerLabel = useMemo(() => {
    if (customerMode === 'EXISTING' && selectedCustomer) {
      return `${selectedCustomer.name}${selectedCustomer.phone ? ` · ${selectedCustomer.phone}` : ''}`;
    }
    if (customerMode === 'NEW' && newCustomerName.trim()) {
      return `${newCustomerName.trim()} (New)${newCustomerPhone.trim() ? ` · ${newCustomerPhone.trim()}` : ''}`;
    }
    return 'Walk-in Customer';
  }, [customerMode, selectedCustomer, newCustomerName, newCustomerPhone]);

  const handleSaveNewCustomerInline = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomerName.trim() || !newCustomerPhone.trim()) return;
    setSelectedCustomer(null);
    setCustomerMode('NEW');
    setNewCustomerModalOpen(false);
    showToast(`Customer set: ${newCustomerName.trim()}`);
  };

  const handleApplyEmiWizard = (openCheckoutImmediately: boolean) => {
    setEmiConfigured(true);
    setPaymentMethod('EMI');
    setAmountReceivedInput(String(wizardDownPayment));
    setEmiWizardOpen(false);
    if (openCheckoutImmediately && cart.length > 0) {
      handleOpenCheckout(true);
    } else {
      showToast(`EMI applied: ${emiTenureMonths} Mo · ৳${wizardMonthlyInstallment.toLocaleString()}/mo`);
    }
  };

  return (
    <div className="max-w-[1600px] lg:max-w-none mx-auto px-2.5 sm:px-4 lg:px-3 pt-2.5 lg:py-2 pb-44 lg:pb-2 lg:h-full lg:flex lg:flex-col lg:gap-2 lg:overflow-hidden">
      {/* Instant Toast Feedback */}
      {toastMsg && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-[#002B5B] text-white px-3.5 py-1.5 rounded-full text-xs font-bold shadow-lg flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* COMPACT HORIZONTAL CUSTOMER & EMI BAR (Desktop/Laptop >=1024px) */}
      <div
        aria-label="Customer and EMI Controls"
        className="hidden lg:flex items-center justify-between gap-2 px-3 py-1.5 bg-white rounded-xl border border-slate-200/90 shadow-2xs shrink-0"
      >
        {/* Left: Customer Selection Dropdown + Add New Customer */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="relative">
            <button
              type="button"
              onClick={() => setCustomerDropdownOpen((v) => !v)}
              className="h-8 min-w-[215px] max-w-[290px] xl:max-w-[330px] px-2.5 rounded-lg border border-slate-200 bg-slate-50/90 hover:bg-white hover:border-[#008CFF] flex items-center justify-between gap-2 text-xs transition"
              title="Select Customer (F4)"
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <User className="w-3.5 h-3.5 text-[#008CFF] shrink-0" />
                <span className="font-bold text-[#002B5B] truncate">{activeCustomerLabel}</span>
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>

            {customerDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setCustomerDropdownOpen(false)}
                />
                <div className="absolute left-0 top-full mt-1.5 w-80 bg-white rounded-xl border border-slate-200 shadow-xl z-50 overflow-hidden">
                  <div className="p-2 border-b border-slate-100 bg-slate-50">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        autoFocus
                        value={customerQuery}
                        onChange={(e) => setCustomerQuery(e.target.value)}
                        placeholder="Search customer name or phone..."
                        className="w-full h-8 pl-8 pr-2.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-[#008CFF]"
                      />
                    </div>
                  </div>
                  <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 scrollbar-thin">
                    <button
                      type="button"
                      onClick={() => {
                        setCustomerMode('WALK_IN');
                        setSelectedCustomer(null);
                        setCustomerDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-slate-50 ${
                        customerMode === 'WALK_IN' ? 'bg-[#EFF7FF] text-[#008CFF] font-bold' : 'text-slate-700 font-semibold'
                      }`}
                    >
                      <span>Walk-in Customer</span>
                      {customerMode === 'WALK_IN' && <CheckCircle2 className="w-3.5 h-3.5" />}
                    </button>
                    {customerResults.map((c) => {
                      const isSel = customerMode === 'EXISTING' && selectedCustomer?.id === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSelectedCustomer(c);
                            setCustomerMode('EXISTING');
                            setCustomerDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 hover:bg-slate-50 ${
                            isSel ? 'bg-[#EFF7FF] text-[#008CFF] font-bold' : 'text-slate-800'
                          }`}
                        >
                          <span className="font-semibold truncate">{c.name}</span>
                          <span className="text-[11px] text-slate-500 font-mono shrink-0">{c.phone}</span>
                        </button>
                      );
                    })}
                    {customerResults.length === 0 && customerQuery.trim() && (
                      <div className="px-3 py-3 text-center text-[11px] text-slate-400">
                        No existing customer found for &ldquo;{customerQuery}&rdquo;.
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setNewCustomerModalOpen(true)}
            className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:border-[#008CFF] hover:text-[#008CFF] text-[#002B5B] text-[11px] font-bold inline-flex items-center gap-1.5 transition shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#008CFF]" />
            <span>Add New Customer</span>
          </button>

          {customerMode !== 'WALK_IN' && (
            <button
              type="button"
              onClick={() => {
                setCustomerMode('WALK_IN');
                setSelectedCustomer(null);
                setNewCustomerName('');
                setNewCustomerPhone('');
              }}
              className="h-7 px-2 rounded-md text-[11px] font-semibold text-slate-500 hover:text-red-600 hover:bg-red-50 transition shrink-0"
              title="Reset to Walk-in Customer"
            >
              Reset
            </button>
          )}
        </div>

        {/* Right: Installment Indicator + Open Laptop EMI Wizard + Sales History */}
        <div className="flex items-center gap-2 shrink-0">
          {emiConfigured ? (
            <div className="h-8 px-2.5 rounded-lg bg-[#EFF7FF] border border-[#008CFF]/40 text-[#002B5B] text-[11px] font-bold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#008CFF]" />
              <span>
                Installment Active · {emiTenureMonths} Mo
                {grandTotal > 0 ? ` (৳${wizardMonthlyInstallment.toLocaleString()}/mo)` : ''}
              </span>
              <button
                type="button"
                onClick={() => {
                  setEmiConfigured(false);
                  setPaymentMethod('CASH');
                }}
                className="ml-0.5 text-slate-400 hover:text-red-600"
                title="Disable Installment Mode"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setEmiWizardOpen(true)}
              className="h-8 px-2.5 rounded-lg bg-slate-50 border border-slate-200 hover:border-[#008CFF]/50 text-slate-600 text-[11px] font-semibold inline-flex items-center gap-1.5 transition"
              title="Installment / EMI Status"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>Installment: Eligible</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setEmiWizardOpen(true)}
            className="h-8 px-3 rounded-lg bg-[#002B5B] hover:bg-[#003a7a] text-white text-[11px] font-bold inline-flex items-center gap-1.5 shadow-2xs transition"
          >
            <Laptop className="w-3.5 h-3.5 text-[#60A5FA]" />
            <span>Open Laptop EMI Wizard</span>
          </button>

          <Link
            href="/admin/orders"
            className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-[#002B5B] text-[11px] font-bold inline-flex items-center gap-1 transition"
            title="View Sales History & Orders"
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Sales</span>
          </Link>
        </div>
      </div>

      {/* MAIN TWO-PANEL POS LAYOUT: ~60% Product Catalog | ~40% Shopping Cart & Billing */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,60fr)_minmax(340px,40fr)] xl:grid-cols-[minmax(0,60fr)_minmax(360px,40fr)] gap-3 lg:flex-1 lg:min-h-0">
        {/* LEFT PANEL: PRODUCT CATALOG (~60% width on laptop/desktop, independent vertical scroll) */}
        <section
          aria-label="Product Catalog"
          className="space-y-2.5 lg:space-y-0 lg:bg-white lg:rounded-xl lg:border lg:border-slate-200/90 lg:shadow-2xs lg:flex lg:flex-col lg:min-h-0 lg:overflow-hidden"
        >
          {/* Compact Search + Horizontal Category Navigation */}
          <div className="sticky top-[52px] lg:static z-20 bg-[#F4F6F8]/95 lg:bg-white backdrop-blur-sm pb-1.5 pt-0.5 lg:p-2.5 lg:border-b lg:border-slate-100 space-y-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && search.trim()) {
                      e.preventDefault();
                      handleBarcodeMatch(search);
                    }
                  }}
                  placeholder="Search product name, SKU, or scan barcode... (F2)"
                  className="w-full h-11 lg:h-9 pl-9 pr-8 text-xs sm:text-sm lg:text-xs bg-white lg:bg-slate-50 border border-slate-300 lg:border-slate-200 rounded-xl lg:rounded-lg text-slate-900 placeholder-slate-400 focus:outline-hidden focus:bg-white focus:ring-2 focus:ring-[#008CFF]/20 focus:border-[#008CFF] shadow-2xs lg:shadow-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className="h-11 lg:h-9 px-3 lg:px-2.5 rounded-xl lg:rounded-lg bg-[#002B5B] hover:bg-[#003a7a] text-white text-xs font-bold flex items-center gap-1.5 shrink-0 shadow-2xs active:scale-95 transition app-tap"
                title="Scan Barcode with Camera"
              >
                <ScanBarcode className="w-4 h-4 text-emerald-400" />
                <span className="hidden sm:inline">Scan</span>
              </button>

              <button
                type="button"
                onClick={() => fetchCatalog(search, selectedCategory, inStockOnly)}
                className="h-11 w-10 lg:h-9 lg:w-9 rounded-xl lg:rounded-lg bg-white border border-slate-300 lg:border-slate-200 text-slate-600 hover:bg-slate-50 flex items-center justify-center shrink-0 app-tap"
                title="Refresh Products"
                aria-label="Refresh Products"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#008CFF]' : ''}`} />
              </button>
            </div>

            {/* Clean Horizontal Category Row with Counts & Smooth Scroll Controls */}
            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                onClick={() => scrollCategories('left')}
                className="hidden lg:flex w-6 h-7 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-500 items-center justify-center shrink-0"
                aria-label="Scroll categories left"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              <div
                ref={categoryScrollRef}
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 flex-1 min-w-0"
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setInStockOnly(false);
                  }}
                  className={`px-2.5 py-1.5 lg:py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition app-tap ${
                    selectedCategory === 'all' && !inStockOnly
                      ? 'bg-[#008CFF] text-white shadow-2xs'
                      : 'bg-white lg:bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>All</span>
                  {catalogCounts.all > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                        selectedCategory === 'all' && !inStockOnly
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-200/80 text-slate-600'
                      }`}
                    >
                      {catalogCounts.all}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setInStockOnly((v) => !v)}
                  className={`px-2.5 py-1.5 lg:py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition app-tap ${
                    inStockOnly
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-white lg:bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Boxes className="w-3.5 h-3.5" />
                  <span>Stock Products</span>
                  {catalogCounts.inStock > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                        inStockOnly
                          ? 'bg-white/20 text-white'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {catalogCounts.inStock}
                    </span>
                  )}
                </button>

                {categories.map((cat) => {
                  const catCount = inStockOnly ? cat.inStockCount : cat.productCount;
                  const isActive = selectedCategory === cat.slug;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.slug)}
                      className={`px-2.5 py-1.5 lg:py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition app-tap ${
                        isActive
                          ? 'bg-[#008CFF] text-white shadow-2xs'
                          : 'bg-white lg:bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span>{cat.name}</span>
                      {typeof catCount === 'number' && (
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                            isActive ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-600'
                          }`}
                        >
                          {catCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => scrollCategories('right')}
                className="hidden lg:flex w-6 h-7 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-500 items-center justify-center shrink-0"
                aria-label="Scroll categories right"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* MOBILE COMPACT LIST VIEW (<1024px — Preserved) */}
          <div className="lg:hidden bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden divide-y divide-slate-100">
            {loading && products.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-[#008CFF]" />
                <span>Loading POS catalog...</span>
              </div>
            ) : products.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No products found matching &ldquo;{search}&rdquo;.
              </div>
            ) : (
              products.map((p) => {
                const inCartQty = cartQtyMap.get(p.id) || 0;
                const outOfStock = p.stock <= 0;

                return (
                  <div
                    key={p.id}
                    className={`flex items-center gap-2.5 p-2.5 transition ${
                      inCartQty > 0 ? 'bg-[#EFF7FF]/60' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <img
                      src={p.thumbnail || '/logo.png'}
                      alt={p.name}
                      loading="lazy"
                      className="w-11 h-11 rounded-lg object-cover bg-slate-100 border border-slate-200 shrink-0"
                    />

                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-bold text-slate-900 leading-tight truncate">
                        {p.name}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500">
                        <span className="font-mono text-[10px] bg-slate-100 px-1.5 py-0.2 rounded text-slate-600">
                          {p.sku}
                        </span>
                        <span
                          className={`font-bold ${
                            outOfStock
                              ? 'text-red-600'
                              : p.stock <= 5
                              ? 'text-amber-600'
                              : 'text-emerald-700'
                          }`}
                        >
                          {outOfStock ? 'Out of stock' : `Stock: ${p.stock}`}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[13px] font-black text-[#008CFF]">
                          ৳{p.sellingPrice.toLocaleString()}
                        </span>
                        {p.discountPrice && p.discountPrice < p.price && (
                          <span className="text-[10px] text-slate-400 line-through">
                            ৳{p.price.toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0">
                      {inCartQty > 0 ? (
                        <div className="flex items-center gap-1 bg-white border border-[#008CFF]/40 rounded-xl p-0.5 shadow-2xs">
                          <button
                            type="button"
                            onClick={() => updateCartQty(p.id, inCartQty - 1)}
                            className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-800 app-tap"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-black text-slate-900">
                            {inCartQty}
                          </span>
                          <button
                            type="button"
                            onClick={() => addToCart(p)}
                            disabled={inCartQty >= p.stock}
                            className="w-8 h-8 rounded-lg bg-[#008CFF] hover:bg-[#0267C1] text-white flex items-center justify-center disabled:opacity-40 app-tap"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => addToCart(p)}
                          disabled={outOfStock}
                          className="h-9 px-3 rounded-xl bg-[#008CFF] hover:bg-[#0267C1] disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold flex items-center gap-1 shadow-2xs active:scale-95 transition app-tap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* DESKTOP/LAPTOP ADAPTIVE 2-3 COLUMN PRODUCT CARD GRID (>=1024px, independent scroll) */}
          <div className="hidden lg:block flex-1 min-h-0 overflow-y-auto p-2.5 bg-[#F8FAFC]/60 scrollbar-thin">
            {loading && products.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center gap-2 text-xs text-slate-400 py-12">
                <Loader2 className="w-5 h-5 animate-spin text-[#008CFF]" />
                <span>Loading POS catalog...</span>
              </div>
            ) : products.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center gap-2 text-xs text-slate-400 py-12">
                <Boxes className="w-7 h-7 text-slate-300" />
                <span>No products found{search ? ` matching "${search}"` : ''}.</span>
              </div>
            ) : (
              <div className="grid gap-2.5 grid-cols-[repeat(auto-fill,minmax(230px,1fr))] content-start">
                {products.map((p) => {
                  const inCartQty = cartQtyMap.get(p.id) || 0;
                  const outOfStock = p.stock <= 0;
                  const lowStock = !outOfStock && p.stock <= 5;

                  return (
                    <div
                      key={p.id}
                      className={`group rounded-xl border p-2.5 flex flex-col justify-between gap-2 transition ${
                        inCartQty > 0
                          ? 'bg-[#EFF7FF]/70 border-[#008CFF]/60 shadow-xs'
                          : outOfStock
                          ? 'bg-slate-50/90 border-slate-200/80 opacity-75'
                          : 'bg-white border-slate-200/90 hover:border-[#008CFF]/50 hover:shadow-xs'
                      }`}
                    >
                      {/* Top: Thumbnail + Product Name + SKU */}
                      <div className="flex items-start gap-2.5 min-w-0">
                        <img
                          src={p.thumbnail || '/logo.png'}
                          alt={p.name}
                          loading="lazy"
                          className="w-11 h-11 rounded-lg object-cover bg-slate-100 border border-slate-200/80 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <h3
                            className="text-[12.5px] font-bold text-[#002B5B] leading-snug line-clamp-2 min-h-[2.1rem]"
                            title={p.name}
                          >
                            {p.name}
                          </h3>
                          <div className="flex items-center flex-wrap gap-1 mt-1">
                            <span className="font-mono text-[10px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-600 truncate max-w-[120px]">
                              {p.sku}
                            </span>
                            {p.condition === 'REFURBISHED' && (
                              <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200/80">
                                Refurb
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Status & Stock Row */}
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md font-bold text-[10px] ${
                            outOfStock
                              ? 'bg-red-50 text-red-700 border border-red-200/70'
                              : lowStock
                              ? 'bg-amber-50 text-amber-700 border border-amber-200/70'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              outOfStock ? 'bg-red-500' : lowStock ? 'bg-amber-500' : 'bg-emerald-500'
                            }`}
                          />
                          {outOfStock ? 'Out of Stock' : lowStock ? `Low · ${p.stock} left` : `In Stock · ${p.stock}`}
                        </span>
                        {p.category?.name && (
                          <span className="text-[10px] text-slate-400 font-medium truncate max-w-[100px]">
                            {p.category.name}
                          </span>
                        )}
                      </div>

                      {/* Bottom Row: Price + Add to Cart / Stepper */}
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[14px] font-black text-[#008CFF] leading-none">
                            ৳{p.sellingPrice.toLocaleString()}
                          </div>
                          {p.discountPrice && p.discountPrice < p.price && (
                            <div className="text-[10px] text-slate-400 line-through leading-tight mt-0.5">
                              ৳{p.price.toLocaleString()}
                            </div>
                          )}
                        </div>

                        {inCartQty > 0 ? (
                          <div className="flex items-center gap-1 bg-white border border-[#008CFF]/50 rounded-lg p-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => updateCartQty(p.id, inCartQty - 1)}
                              className="w-7 h-7 rounded-md bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-800"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-6 text-center text-xs font-black text-[#002B5B]">
                              {inCartQty}
                            </span>
                            <button
                              type="button"
                              onClick={() => addToCart(p)}
                              disabled={inCartQty >= p.stock}
                              className="w-7 h-7 rounded-md bg-[#008CFF] hover:bg-[#0267C1] text-white flex items-center justify-center disabled:opacity-40"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => addToCart(p)}
                            disabled={outOfStock}
                            className="h-8 px-2.5 rounded-lg bg-[#008CFF] hover:bg-[#0267C1] disabled:bg-slate-200 disabled:text-slate-400 text-white text-[11px] font-bold inline-flex items-center gap-1 shadow-2xs active:scale-95 transition shrink-0"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add to Cart</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* RIGHT PANEL (DESKTOP >=1024px): COMPACT SHOPPING CART & BILLING (~40% width) */}
        <aside
          aria-label="Shopping Cart and Billing"
          className="hidden lg:flex flex-col bg-white rounded-xl border border-slate-200/90 shadow-2xs min-h-0 overflow-hidden h-full"
        >
          {/* Cart Heading */}
          <div className="px-3 py-2 border-b border-slate-100 flex items-center justify-between bg-slate-50/80 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-md bg-[#EFF7FF] text-[#008CFF] flex items-center justify-center shrink-0">
                <ShoppingCart className="w-3.5 h-3.5" />
              </div>
              <h2 className="text-[13px] font-black text-[#002B5B]">Cart Items</h2>
              <span className="px-2 py-0.5 rounded-full bg-[#EFF7FF] text-[#008CFF] text-[10px] font-black">
                {totalItemsCount} {totalItemsCount === 1 ? 'item' : 'items'}
              </span>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-[11px] font-bold text-red-600 hover:bg-red-50 px-2 py-0.5 rounded-md transition"
              >
                Clear All
              </button>
            )}
          </div>

          {/* Independent Scrollable Cart Item List */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2 scrollbar-thin">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-4 px-3">
                <div className="w-10 h-10 rounded-xl bg-[#F4F6F8] border border-slate-200/80 text-slate-400 flex items-center justify-center mb-2">
                  <ShoppingCart className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-[#002B5B]">No items in cart yet</p>
                <p className="text-[11px] text-slate-500 mt-0.5 max-w-[230px]">
                  Click any product card or scan a barcode to add items to the bill.
                </p>
                <div className="flex items-center gap-1.5 mt-2.5 text-[10px] text-slate-400 font-semibold">
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono">F2</span>
                  <span>Search</span>
                  <span>·</span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono">F4</span>
                  <span>Customer</span>
                  <span>·</span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono">F8</span>
                  <span>Pay</span>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {cart.map(({ product, quantity }) => (
                  <div key={product.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[#002B5B] leading-snug line-clamp-1" title={product.name}>
                        {product.name}
                      </p>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                        <span>৳{product.sellingPrice.toLocaleString()}</span>
                        <span>×</span>
                        <span>{quantity}</span>
                        <span>=</span>
                        <strong className="text-slate-900 font-black">
                          ৳{(product.sellingPrice * quantity).toLocaleString()}
                        </strong>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateCartQty(product.id, quantity - 1)}
                        className="w-7 h-7 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={product.stock}
                        value={quantity}
                        onChange={(e) => updateCartQty(product.id, parseInt(e.target.value, 10) || 1)}
                        aria-label={`Quantity for ${product.name}`}
                        className="w-10 h-7 text-center text-xs font-bold border border-slate-200 rounded-md focus:outline-hidden focus:border-[#008CFF]"
                      />
                      <button
                        type="button"
                        onClick={() => updateCartQty(product.id, quantity + 1)}
                        disabled={quantity >= product.stock}
                        className="w-7 h-7 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center disabled:opacity-40 transition"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromCart(product.id)}
                        className="w-7 h-7 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center ml-0.5 transition"
                        title="Remove item"
                        aria-label={`Remove ${product.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pinned Compact Billing Summary & Proceed to Payment */}
          <div className="p-3 border-t border-slate-200 bg-[#F8FAFC] space-y-2.5 shrink-0">
            {/* Compact Discount & Additional Charge Inputs */}
            <div className="grid grid-cols-2 gap-2">
              {canDiscount && (
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wide text-slate-500 block">
                    Discount (৳)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    placeholder="0"
                    className="w-full h-8 px-2.5 text-xs font-bold bg-white border border-slate-200 rounded-lg mt-0.5 focus:outline-hidden focus:border-[#008CFF]"
                  />
                </div>
              )}
              <div className={canDiscount ? '' : 'col-span-2'}>
                <label className="text-[10px] font-bold uppercase tracking-wide text-slate-500 block">
                  Add. Charge (৳)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  value={additionalChargeInput}
                  onChange={(e) => setAdditionalChargeInput(e.target.value)}
                  placeholder="0"
                  className="w-full h-8 px-2.5 text-xs font-bold bg-white border border-slate-200 rounded-lg mt-0.5 focus:outline-hidden focus:border-[#008CFF]"
                />
              </div>
            </div>

            {/* Active EMI 1-line summary when configured */}
            {emiConfigured && grandTotal > 0 && (
              <div className="px-2.5 py-1.5 rounded-lg bg-[#EFF7FF] border border-[#008CFF]/30 flex items-center justify-between text-[11px]">
                <span className="font-bold text-[#002B5B]">
                  EMI ({emiTenureMonths} Mo) · Down: ৳{wizardDownPayment.toLocaleString()}
                </span>
                <span className="font-black text-[#008CFF]">
                  ৳{wizardMonthlyInstallment.toLocaleString()}/mo
                </span>
              </div>
            )}

            {/* Totals Breakdown */}
            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-bold text-slate-800">৳{subtotal.toLocaleString()}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="font-bold">-৳{discountAmount.toLocaleString()}</span>
                </div>
              )}
              {additionalCharge > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Additional Charge</span>
                  <span className="font-bold">+৳{additionalCharge.toLocaleString()}</span>
                </div>
              )}
              <div className="flex items-center justify-between pt-1.5 border-t border-slate-200">
                <span className="text-sm font-black text-[#002B5B]">Grand Total</span>
                <span className="text-lg font-black text-[#008CFF]">
                  ৳{grandTotal.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Prominent Proceed to Payment CTA */}
            <button
              type="button"
              onClick={() => handleOpenCheckout(false)}
              disabled={cart.length === 0}
              className="w-full h-10 rounded-xl bg-[#008CFF] hover:bg-[#0267C1] disabled:bg-slate-300 text-white font-black text-[13px] flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition"
            >
              <CreditCard className="w-4 h-4" />
              <span>Proceed to Payment · ৳{grandTotal.toLocaleString()}</span>
            </button>
          </div>
        </aside>
      </div>

      {/* MOBILE STICKY COLLAPSIBLE CART & BILLING SUMMARY BAR (<1024px — Preserved) */}
      <div
        className="lg:hidden fixed left-0 right-0 z-30 bg-white border-t border-slate-200 shadow-[0_-6px_24px_rgba(15,23,42,0.12)]"
        style={{ bottom: 'calc(56px + env(safe-area-inset-bottom, 0px))' }}
        aria-label="Mobile Sticky Billing Summary"
      >
        {cartExpanded && (
          <div className="max-h-[48vh] overflow-y-auto border-b border-slate-200 bg-slate-50/90 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-900">
                Cart Items ({totalItemsCount})
              </span>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCart([]);
                    setCartExpanded(false);
                  }}
                  className="text-[11px] font-bold text-red-600"
                >
                  Clear Cart
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">Cart is empty.</p>
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
                {cart.map(({ product, quantity }) => (
                  <div key={product.id} className="p-2 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 truncate">{product.name}</p>
                      <p className="text-[11px] text-slate-500">
                        ৳{product.sellingPrice.toLocaleString()} × {quantity} ={' '}
                        <strong className="text-slate-900">
                          ৳{(product.sellingPrice * quantity).toLocaleString()}
                        </strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateCartQty(product.id, quantity - 1)}
                        className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center app-tap"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={product.stock}
                        value={quantity}
                        onChange={(e) => updateCartQty(product.id, parseInt(e.target.value, 10) || 1)}
                        className="w-10 !min-h-[28px] h-7 text-center text-xs font-bold border border-slate-200 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => updateCartQty(product.id, quantity + 1)}
                        disabled={quantity >= product.stock}
                        className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center disabled:opacity-40 app-tap"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromCart(product.id)}
                        className="w-7 h-7 rounded-lg text-red-500 flex items-center justify-center app-tap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {cart.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {canDiscount && (
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Discount (৳)</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      value={discountInput}
                      onChange={(e) => setDiscountInput(e.target.value)}
                      placeholder="0"
                      className="w-full h-9 !min-h-[36px] px-2.5 text-xs font-bold bg-white border border-slate-200 rounded-lg mt-0.5"
                    />
                  </div>
                )}
                <div className={canDiscount ? '' : 'col-span-2'}>
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Add. Charge (৳)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    value={additionalChargeInput}
                    onChange={(e) => setAdditionalChargeInput(e.target.value)}
                    placeholder="0"
                    className="w-full h-9 !min-h-[36px] px-2.5 text-xs font-bold bg-white border border-slate-200 rounded-lg mt-0.5"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        <div className="px-3 py-2 flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => setCartExpanded(!cartExpanded)}
            className="flex items-center gap-2 text-left min-w-0 flex-1 app-tap"
          >
            <div className="relative w-9 h-9 rounded-xl bg-[#EFF7FF] text-[#008CFF] flex items-center justify-center shrink-0">
              <ShoppingCart className="w-4 h-4" />
              {totalItemsCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-[#008CFF] text-white text-[10px] font-black rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center">
                  {totalItemsCount}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500 uppercase">
                <span>Total</span>
                {discountAmount > 0 && (
                  <span className="text-emerald-600">(-৳{discountAmount})</span>
                )}
                {cartExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
              </div>
              <div className="text-base font-black text-slate-950 leading-none truncate">
                ৳{grandTotal.toLocaleString()}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleOpenCheckout(false)}
            disabled={cart.length === 0}
            className="h-10 px-4 rounded-xl bg-[#008CFF] hover:bg-[#0267C1] disabled:bg-slate-300 text-white font-black text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition shrink-0 app-tap"
          >
            <CreditCard className="w-4 h-4" />
            <span>Proceed to Payment</span>
          </button>
        </div>
      </div>

      {/* QUICK ADD NEW CUSTOMER MODAL */}
      {newCustomerModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveNewCustomerInline}
            className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#008CFF]" />
                <h3 className="text-sm font-black text-[#002B5B]">Add New Customer</h3>
              </div>
              <button
                type="button"
                onClick={() => setNewCustomerModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1">
                  Customer Full Name *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  placeholder="e.g. Md. Rakibul Islam"
                  className="w-full h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-[#008CFF]"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  required
                  value={newCustomerPhone}
                  onChange={(e) => setNewCustomerPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-[#008CFF]"
                />
              </div>
              <p className="text-[11px] text-slate-500">
                Customer profile will be linked automatically when the sale is completed.
              </p>
            </div>
            <div className="px-4 py-3 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewCustomerModalOpen(false)}
                className="h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-8 px-4 rounded-lg bg-[#008CFF] hover:bg-[#0267C1] text-white text-xs font-bold shadow-2xs"
              >
                Use Customer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* LAPTOP EMI WIZARD MODAL */}
      {emiWizardOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-4 py-3 border-b border-slate-100 bg-[#002B5B] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Laptop className="w-4 h-4 text-[#60A5FA]" />
                <div>
                  <h3 className="text-sm font-black leading-tight">Laptop EMI Wizard</h3>
                  <p className="text-[11px] text-slate-300">
                    Configure down payment, installment tenure &amp; serial number
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEmiWizardOpen(false)}
                className="p-1 rounded-lg text-slate-300 hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3.5">
              {cart.length === 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Add a laptop or product to the cart first to calculate exact EMI installments, or pre-configure your EMI terms below.
                  </span>
                </div>
              )}

              {/* Down Payment */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 block">
                  Down Payment (৳)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={grandTotal || undefined}
                    value={emiDownPaymentInput !== '' ? emiDownPaymentInput : String(wizardDownPayment)}
                    onChange={(e) => setEmiDownPaymentInput(e.target.value)}
                    className="flex-1 h-9 px-3 text-sm font-black text-[#002B5B] bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-[#008CFF]"
                  />
                  <div className="flex items-center gap-1">
                    {[20, 30, 40, 50].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => {
                          setEmiDownPaymentPct(pct);
                          setEmiDownPaymentInput('');
                        }}
                        className={`h-9 px-2 rounded-lg text-[11px] font-bold border transition ${
                          emiDownPaymentInput === '' && emiDownPaymentPct === pct
                            ? 'bg-[#008CFF] text-white border-[#008CFF]'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Tenure Selector */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 block">
                  Installment Tenure
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[3, 6, 9, 12].map((months) => (
                    <button
                      key={months}
                      type="button"
                      onClick={() => setEmiTenureMonths(months)}
                      className={`h-9 rounded-lg text-xs font-bold border transition ${
                        emiTenureMonths === months
                          ? 'bg-[#008CFF] text-white border-[#008CFF] shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {months} Months
                    </button>
                  ))}
                </div>
              </div>

              {/* Serial Number */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                  <Hash className="w-3 h-3 text-[#008CFF]" />
                  Device Serial Number / IMEI (Optional)
                </label>
                <input
                  type="text"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  placeholder="Enter laptop serial number or IMEI..."
                  className="w-full h-9 px-3 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-[#008CFF]"
                />
              </div>

              {/* Live EMI Breakdown Summary */}
              <div className="p-3 rounded-xl bg-[#002B5B] text-white grid grid-cols-3 gap-2 text-center">
                <div>
                  <span className="text-[10px] text-slate-300 uppercase block">Total Price</span>
                  <span className="text-sm font-black">৳{grandTotal.toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-300 uppercase block">Financed</span>
                  <span className="text-sm font-black text-amber-300">
                    ৳{wizardFinancedAmount.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-300 uppercase block">Monthly ({emiTenureMonths}×)</span>
                  <span className="text-sm font-black text-[#60A5FA]">
                    ৳{wizardMonthlyInstallment.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            <div className="px-4 py-3 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-2">
              <Link
                href="/admin/emi"
                className="text-xs font-bold text-[#008CFF] hover:underline"
              >
                Manage All EMI Accounts →
              </Link>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleApplyEmiWizard(false)}
                  className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[#002B5B] text-xs font-bold"
                >
                  Apply to Bill
                </button>
                <button
                  type="button"
                  disabled={cart.length === 0}
                  onClick={() => handleApplyEmiWizard(true)}
                  className="h-9 px-3.5 rounded-lg bg-[#008CFF] hover:bg-[#0267C1] disabled:bg-slate-300 text-white text-xs font-bold shadow-2xs"
                >
                  Proceed to EMI Checkout
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PAYMENT & CUSTOMER CHECKOUT MODAL / MOBILE BOTTOM SHEET */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleConfirmPayment}
            className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="text-sm font-black text-[#002B5B]">Payment &amp; Checkout</h3>
                <p className="text-[11px] text-slate-500">
                  {totalItemsCount} items · Grand Total:{' '}
                  <strong className="text-[#008CFF]">৳{grandTotal.toLocaleString()}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1 space-y-4">
              {errorMsg && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Customer Selection */}
              <div className="space-y-2">
                <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block">
                  Customer
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'WALK_IN', label: 'Walk-in', icon: User },
                    { id: 'EXISTING', label: 'Existing', icon: Search },
                    { id: 'NEW', label: 'New Customer', icon: UserPlus },
                  ].map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCustomerMode(id as any)}
                      className={`h-9 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 border transition app-tap ${
                        customerMode === id
                          ? 'bg-[#002B5B] text-white border-[#002B5B]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span className="truncate">{label}</span>
                    </button>
                  ))}
                </div>

                {customerMode === 'EXISTING' && (
                  <div className="space-y-1.5">
                    <input
                      type="search"
                      value={customerQuery}
                      onChange={(e) => setCustomerQuery(e.target.value)}
                      placeholder="Search customer by name or phone..."
                      className="w-full h-10 px-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#008CFF]"
                    />
                    {selectedCustomer && (
                      <div className="p-2 rounded-xl bg-[#EFF7FF] border border-[#008CFF]/30 flex items-center justify-between text-xs">
                        <div>
                          <strong className="text-[#002B5B]">{selectedCustomer.name}</strong>
                          <span className="text-[#008CFF] ml-2">{selectedCustomer.phone}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedCustomer(null)}
                          className="text-[#008CFF]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                    {!selectedCustomer && customerResults.length > 0 && (
                      <div className="max-h-32 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                        {customerResults.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setSelectedCustomer(c)}
                            className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 flex items-center justify-between"
                          >
                            <span className="font-bold text-slate-900">{c.name}</span>
                            <span className="text-slate-500">{c.phone}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {customerMode === 'NEW' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={newCustomerName}
                      onChange={(e) => setNewCustomerName(e.target.value)}
                      placeholder="Customer full name *"
                      className="w-full h-10 px-3 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white"
                    />
                    <input
                      type="tel"
                      inputMode="tel"
                      required
                      value={newCustomerPhone}
                      onChange={(e) => setNewCustomerPhone(e.target.value)}
                      placeholder="Phone number (017...) *"
                      className="w-full h-10 px-3 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white"
                    />
                  </div>
                )}
              </div>

              {/* Payment Method Grid */}
              <div className="space-y-2">
                <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block">
                  Payment Method
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {PAYMENT_METHODS.map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setPaymentMethod(id);
                        if (id === 'EMI') {
                          setAmountReceivedInput(String(wizardDownPayment || Math.round(grandTotal * 0.3)));
                        } else if (id !== 'MIXED') {
                          setAmountReceivedInput(String(grandTotal));
                        }
                      }}
                      className={`py-2 px-1.5 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-1 transition app-tap ${
                        paymentMethod === id
                          ? 'bg-[#008CFF] text-white border-[#008CFF] shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span className="truncate">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Mixed Payment Splits */}
              {paymentMethod === 'MIXED' ? (
                <div className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-700 uppercase">Payment Splits</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPaymentSplits((prev) => [...prev, { method: 'NAGAD', amount: '', trxId: '' }])
                      }
                      className="text-[11px] font-bold text-[#008CFF]"
                    >
                      + Add Split
                    </button>
                  </div>
                  {paymentSplits.map((split, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                      <select
                        value={split.method}
                        onChange={(e) =>
                          setPaymentSplits((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, method: e.target.value } : s))
                          )
                        }
                        className="col-span-4 h-9 px-2 text-xs font-bold bg-white border border-slate-200 rounded-lg"
                      >
                        <option value="CASH">Cash</option>
                        <option value="BKASH">bKash</option>
                        <option value="NAGAD">Nagad</option>
                        <option value="ROCKET">Rocket</option>
                        <option value="CARD">Card</option>
                        <option value="BANK_TRANSFER">Bank</option>
                      </select>
                      <input
                        type="number"
                        inputMode="decimal"
                        placeholder="Amount ৳"
                        value={split.amount}
                        onChange={(e) =>
                          setPaymentSplits((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, amount: e.target.value } : s))
                          )
                        }
                        className="col-span-4 h-9 px-2 text-xs font-bold bg-white border border-slate-200 rounded-lg"
                      />
                      <input
                        type="text"
                        placeholder="Ref / Trx"
                        value={split.trxId}
                        onChange={(e) =>
                          setPaymentSplits((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, trxId: e.target.value } : s))
                          )
                        }
                        className="col-span-3 h-9 px-2 text-xs bg-white border border-slate-200 rounded-lg"
                      />
                      <button
                        type="button"
                        disabled={paymentSplits.length <= 2}
                        onClick={() =>
                          setPaymentSplits((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="col-span-1 text-red-500 disabled:opacity-30 flex justify-center"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 uppercase">
                      {paymentMethod === 'EMI' ? 'Down Payment Received (৳)' : 'Amount Received (৳)'}
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      value={amountReceivedInput}
                      onChange={(e) => setAmountReceivedInput(e.target.value)}
                      className="w-full h-11 px-3 text-base font-black text-slate-950 bg-slate-50 border border-slate-300 rounded-xl mt-1 focus:bg-white focus:border-[#008CFF]"
                    />
                    {paymentMethod === 'CASH' && (
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {[grandTotal, Math.ceil(grandTotal / 500) * 500, Math.ceil(grandTotal / 1000) * 1000].map(
                          (val, idx) => (
                            <button
                              key={`${val}-${idx}`}
                              type="button"
                              onClick={() => setAmountReceivedInput(String(val))}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700"
                            >
                              {idx === 0 ? `Exact ৳${val.toLocaleString()}` : `৳${val.toLocaleString()}`}
                            </button>
                          )
                        )}
                      </div>
                    )}
                  </div>

                  {paymentMethod === 'EMI' && (
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 uppercase">EMI Tenure</label>
                      <div className="grid grid-cols-4 gap-1.5 mt-1">
                        {[3, 6, 9, 12].map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setEmiTenureMonths(m)}
                            className={`h-9 rounded-lg text-xs font-bold border ${
                              emiTenureMonths === m
                                ? 'bg-[#008CFF] text-white border-[#008CFF]'
                                : 'bg-white text-slate-700 border-slate-200'
                            }`}
                          >
                            {m} Mo
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {paymentMethod !== 'CASH' && (
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 uppercase">
                        Transaction Reference / TrxID
                      </label>
                      <input
                        type="text"
                        value={transactionRef}
                        onChange={(e) => setTransactionRef(e.target.value)}
                        placeholder="e.g. bKash TrxID / Card Slip #"
                        className="w-full h-10 px-3 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl mt-1 focus:bg-white"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Optional Serial Number + Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  placeholder="Serial / IMEI # (optional)"
                  className="w-full h-10 px-3 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl focus:bg-white"
                />
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional bill notes..."
                  className="w-full h-10 px-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white"
                />
              </div>

              {/* Live Payment Summary Box */}
              <div className="p-3 rounded-xl bg-[#002B5B] text-white grid grid-cols-3 gap-2 text-center">
                <div>
                  <span className="text-[10px] text-slate-300 uppercase block">Payable</span>
                  <span className="text-sm font-black">৳{grandTotal.toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-300 uppercase block">Received</span>
                  <span className="text-sm font-black text-emerald-400">
                    ৳{effectiveReceived.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-300 uppercase block">
                    {remainingBalance > 0 ? 'Balance Due' : 'Change'}
                  </span>
                  <span
                    className={`text-sm font-black ${
                      remainingBalance > 0 ? 'text-amber-300' : 'text-[#60A5FA]'
                    }`}
                  >
                    ৳{(remainingBalance > 0 ? remainingBalance : changeAmount).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            {/* Sticky Confirm Button */}
            <div className="p-3 border-t border-slate-200 bg-slate-50 pb-safe">
              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-xl bg-[#008CFF] hover:bg-[#0267C1] disabled:opacity-50 text-white font-black text-sm flex items-center justify-center gap-2 shadow-sm app-tap"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processing Sale...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Confirm Payment &amp; Generate Invoice</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Camera Barcode Scanner */}
      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={handleBarcodeMatch}
        title="POS Barcode Scanner"
      />

      {/* Official NEED ELECTRO Invoice Modal */}
      <OfficialInvoiceModal
        invoice={generatedInvoice}
        onClose={() => resetForNewSale()}
        onNewSale={resetForNewSale}
      />
    </div>
  );
}
