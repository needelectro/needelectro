"use client";

import React, { useState, useEffect } from "react";
import {
  CreditCard,
  Search,
  RefreshCw,
  Plus,
  X,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

interface Transaction {
  id: string;
  type: string;
  direction?: "IN" | "OUT";
  referenceNumber: string;
  customerName: string;
  customerPhone: string;
  amount: number;
  paymentMethod: string;
  paymentStatus: string;
  transactionRef?: string | null;
  notes?: string;
  date: string;
}

export default function PaymentsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [methodFilter, setMethodFilter] = useState("ALL");
  const [directionFilter, setDirectionFilter] = useState<"ALL" | "IN" | "OUT">("ALL");

  // Record Payment / Income / Expense Modal
  const [showRecordModal, setShowRecordModal] = useState(false);
  const [entryType, setEntryType] = useState<"INCOME" | "EXPENSE" | "CUSTOMER_PAYMENT" | "SUPPLIER_PAYMENT">("EXPENSE");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [partyName, setPartyName] = useState("");
  const [partyPhone, setPartyPhone] = useState("");
  const [transactionRef, setTransactionRef] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const fetchPayments = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/admin/payments");
      if (res.ok) {
        const data = await res.json();
        setTransactions(data.transactions || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("action") === "new") {
        setShowRecordModal(true);
      }
    }
  }, []);

  const handleRecordEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/admin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryType,
          amount: Number(amount),
          paymentMethod,
          partyName,
          partyPhone,
          transactionRef,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to record ledger entry.");
        return;
      }
      setShowRecordModal(false);
      setAmount("");
      setPartyName("");
      setPartyPhone("");
      setTransactionRef("");
      setNotes("");
      setToast(`Recorded ${entryType.replace(/_/g, " ")} (৳${Number(amount).toLocaleString()})`);
      setTimeout(() => setToast(null), 2500);
      fetchPayments();
    } catch {
      setErrorMsg("Network error.");
    } finally {
      setSaving(false);
    }
  };

  const filteredTransactions = transactions.filter((t) => {
    const matchesSearch =
      t.referenceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.customerPhone || "").includes(searchTerm) ||
      (t.transactionRef || "").toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === "ALL" || t.paymentStatus === statusFilter;
    const matchesMethod = methodFilter === "ALL" || t.paymentMethod === methodFilter;
    const dir = t.direction || (t.type === "EXPENSE" || t.type === "SUPPLIER_PAYMENT" || t.type === "TECHNICIAN_PAYOUT" ? "OUT" : "IN");
    const matchesDirection = directionFilter === "ALL" || dir === directionFilter;

    return matchesSearch && matchesStatus && matchesMethod && matchesDirection;
  });

  const totalCollected = transactions
    .filter((t) => t.paymentStatus === "PAID" && t.direction !== "OUT")
    .reduce((acc, t) => acc + t.amount, 0);

  const totalExpenses = transactions
    .filter((t) => t.direction === "OUT" && t.paymentStatus === "PAID")
    .reduce((acc, t) => acc + t.amount, 0);

  const totalPending = transactions
    .filter((t) => t.paymentStatus === "PENDING")
    .reduce((acc, t) => acc + t.amount, 0);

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
          <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#008CFF]" />
            Payments &amp; Accounting
          </h1>
          <p className="text-xs text-slate-500 hidden sm:block">
            Income, expenses, customer payments, supplier settlements, and payout ledger in BDT (৳).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowRecordModal(true)}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#008CFF] hover:bg-blue-600 text-white rounded-xl text-xs font-bold shadow-2xs app-tap"
          >
            <Plus className="w-4 h-4" />
            Record Entry
          </button>
          <button
            onClick={fetchPayments}
            className="p-2 border border-slate-300 rounded-xl text-slate-700 bg-white hover:bg-slate-50 transition shadow-2xs"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Compact 2-Column Mobile KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        <div className="bg-white p-3 rounded-xl border border-emerald-200 bg-emerald-50/20 shadow-2xs">
          <p className="text-[11px] font-bold text-emerald-700">Income / Collected</p>
          <p className="text-lg font-black text-emerald-800 mt-0.5 truncate">৳{totalCollected.toLocaleString()}</p>
        </div>
        <div className="bg-white p-3 rounded-xl border border-rose-200 bg-rose-50/20 shadow-2xs">
          <p className="text-[11px] font-bold text-rose-700">Expenses &amp; Payouts</p>
          <p className="text-lg font-black text-rose-800 mt-0.5 truncate">৳{totalExpenses.toLocaleString()}</p>
        </div>
        <div className="bg-white p-3 rounded-xl border border-amber-200 bg-amber-50/20 shadow-2xs">
          <p className="text-[11px] font-bold text-amber-700">Pending / Due</p>
          <p className="text-lg font-black text-amber-800 mt-0.5 truncate">৳{totalPending.toLocaleString()}</p>
        </div>
        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-[11px] font-bold text-slate-500">Net Cashflow</p>
          <p className="text-lg font-black text-slate-900 mt-0.5 truncate">
            ৳{(totalCollected - totalExpenses).toLocaleString()}
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white p-2.5 sm:p-3 rounded-xl border border-slate-200 shadow-2xs space-y-2">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search Invoice #, Trx ID, customer, supplier..."
              className="w-full h-10 pl-9 pr-3 border border-slate-300 rounded-xl text-xs focus:outline-hidden focus:ring-2 focus:ring-[#008CFF]"
            />
          </div>
          <div className="grid grid-cols-3 gap-1.5 sm:flex">
            {(["ALL", "IN", "OUT"] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => setDirectionFilter(dir)}
                className={`px-3 h-10 rounded-xl text-xs font-bold ${
                  directionFilter === dir ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                {dir === "ALL" ? "All" : dir === "IN" ? "Income" : "Expense"}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-2.5 border border-slate-200 rounded-xl text-xs font-semibold bg-slate-50 text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            <option value="PAID">PAID</option>
            <option value="PENDING">PENDING</option>
            <option value="REFUNDED">REFUNDED</option>
          </select>
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="h-9 px-2.5 border border-slate-200 rounded-xl text-xs font-semibold bg-slate-50 text-slate-700"
          >
            <option value="ALL">All Methods</option>
            <option value="CASH">Cash</option>
            <option value="CASH_ON_DELIVERY">Cash on Delivery</option>
            <option value="BKASH">bKash</option>
            <option value="NAGAD">Nagad</option>
            <option value="ROCKET">Rocket</option>
            <option value="CARD">Card</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
            <option value="MIXED">Mixed</option>
          </select>
        </div>
      </div>

      {/* MOBILE TRANSACTION CARDS (<768px) */}
      <div className="md:hidden bg-white rounded-xl border border-slate-200 shadow-2xs divide-y divide-slate-100 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-400">Loading ledger...</div>
        ) : filteredTransactions.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">No transactions found.</div>
        ) : (
          filteredTransactions.map((tx) => {
            const isOut = tx.direction === "OUT";
            return (
              <div key={tx.id} className="p-3 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isOut ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600"
                    }`}
                  >
                    {isOut ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownLeft className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">{tx.customerName}</p>
                    <p className="text-[10px] text-slate-500 truncate">
                      <span className="font-mono">{tx.referenceNumber}</span> · {tx.paymentMethod.replace(/_/g, " ")}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {new Date(tx.date).toLocaleDateString("en-GB")}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className={`text-xs font-black ${isOut ? "text-rose-700" : "text-slate-950"}`}>
                    {isOut ? "-" : "+"}৳{tx.amount.toLocaleString()}
                  </p>
                  <span
                    className={`inline-block mt-0.5 px-1.5 py-0.2 text-[9px] font-black rounded-full ${
                      tx.paymentStatus === "PAID"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {tx.paymentStatus}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* DESKTOP LEDGER TABLE (>=768px — Preserved) */}
      <div className="hidden md:block bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-4 py-3">Reference / Type</th>
                <th className="px-4 py-3">Party &amp; Contact</th>
                <th className="px-4 py-3">Method &amp; Trx ID</th>
                <th className="px-4 py-3">Amount (BDT)</th>
                <th className="px-4 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-slate-400">Loading financial ledger...</td>
                </tr>
              ) : filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-slate-400">No transactions match criteria.</td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => {
                  const isOut = tx.direction === "OUT";
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {new Date(tx.date).toLocaleString("en-GB")}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-semibold text-slate-900">{tx.referenceNumber}</div>
                        <div className="text-[11px] text-slate-400">{tx.type.replace(/_/g, " ")}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{tx.customerName}</div>
                        <div className="text-xs text-slate-500">{tx.customerPhone}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 text-xs font-semibold bg-slate-100 rounded text-slate-800 border border-slate-200">
                          {tx.paymentMethod.replace(/_/g, " ")}
                        </span>
                        {tx.transactionRef && (
                          <div className="text-[11px] font-mono text-slate-500 mt-0.5">Trx: {tx.transactionRef}</div>
                        )}
                      </td>
                      <td className={`px-4 py-3 font-bold ${isOut ? "text-rose-700" : "text-slate-900"}`}>
                        {isOut ? "-" : "+"}৳{tx.amount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${
                            tx.paymentStatus === "PAID"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : tx.paymentStatus === "REFUNDED"
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}
                        >
                          {tx.paymentStatus}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* RECORD INCOME / EXPENSE / PAYMENT MODAL */}
      {showRecordModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleRecordEntry}
            className="bg-white rounded-t-2xl sm:rounded-2xl max-w-md w-full overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
          >
            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-950">Record Accounting Entry</h3>
              <button type="button" onClick={() => setShowRecordModal(false)} className="p-1.5 rounded-lg text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs overflow-y-auto flex-1">
              {errorMsg && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: "INCOME", label: "Record Income" },
                  { id: "EXPENSE", label: "Record Expense" },
                  { id: "CUSTOMER_PAYMENT", label: "Customer Payment" },
                  { id: "SUPPLIER_PAYMENT", label: "Supplier Payment" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setEntryType(opt.id as any)}
                    className={`h-9 rounded-xl font-bold border transition ${
                      entryType === opt.id
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">Amount (BDT ৳) *</label>
                <input
                  type="number"
                  inputMode="decimal"
                  required
                  min={1}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0"
                  className="w-full h-11 px-3 border border-slate-300 rounded-xl text-base font-black"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full h-10 px-2.5 border border-slate-300 rounded-xl bg-white"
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
                  <label className="font-bold text-slate-600 block mb-1">Ref / Trx ID</label>
                  <input
                    type="text"
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                    placeholder="Optional"
                    className="w-full h-10 px-3 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">Party / Description *</label>
                <input
                  type="text"
                  required
                  value={partyName}
                  onChange={(e) => setPartyName(e.target.value)}
                  placeholder="e.g. Showroom Rent, Supplier XYZ, Customer Name"
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional audit note"
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            <div className="p-3 border-t border-slate-200 bg-slate-50 flex gap-2 pb-safe">
              <button
                type="button"
                onClick={() => setShowRecordModal(false)}
                className="h-10 px-4 rounded-xl border border-slate-300 bg-white text-slate-700 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs disabled:opacity-50"
              >
                {saving ? "Recording..." : "Save Accounting Entry"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
