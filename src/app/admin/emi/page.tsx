'use client';

import React, { useState, useEffect } from 'react';
import {
  CalendarCheck, Search, RefreshCw, CheckCircle2, X, Phone, CreditCard
} from 'lucide-react';

export default function AdminEmiPage() {
  const [accounts, setAccounts] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Installment Collection Modal
  const [selectedAccount, setSelectedAccount] = useState<any | null>(null);
  const [showInstallmentModal, setShowInstallmentModal] = useState(false);
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const [trxId, setTrxId] = useState('');
  const [payMethod, setPayMethod] = useState('CASH');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    loadEmi();
  }, [statusFilter]);

  const loadEmi = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/admin/emi?status=${statusFilter}`);
      if (res.ok) {
        const data = await res.json();
        setAccounts(data.accounts || []);
        setStats(data.stats || null);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleRecordPayment = async (installment: any) => {
    if (recordingId) return;
    setRecordingId(installment.id);
    try {
      const res = await fetch('/api/v1/admin/emi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'PAY_INSTALLMENT',
          installmentId: installment.id,
          amount: installment.amount,
          transactionId: trxId.trim() || `${payMethod}-${Math.floor(100000 + Math.random() * 900000)}`,
          paymentMethod: payMethod,
        }),
      });

      if (res.ok) {
        setTrxId('');
        setToast(`Installment #${installment.installmentNo} collected (৳${installment.amount.toLocaleString()})`);
        setTimeout(() => setToast(null), 2500);
        await loadEmi();
        setSelectedAccount((prev: any) => {
          if (!prev) return null;
          return {
            ...prev,
            installments: prev.installments.map((i: any) =>
              i.id === installment.id
                ? { ...i, status: 'PAID', paidDate: new Date().toISOString(), paidAmount: installment.amount, paymentMethod: payMethod }
                : i
            ),
          };
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setRecordingId(null);
    }
  };

  const filteredAccounts = accounts.filter((a) =>
    a.accountNumber?.toLowerCase().includes(search.toLowerCase()) ||
    a.customer?.user?.name?.toLowerCase().includes(search.toLowerCase()) ||
    a.customer?.user?.phone?.includes(search) ||
    a.product?.name?.toLowerCase().includes(search.toLowerCase())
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
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-lg sm:text-xl font-black text-slate-950 flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-brand-500" />
            EMI Collections
          </h1>
          <p className="text-xs text-slate-500 hidden sm:block">
            Installment agreements, monthly collections, and due tracking in BDT (৳).
          </p>
        </div>
        <button
          onClick={loadEmi}
          className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition"
          title="Refresh EMI Data"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Compact 2-Column Mobile / 4-Column Desktop Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500">Active EMI</span>
          <div className="text-lg font-black text-slate-950 mt-0.5">{stats?.activeAccounts || 0}</div>
        </div>
        <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500">Total Financed</span>
          <div className="text-lg font-black text-slate-950 mt-0.5 truncate">৳{stats?.totalFinanced?.toLocaleString() || 0}</div>
        </div>
        <div className="bg-white p-3 rounded-xl border border-emerald-200 shadow-2xs">
          <span className="text-[11px] font-bold text-emerald-600">Collected</span>
          <div className="text-lg font-black text-emerald-700 mt-0.5 truncate">৳{stats?.totalCollected?.toLocaleString() || 0}</div>
        </div>
        <div className="bg-white p-3 rounded-xl border border-amber-200 shadow-2xs">
          <span className="text-[11px] font-bold text-amber-600">Outstanding</span>
          <div className="text-lg font-black text-amber-700 mt-0.5 truncate">৳{stats?.outstandingBalance?.toLocaleString() || 0}</div>
        </div>
      </div>

      {/* Search & Status Tabs */}
      <div className="bg-white p-2.5 sm:p-3 rounded-xl border border-slate-200/80 shadow-2xs space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search EMI #, customer, phone, product..."
            className="w-full h-10 pl-9 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-hidden focus:border-brand-500"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[11px]">
          {['ALL', 'ACTIVE', 'COMPLETED', 'DEFAULTED'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1.5 rounded-lg font-bold whitespace-nowrap transition ${
                statusFilter === st ? 'bg-slate-950 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* MOBILE EMI CARDS (<768px) */}
      <div className="md:hidden space-y-2.5">
        {loading ? (
          <div className="bg-white rounded-xl p-8 text-center text-xs text-slate-400">Loading EMI accounts...</div>
        ) : filteredAccounts.length === 0 ? (
          <div className="bg-white rounded-xl p-8 text-center text-xs text-slate-400">No EMI accounts found.</div>
        ) : (
          filteredAccounts.map((a) => {
            const paidCount = a.installments?.filter((i: any) => i.status === 'PAID').length || 0;
            const totalCount = a.installments?.length || a.tenureMonths || 1;
            const pct = Math.round((paidCount / totalCount) * 100);
            const phone = a.customer?.user?.phone;

            return (
              <div key={a.id} className="bg-white rounded-xl border border-slate-200 p-3 shadow-2xs space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] font-black text-brand-700">{a.accountNumber}</span>
                    <p className="text-[13px] font-bold text-slate-950 truncate">{a.customer?.user?.name || 'Customer'}</p>
                    <p className="text-[11px] text-slate-500 truncate">{a.product?.name}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className={`inline-block text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${a.status === 'ACTIVE' ? 'bg-brand-50 text-brand-700' : 'bg-emerald-50 text-emerald-700'}`}>
                      {a.status}
                    </span>
                    <p className="text-xs font-black text-slate-950 mt-1">৳{a.monthlyPayment?.toLocaleString()}/mo</p>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-bold text-slate-500">
                    <span>Paid {paidCount}/{totalCount} installments</span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pt-1">
                  {phone && (
                    <a
                      href={`tel:${phone}`}
                      className="h-9 px-3 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1"
                    >
                      <Phone className="w-3.5 h-3.5" /> Call
                    </a>
                  )}
                  <button
                    onClick={() => { setSelectedAccount(a); setShowInstallmentModal(true); }}
                    className="flex-1 h-9 rounded-lg bg-brand-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 app-tap"
                  >
                    <CreditCard className="w-3.5 h-3.5" /> Collect Installment
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* DESKTOP TABLE (>=768px — Preserved) */}
      <div className="hidden md:block bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-xs">Loading EMI accounts...</div>
        ) : filteredAccounts.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs">No EMI accounts found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-black tracking-wider text-[10px] border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Account #</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Financed Product</th>
                  <th className="py-3 px-4">Down Payment</th>
                  <th className="py-3 px-4">Financed Amount</th>
                  <th className="py-3 px-4 text-center">Tenure</th>
                  <th className="py-3 px-4">Monthly Due</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Schedule</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filteredAccounts.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3 px-4 font-mono font-black text-slate-900">{a.accountNumber}</td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{a.customer?.user?.name || 'Customer'}</div>
                      <div className="text-[11px] text-slate-400">{a.customer?.user?.phone}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{a.product?.name}</div>
                      {a.serialNumber && <div className="text-[10px] text-slate-400">S/N: {a.serialNumber}</div>}
                    </td>
                    <td className="py-3 px-4 text-slate-600">৳{a.downPayment?.toLocaleString()}</td>
                    <td className="py-3 px-4 font-black text-slate-950">৳{a.financedAmount?.toLocaleString()}</td>
                    <td className="py-3 px-4 text-center font-bold text-brand-700">{a.tenureMonths} Months</td>
                    <td className="py-3 px-4 font-black text-slate-900">৳{a.monthlyPayment?.toLocaleString()}</td>
                    <td className="py-3 px-4">
                      <span className={`inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${a.status === 'ACTIVE' ? 'bg-brand-50 text-brand-700' : 'bg-emerald-50 text-emerald-700'}`}>
                        {a.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => { setSelectedAccount(a); setShowInstallmentModal(true); }}
                        className="px-3 py-1.5 rounded-xl bg-brand-50 hover:bg-brand-100 font-bold text-brand-700 transition"
                      >
                        Collect ({a.installments?.filter((i: any) => i.status === 'PAID').length}/{a.installments?.length})
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MOBILE-FRIENDLY INSTALLMENT COLLECTION SHEET / MODAL */}
      {showInstallmentModal && selectedAccount && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl max-w-xl w-full shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div className="min-w-0">
                <span className="text-[10px] font-black uppercase text-brand-600">{selectedAccount.accountNumber}</span>
                <h3 className="font-black text-sm text-slate-950 truncate">{selectedAccount.product?.name}</h3>
                <p className="text-[11px] text-slate-500">
                  {selectedAccount.customer?.user?.name} ({selectedAccount.customer?.user?.phone})
                </p>
              </div>
              <button onClick={() => setShowInstallmentModal(false)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Payment Method & Trx Ref Controls */}
            <div className="px-4 py-2.5 bg-slate-50/70 border-b border-slate-100 grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 block mb-0.5">Payment Method</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white font-bold text-xs"
                >
                  <option value="CASH">Cash</option>
                  <option value="BKASH">bKash</option>
                  <option value="NAGAD">Nagad</option>
                  <option value="ROCKET">Rocket</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CARD">Card</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 block mb-0.5">Ref / Trx ID</label>
                <input
                  type="text"
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value)}
                  placeholder="Optional reference"
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                />
              </div>
            </div>

            {/* Installment Rows */}
            <div className="p-4 overflow-y-auto flex-1 space-y-2 pb-safe">
              {selectedAccount.installments?.map((inst: any) => {
                const isPaid = inst.status === 'PAID';
                return (
                  <div
                    key={inst.id}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                      isPaid ? 'bg-emerald-50/50 border-emerald-200' : 'bg-white border-slate-200'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-black text-slate-900">
                        Installment #{inst.installmentNo} · ৳{inst.amount?.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Due: {new Date(inst.dueDate).toLocaleDateString('en-GB')}
                        {isPaid && inst.paidDate && ` · Paid ${new Date(inst.paidDate).toLocaleDateString('en-GB')}`}
                      </p>
                    </div>
                    {isPaid ? (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase">
                        PAID
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRecordPayment(inst)}
                        disabled={recordingId === inst.id}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 app-tap"
                      >
                        {recordingId === inst.id ? 'Saving...' : 'Collect'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
