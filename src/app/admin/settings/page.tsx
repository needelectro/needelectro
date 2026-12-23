"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Settings,
  Save,
  Building2,
  Phone,
  MapPin,
  Percent,
  Truck,
  Shield,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Database,
  ArrowRight
} from "lucide-react";

export default function SettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/admin/settings");
      if (res.ok) {
        const data = await res.json();
        setSettings(data.settings || {});
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleChange = (key: string, value: string) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/v1/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 3000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-5xl">
      {/* Settings Section Sub-Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <Link
          href="/admin/settings"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-[#008CFF] text-white shadow-xs"
        >
          <Settings className="w-3.5 h-3.5" />
          General Settings
        </Link>
        <Link
          href="/admin/settings/system-reset"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 transition"
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          System Reset &amp; Data Management
          <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[9px] uppercase tracking-wider">
            Danger Zone
          </span>
        </Link>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Settings className="w-7 h-7 text-[#008CFF]" />
            Central System Settings & Configuration
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Configure business identity, hotline, commission ratios, delivery pricing, and operations.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {savedSuccess && (
            <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" /> Changes Saved
            </span>
          )}
          <button
            onClick={fetchSettings}
            className="p-2 border border-slate-300 rounded-lg text-slate-700 bg-white hover:bg-slate-50 shadow-sm"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Brand & Organization Identity */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Building2 className="w-5 h-5 text-[#008CFF]" />
            <h2 className="text-base font-bold text-slate-900">Brand & Organization Profile</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Official Brand Name</label>
              <input
                type="text"
                value={settings.site_name || "NEED ELECTRO"}
                onChange={(e) => handleChange("site_name", e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Parent Enterprise</label>
              <input
                type="text"
                value={settings.parent_company || "AMDADS GROUP"}
                onChange={(e) => handleChange("parent_company", e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Brand Tagline</label>
            <input
              type="text"
              value={settings.tagline || "Trusted Electrical and Technological Solutions"}
              onChange={(e) => handleChange("tagline", e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Customer Support Hotline</label>
              <input
                type="text"
                value={settings.hotline || "01733 983752"}
                onChange={(e) => handleChange("hotline", e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Standard Currency</label>
              <input
                type="text"
                disabled
                value="Bangladeshi Taka (BDT / ৳)"
                className="w-full px-3 py-2 border border-slate-200 bg-slate-50 text-slate-500 rounded-lg text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Registered Address / Location</label>
            <input
              type="text"
              value={settings.address || "Moulvibazar, Bangladesh"}
              onChange={(e) => handleChange("address", e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
        </div>

        {/* Financial & Delivery Policies */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Percent className="w-5 h-5 text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900">Financial Commissions & Delivery Charges</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Technician Platform Fee (%)
              </label>
              <div className="relative">
                <input
                  type="number"
                  value={settings.commission_rate || "15"}
                  onChange={(e) => handleChange("commission_rate", e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm pr-8"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">%</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Deducted from completed jobs.</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Delivery (Inside Moulvibazar)
              </label>
              <div className="relative">
                <input
                  type="number"
                  value={settings.delivery_charge_inside || "60"}
                  onChange={(e) => handleChange("delivery_charge_inside", e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm pr-8"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">৳</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Delivery (Outside District)
              </label>
              <div className="relative">
                <input
                  type="number"
                  value={settings.delivery_charge_outside || "120"}
                  onChange={(e) => handleChange("delivery_charge_outside", e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm pr-8"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">৳</span>
              </div>
            </div>
          </div>
        </div>

        {/* Save button bar */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#008CFF] text-white rounded-lg text-sm font-bold hover:bg-blue-600 transition shadow-sm disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving Changes..." : "Save System Settings"}
          </button>
        </div>
      </form>

      {/* Danger Zone: System Reset & Data Management */}
      <div className="bg-red-50/70 border-2 border-red-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-100 text-red-800 text-[11px] font-extrabold uppercase tracking-wider">
              <AlertTriangle className="w-3.5 h-3.5" />
              Restricted Administrative Zone
            </div>
            <h2 className="text-lg font-extrabold text-red-950 flex items-center gap-2">
              <Database className="w-5 h-5 text-red-600" />
              System Reset &amp; Data Management Center
            </h2>
            <p className="text-xs text-red-800/90 max-w-2xl">
              Permanently reset selected transactional data (Accounting, Sales, Purchases, Expenses, Inventory Stock, or Complete Business) with mandatory verified Excel backups, password reauthentication, and immutable audit logs. Product catalogue, images, prices, customer/supplier profiles, and settings are permanently protected.
            </p>
          </div>
          <Link
            href="/admin/settings/system-reset"
            className="shrink-0 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold shadow-sm transition"
          >
            Open Data Management Center
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
