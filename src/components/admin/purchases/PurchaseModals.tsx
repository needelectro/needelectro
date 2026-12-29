'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  CreditCard,
  Building2,
  Package,
  BookOpen,
  History,
  Plus,
  Trash2,
} from 'lucide-react';

export const PAYMENT_METHOD_OPTIONS = [
  { value: 'CASH', label: 'Cash' },
  { value: 'BKASH', label: 'bKash' },
  { value: 'NAGAD', label: 'Nagad' },
  { value: 'ROCKET', label: 'Rocket' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'CARD', label: 'Card' },
  { value: 'MIXED', label: 'Mixed Payment' },
  { value: 'OTHER', label: 'Other' },
] as const;

export function createClientKey(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 12)
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export async function safeJson(res: Response): Promise<Record<string, any> | null> {
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) return null;
  try {
    return (await res.json()) as Record<string, any>;
  } catch {
    return null;
  }
}

export function NewSupplierModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (supplier: any) => void;
}) {
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      setError('Supplier name and phone are required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/admin/suppliers', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          companyName: companyName.trim() || undefined,
          contactPerson: contactPerson.trim() || undefined,
          phone: phone.trim(),
          email: email.trim() || undefined,
          address: address.trim() || undefined,
          openingBalance: Number(openingBalance || 0),
        }),
      });
      const data = await safeJson(res);
      if (!res.ok || !data?.success) {
        setError(data?.error || `Failed to create supplier (HTTP ${res.status}).`);
        return;
      }
      onCreated(data.supplier);
      setName('');
      setCompanyName('');
      setContactPerson('');
      setPhone('');
      setEmail('');
      setAddress('');
      setOpeningBalance('0');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Network error creating supplier.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-brand-600" />
            Add New Supplier
          </h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3 overflow-y-auto">
          {error && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Supplier Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Global Tech Traders"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Phone *</label>
              <input
                type="tel"
                inputMode="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Company Name</label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Optional company title"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Contact Person</label>
              <input
                type="text"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="Representative name"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="supplier@example.com"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Opening Due (৳)</label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:border-brand-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Market / Road / District"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-brand-500"
            />
          </div>

          <div className="pt-2 flex gap-2 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Create Supplier
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function QuickProductModal({
  open,
  categories,
  onClose,
  onCreated,
}: {
  open: boolean;
  categories: Array<{ id: string; name: string }>;
  onClose: () => void;
  onCreated: (product: any) => void;
}) {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [price, setPrice] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && !categoryId && categories.length > 0) {
      setCategoryId(categories[0].id);
    }
  }, [open, categoryId, categories]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !price || !categoryId) {
      setError('Product name, category, and selling price are required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/products', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          sku: sku.trim() || undefined,
          categoryId,
          price: Number(price),
          stock: 0,
          shortDescription: `${name.trim()} — available at NEED ELECTRO.`,
          description: `${name.trim()} added via Purchase Inflow.`,
          images: '/brand/needelectro-icon.png',
        }),
      });
      const data = await safeJson(res);
      if (!res.ok || !data?.product) {
        setError(data?.error || `Failed to create product (HTTP ${res.status}).`);
        return;
      }
      onCreated(data.product);
      setName('');
      setSku('');
      setPrice('');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Network error creating product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <Package className="w-4 h-4 text-brand-600" />
            Quick Create Product (Stock starts at 0)
          </h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          {error && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Product Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. TP-Link Archer C6 Router"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-brand-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">SKU (auto if blank)</label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="NE-XXXX"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Selling Price (৳) *</label>
              <input
                type="number"
                inputMode="decimal"
                required
                min="1"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="3500"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:border-brand-500"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Category *</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:border-brand-500"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <p className="text-[11px] text-slate-500">
            Created with 0 stock — stock increases automatically when you confirm this purchase.
          </p>
          <div className="pt-1 flex gap-2 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Create &amp; Add
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function RecordPaymentModal({
  purchase,
  onClose,
  onSuccess,
}: {
  purchase: any | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [splits, setSplits] = useState<Array<{ method: string; amount: string; reference: string }>>([
    { method: 'CASH', amount: '', reference: '' },
    { method: 'BKASH', amount: '', reference: '' },
  ]);
  const [paymentReference, setPaymentReference] = useState('');
  const [notes, setNotes] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (purchase) {
      setAmount(String(purchase.dueAmount || 0));
      setPaymentMethod('CASH');
      setPaymentReference('');
      setNotes('');
      setError(null);
      setIdempotencyKey(createClientKey(`ppay-${purchase.id.slice(-6)}`));
    }
  }, [purchase]);

  if (!purchase) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!numericAmount || numericAmount <= 0) {
      setError('Enter a valid positive payment amount.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload: any = {
        amount: numericAmount,
        paymentMethod,
        paymentReference: paymentReference.trim() || undefined,
        notes: notes.trim() || undefined,
        idempotencyKey,
      };
      if (paymentMethod === 'MIXED') {
        payload.paymentSplits = splits
          .filter((s) => Number(s.amount) > 0)
          .map((s) => ({
            method: s.method,
            amount: Number(s.amount),
            reference: s.reference.trim() || undefined,
          }));
      }

      const res = await fetch(`/api/v1/admin/purchases/${purchase.id}/payments`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await safeJson(res);
      if (!res.ok || !data?.success) {
        setError(data?.error || `Payment failed (HTTP ${res.status}).`);
        return;
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Network error recording payment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-600" />
              Record Supplier Payment
            </h3>
            <p className="text-[11px] text-slate-500">
              {purchase.purchaseNumber} &bull; {purchase.supplier?.name}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3 overflow-y-auto">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
            <div>
              <span className="text-slate-500 block text-[10px] font-bold uppercase">Remaining Due</span>
              <span className="text-lg font-black text-red-600">
                ৳{Number(purchase.dueAmount || 0).toLocaleString()}
              </span>
            </div>
            <div className="text-right">
              <span className="text-slate-500 block text-[10px] font-bold uppercase">Total / Paid</span>
              <span className="font-bold text-slate-800">
                ৳{Number(purchase.totalAmount || 0).toLocaleString()} / ৳{Number(purchase.paidAmount || 0).toLocaleString()}
              </span>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-[11px] text-blue-900 font-medium">
            Recording a payment updates Supplier Ledger &amp; Accounts Payable only — inventory stock is never modified.
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Amount (৳) *</label>
              <input
                type="number"
                inputMode="decimal"
                required
                min="0.01"
                max={purchase.dueAmount}
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Payment Method *</label>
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
          </div>

          {paymentMethod === 'MIXED' && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-700">Mixed Payment Splits</span>
                <button
                  type="button"
                  onClick={() => setSplits([...splits, { method: 'BANK_TRANSFER', amount: '', reference: '' }])}
                  className="text-[11px] font-bold text-brand-600 inline-flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Add Split
                </button>
              </div>
              {splits.map((sp, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                  <select
                    value={sp.method}
                    onChange={(e) => {
                      const next = [...splits];
                      next[idx].method = e.target.value;
                      setSplits(next);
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
                    min="0"
                    step="0.01"
                    placeholder="Amount"
                    value={sp.amount}
                    onChange={(e) => {
                      const next = [...splits];
                      next[idx].amount = e.target.value;
                      setSplits(next);
                    }}
                    className="col-span-5 h-9 px-2 rounded-lg border border-slate-200 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setSplits(splits.filter((_, i) => i !== idx))}
                    disabled={splits.length <= 2}
                    className="col-span-2 h-9 rounded-lg border border-slate-200 flex items-center justify-center text-red-500 disabled:opacity-30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Payment Reference / TrxID</label>
            <input
              type="text"
              value={paymentReference}
              onChange={(e) => setPaymentReference(e.target.value)}
              placeholder="e.g. bKash TrxID / Cheque / Bank Ref"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional payment note"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="pt-1 flex gap-2 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Post Payment
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function CancelPurchaseModal({
  purchase,
  onClose,
  onSuccess,
}: {
  purchase: any | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (purchase) {
      setReason('');
      setError(null);
    }
  }, [purchase]);

  if (!purchase) return null;

  const isConfirmed = purchase.status === 'CONFIRMED';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 3) {
      setError('Please enter a cancellation/reversal reason (at least 3 characters).');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/admin/purchases/${purchase.id}/cancel`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      const data = await safeJson(res);
      if (!res.ok || !data?.success) {
        setError(data?.error || `Cancellation failed (HTTP ${res.status}).`);
        return;
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Network error cancelling purchase.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-2xl border border-red-200 overflow-hidden">
        <div className="px-4 py-3.5 bg-red-600 text-white flex items-center justify-between">
          <h3 className="text-sm font-black flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            {isConfirmed ? 'Controlled Purchase Reversal' : 'Cancel Purchase Draft'}
          </h3>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-white/15">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          <p className="text-xs text-slate-700 leading-relaxed">
            {isConfirmed ? (
              <>
                Reversing confirmed purchase <strong className="font-mono">{purchase.purchaseNumber}</strong> will post immutable reversing stock movements in <strong>{purchase.warehouse?.name}</strong>, reverse supplier ledger payable balances, and post a balanced reversing accounting entry. Historical records are preserved.
              </>
            ) : (
              <>
                Cancelling <strong className="font-mono">{purchase.purchaseNumber}</strong> marks it as cancelled. No stock or accounting entries were applied.
              </>
            )}
          </p>

          {error && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Reason for Reversal / Cancellation *</label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Supplier returned defective batch / Wrong invoice entered"
              className="w-full p-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-red-500"
            />
          </div>

          <div className="pt-1 flex gap-2 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
            >
              Keep Purchase
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isConfirmed ? 'Confirm Reversal' : 'Cancel Purchase'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function PurchaseDetailModal({
  purchaseId,
  onClose,
}: {
  purchaseId: string | null;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!purchaseId) return;
    let active = true;
    setLoading(true);
    setError(null);
    fetch(`/api/v1/admin/purchases/${purchaseId}`, { credentials: 'include' })
      .then(async (res) => {
        const data = await safeJson(res);
        if (!active) return;
        if (!res.ok || !data?.success) {
          setError(data?.error || `Failed to load detail (HTTP ${res.status}).`);
          return;
        }
        setDetail(data);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Network error.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [purchaseId]);

  if (!purchaseId) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-4xl rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-sm font-black">
              {detail?.purchase?.purchaseNumber || 'Purchase Details'}
            </h3>
            <p className="text-[11px] text-slate-300">
              Complete Purchase Invoice, Stock Movements &amp; Double-Entry Journal
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
          {loading && (
            <div className="py-12 flex items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-brand-600" />
              Loading audit trail...
            </div>
          )}
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold">
              {error}
            </div>
          )}
          {!loading && detail?.purchase && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Supplier</div>
                  <div className="font-bold text-slate-900 mt-0.5">{detail.purchase.supplier?.name}</div>
                  <div className="text-[11px] text-slate-500">{detail.purchase.supplier?.phone}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Warehouse</div>
                  <div className="font-bold text-slate-900 mt-0.5">{detail.purchase.warehouse?.name}</div>
                  <div className="text-[11px] text-slate-500">{detail.purchase.branch?.name || 'Main Branch'}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Status / Payment</div>
                  <div className="font-black text-slate-900 mt-0.5">{detail.purchase.status}</div>
                  <div className="text-[11px] text-slate-600">{detail.purchase.paymentStatus}</div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-[10px] font-bold text-emerald-700 uppercase">Total / Paid / Due</div>
                  <div className="font-black text-emerald-950 mt-0.5">
                    ৳{Number(detail.purchase.totalAmount).toLocaleString()}
                  </div>
                  <div className="text-[11px] text-emerald-800">
                    Paid ৳{Number(detail.purchase.paidAmount).toLocaleString()} &bull; Due ৳{Number(detail.purchase.dueAmount).toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Items */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 font-extrabold text-slate-800">
                  Purchased Items ({detail.purchase.items.length})
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50/70 text-[10px] uppercase text-slate-500 border-b border-slate-100">
                      <tr>
                        <th className="px-3 py-2">Product / SKU</th>
                        <th className="px-3 py-2 text-right">Qty</th>
                        <th className="px-3 py-2 text-right">Received</th>
                        <th className="px-3 py-2 text-right">Unit Cost</th>
                        <th className="px-3 py-2 text-right">Discount</th>
                        <th className="px-3 py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {detail.purchase.items.map((it: any) => (
                        <tr key={it.id}>
                          <td className="px-3 py-2">
                            <div className="font-bold text-slate-900">{it.productName}</div>
                            <div className="text-[10px] font-mono text-slate-500">
                              {it.sku} {it.barcode ? `• ${it.barcode}` : ''}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-bold">{it.quantity}</td>
                          <td className="px-3 py-2 text-right font-mono text-emerald-700 font-bold">{it.receivedQty}</td>
                          <td className="px-3 py-2 text-right font-mono">৳{Number(it.unitCost).toLocaleString()}</td>
                          <td className="px-3 py-2 text-right font-mono text-slate-500">৳{Number(it.discount).toLocaleString()}</td>
                          <td className="px-3 py-2 text-right font-mono font-black">৳{Number(it.totalCost).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Stock Movements */}
              {detail.stockMovements?.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 font-extrabold text-slate-800 flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-brand-600" />
                    Inventory Stock Movements ({detail.stockMovements.length})
                  </div>
                  <div className="divide-y divide-slate-100">
                    {detail.stockMovements.map((m: any) => (
                      <div key={m.id} className="px-3.5 py-2 flex items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-slate-900">{m.product?.name}</span>{' '}
                          <span className="text-[10px] font-mono text-slate-500">({m.warehouse?.name})</span>
                          <div className="text-[11px] text-slate-500">{m.reason} &bull; {m.notes}</div>
                        </div>
                        <div className="text-right font-mono shrink-0">
                          <span className={m.changeQty >= 0 ? 'text-emerald-700 font-black' : 'text-red-700 font-black'}>
                            {m.changeQty >= 0 ? `+${m.changeQty}` : m.changeQty}
                          </span>
                          <div className="text-[10px] text-slate-400">
                            {m.previousStock} &rarr; {m.newStock}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Double-Entry Accounting Entries */}
              {detail.accountingEntries?.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 font-extrabold text-slate-800 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                    Double-Entry Accounting Journal ({detail.accountingEntries.length})
                  </div>
                  <div className="divide-y divide-slate-100">
                    {detail.accountingEntries.map((ae: any) => (
                      <div key={ae.id} className="p-3 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-slate-900">
                            {ae.journalNumber} &bull; {ae.sourceType}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {new Date(ae.entryDate).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600">{ae.description}</p>
                        <div className="bg-slate-50 rounded-lg p-2 space-y-1 font-mono text-[11px]">
                          {(ae.lines || []).map((line: any, i: number) => (
                            <div key={i} className="flex justify-between">
                              <span className="text-slate-800">{line.account}</span>
                              <span>
                                {line.debit > 0 && (
                                  <span className="text-indigo-700 font-bold">DR ৳{Number(line.debit).toLocaleString()}</span>
                                )}
                                {line.credit > 0 && (
                                  <span className="text-emerald-700 font-bold">CR ৳{Number(line.credit).toLocaleString()}</span>
                                )}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
