"use client";

import React, { useState, useEffect } from "react";
import {
  Users,
  Search,
  Phone,
  Mail,
  ShoppingBag,
  Wrench,
  RefreshCw,
  X,
  Plus,
  BookOpen,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { useAuth } from "@/lib/context/AuthContext";
import { hasPermission } from "@/lib/permissions";

interface Customer {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string;
  status: string;
  totalOrders: number;
  totalBookings: number;
  lifetimeSpend: number;
  totalPaid?: number;
  balanceDue?: number;
  orders?: any[];
  bookings?: any[];
  emiAccounts?: any[];
  addresses: any[];
  joinedAt: string;
}

export default function CustomersPage() {
  const { user } = useAuth();
  const canWrite = hasPermission(user, "customers:write");

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Add Customer Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newForm, setNewForm] = useState({ name: "", phone: "", email: "", addressLine: "" });
  const [savingNew, setSavingNew] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/admin/customers");
      if (res.ok) {
        const data = await res.json();
        setCustomers(data.customers || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("action") === "new" && canWrite) {
        setShowAddModal(true);
      }
    }
  }, []);

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingNew) return;
    setSavingNew(true);
    setFormError(null);
    try {
      const res = await fetch("/api/v1/admin/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Could not create customer.");
        return;
      }
      setShowAddModal(false);
      setNewForm({ name: "", phone: "", email: "", addressLine: "" });
      setToast("Customer added successfully!");
      setTimeout(() => setToast(null), 2500);
      fetchCustomers();
    } catch {
      setFormError("Network error.");
    } finally {
      setSavingNew(false);
    }
  };

  const handleToggleStatus = async (userId: string, currentStatus: string) => {
    if (!canWrite) return;
    const newStatus = currentStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    setUpdatingId(userId);
    try {
      const res = await fetch("/api/v1/admin/customers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, status: newStatus }),
      });
      if (res.ok) {
        fetchCustomers();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredCustomers = customers.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.email || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.phone || "").includes(searchTerm);

    const matchesStatus = statusFilter === "ALL" || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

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
            <Users className="w-5 h-5 text-[#008CFF]" />
            Customers &amp; Ledger
          </h1>
          <p className="text-xs text-slate-500 hidden sm:block">
            Customer directory, lifetime spend, due balances, and purchase history.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canWrite && (
            <button
              onClick={() => setShowAddModal(true)}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#008CFF] text-white rounded-xl text-xs font-bold hover:bg-blue-600 transition shadow-2xs app-tap"
            >
              <Plus className="w-4 h-4" />
              Add Customer
            </button>
          )}
          <button
            onClick={fetchCustomers}
            className="p-2 border border-slate-300 rounded-xl text-slate-700 bg-white hover:bg-slate-50 shadow-2xs"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Compact 2-Column Mobile KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-[11px] font-bold text-slate-500">Total Customers</p>
          <p className="text-lg font-black text-slate-900 mt-0.5">{customers.length}</p>
        </div>
        <div className="bg-white p-3 rounded-xl border border-emerald-200 bg-emerald-50/20 shadow-2xs">
          <p className="text-[11px] font-bold text-emerald-700">Active</p>
          <p className="text-lg font-black text-emerald-800 mt-0.5">
            {customers.filter((c) => c.status === "ACTIVE").length}
          </p>
        </div>
        <div className="bg-white p-3 rounded-xl border border-blue-200 bg-blue-50/20 shadow-2xs">
          <p className="text-[11px] font-bold text-blue-700">Total Orders</p>
          <p className="text-lg font-black text-blue-800 mt-0.5">
            {customers.reduce((acc, c) => acc + c.totalOrders, 0)}
          </p>
        </div>
        <div className="bg-white p-3 rounded-xl border border-amber-200 bg-amber-50/20 shadow-2xs">
          <p className="text-[11px] font-bold text-amber-700">Total Receivable</p>
          <p className="text-lg font-black text-amber-800 mt-0.5">
            ৳{customers.reduce((acc, c) => acc + (c.balanceDue || 0), 0).toLocaleString()}
          </p>
        </div>
      </div>

      {/* Search & Status Filter */}
      <div className="bg-white p-2.5 sm:p-3 rounded-xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search name, phone, or email..."
            className="w-full h-10 pl-9 pr-3 border border-slate-300 rounded-xl text-xs focus:outline-hidden focus:ring-2 focus:ring-[#008CFF]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 px-3 border border-slate-300 rounded-xl text-xs font-bold bg-white text-slate-700"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </div>

      {/* MOBILE CUSTOMER CARDS (<768px) */}
      <div className="md:hidden space-y-2">
        {loading ? (
          <div className="bg-white rounded-xl p-8 text-center text-xs text-slate-400">Loading customers...</div>
        ) : filteredCustomers.length === 0 ? (
          <div className="bg-white rounded-xl p-8 text-center text-xs text-slate-400">No customers found.</div>
        ) : (
          filteredCustomers.map((cust) => (
            <div key={cust.id} className="bg-white rounded-xl border border-slate-200 p-3 shadow-2xs space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13px] font-black text-slate-900 truncate">{cust.name}</p>
                  <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                    <Phone className="w-3 h-3 text-slate-400" /> {cust.phone}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs font-black text-slate-950">৳{cust.lifetimeSpend.toLocaleString()}</p>
                  {(cust.balanceDue || 0) > 0 && (
                    <p className="text-[10px] font-bold text-amber-700">Due: ৳{cust.balanceDue?.toLocaleString()}</p>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 text-[11px]">
                <span className="text-slate-500">
                  {cust.totalOrders} Orders · {cust.totalBookings} Services
                </span>
                <div className="flex items-center gap-1.5">
                  {cust.phone && cust.phone !== "N/A" && (
                    <a
                      href={`tel:${cust.phone}`}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold"
                    >
                      Call
                    </a>
                  )}
                  <button
                    onClick={() => setSelectedCustomer(cust)}
                    className="px-2.5 py-1 rounded-lg bg-brand-600 text-white font-bold flex items-center gap-1"
                  >
                    <BookOpen className="w-3 h-3" /> Ledger
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* DESKTOP TABLE (>=768px — Preserved) */}
      <div className="hidden md:block bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Activity</th>
                <th className="px-4 py-3">Lifetime Spend</th>
                <th className="px-4 py-3">Balance Due</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">Loading customers...</td>
                </tr>
              ) : filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">No customers found.</td>
                </tr>
              ) : (
                filteredCustomers.map((cust) => (
                  <tr key={cust.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{cust.name}</div>
                      <div className="text-xs text-slate-400">ID: #{cust.id.substring(0, 8)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs text-slate-700 flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-400" /> {cust.phone}
                      </div>
                      <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <Mail className="w-3 h-3 text-slate-400" /> {cust.email}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3 text-xs">
                        <span className="flex items-center gap-1 text-slate-700 font-medium">
                          <ShoppingBag className="w-3.5 h-3.5 text-blue-500" /> {cust.totalOrders}
                        </span>
                        <span className="flex items-center gap-1 text-slate-700 font-medium">
                          <Wrench className="w-3.5 h-3.5 text-emerald-500" /> {cust.totalBookings}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">৳{cust.lifetimeSpend.toLocaleString()}</td>
                    <td className="px-4 py-3 font-bold text-amber-700">৳{(cust.balanceDue || 0).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 text-xs font-semibold rounded-full border ${
                          cust.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-rose-50 text-rose-700 border-rose-200"
                        }`}
                      >
                        {cust.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                      <button
                        onClick={() => setSelectedCustomer(cust)}
                        className="px-2.5 py-1.5 bg-brand-50 hover:bg-brand-100 text-brand-700 rounded-lg text-xs font-bold"
                      >
                        Ledger
                      </button>
                      {canWrite && (
                        <button
                          onClick={() => handleToggleStatus(cust.userId, cust.status)}
                          disabled={updatingId === cust.userId}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 hover:bg-slate-100"
                        >
                          {cust.status === "ACTIVE" ? "Suspend" : "Activate"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CUSTOMER LEDGER & PROFILE MODAL */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase text-brand-600">Customer Ledger</span>
                <h3 className="text-sm font-black text-slate-950">{selectedCustomer.name}</h3>
                <p className="text-[11px] text-slate-500">{selectedCustomer.phone} · {selectedCustomer.email}</p>
              </div>
              <button onClick={() => setSelectedCustomer(null)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1 space-y-4">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500 block">Total Billed</span>
                  <span className="text-sm font-black text-slate-950">৳{selectedCustomer.lifetimeSpend.toLocaleString()}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <span className="text-[10px] font-bold text-emerald-700 block">Paid</span>
                  <span className="text-sm font-black text-emerald-800">৳{(selectedCustomer.totalPaid || 0).toLocaleString()}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                  <span className="text-[10px] font-bold text-amber-700 block">Balance Due</span>
                  <span className="text-sm font-black text-amber-800">৳{(selectedCustomer.balanceDue || 0).toLocaleString()}</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <h4 className="text-[11px] font-black uppercase text-slate-500">Order &amp; Billing History</h4>
                {selectedCustomer.orders && selectedCustomer.orders.length > 0 ? (
                  <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                    {selectedCustomer.orders.map((o: any) => (
                      <div key={o.id} className="p-2.5 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-mono font-bold text-slate-900">{o.orderNumber}</p>
                          <p className="text-[10px] text-slate-400">
                            {new Date(o.createdAt).toLocaleDateString("en-GB")} · {o.paymentMethod}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-black text-slate-950">৳{o.totalAmount?.toLocaleString()}</p>
                          <span className={`text-[10px] font-bold ${o.paymentStatus === "PAID" ? "text-emerald-600" : "text-amber-600"}`}>
                            {o.paymentStatus}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 text-center py-4 bg-slate-50 rounded-xl">No orders recorded yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ADD CUSTOMER MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleCreateCustomer}
            className="bg-white rounded-t-2xl sm:rounded-2xl max-w-md w-full overflow-hidden shadow-2xl flex flex-col"
          >
            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-950">Add New Customer</h3>
              <button type="button" onClick={() => setShowAddModal(false)} className="p-1.5 rounded-lg text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              {formError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}
              <div>
                <label className="font-bold text-slate-600 block mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={newForm.name}
                  onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
                  placeholder="Customer full name"
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Phone Number *</label>
                <input
                  type="tel"
                  inputMode="tel"
                  required
                  value={newForm.phone}
                  onChange={(e) => setNewForm({ ...newForm, phone: e.target.value })}
                  placeholder="017XXXXXXXX"
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Email (Optional)</label>
                <input
                  type="email"
                  value={newForm.email}
                  onChange={(e) => setNewForm({ ...newForm, email: e.target.value })}
                  placeholder="customer@email.com"
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Address (Optional)</label>
                <input
                  type="text"
                  value={newForm.addressLine}
                  onChange={(e) => setNewForm({ ...newForm, addressLine: e.target.value })}
                  placeholder="House, road, area"
                  className="w-full h-10 px-3 border border-slate-300 rounded-xl"
                />
              </div>
            </div>
            <div className="p-3 border-t border-slate-200 bg-slate-50 flex gap-2 pb-safe">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="h-10 px-4 rounded-xl border border-slate-300 bg-white text-slate-700 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingNew}
                className="flex-1 h-10 rounded-xl bg-[#008CFF] text-white font-black text-xs hover:bg-blue-600 disabled:opacity-50"
              >
                {savingNew ? "Saving..." : "Save Customer"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
