"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Settings, ShieldAlert } from "lucide-react";
import SystemResetCenter from "@/components/admin/SystemResetCenter";

export default function SystemResetSettingsPage() {
  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <Link
              href="/admin/settings"
              className="inline-flex items-center gap-1 hover:text-slate-900 font-semibold"
            >
              <Settings className="w-3.5 h-3.5" /> Settings
            </Link>
            <span>/</span>
            <span className="text-red-600 font-bold">System Reset &amp; Data Management</span>
          </div>
          <h1 className="text-2xl font-black text-slate-950 tracking-tight flex items-center gap-2">
            <ShieldAlert className="w-7 h-7 text-red-600" />
            System Reset &amp; Data Management
          </h1>
        </div>

        <Link
          href="/admin/settings"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-xs self-start"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to General Settings
        </Link>
      </div>

      <SystemResetCenter />
    </div>
  );
}
