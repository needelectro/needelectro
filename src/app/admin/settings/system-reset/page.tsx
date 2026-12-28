'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  History,
  Loader2,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  XCircle,
  Boxes,
  Receipt,
  ShoppingCart,
  Wallet,
  PackageOpen,
  Flame,
} from 'lucide-react';
import ResetWorkflowModal from '@/components/admin/system-reset/ResetWorkflowModal';
import { useAuth } from '@/lib/context/AuthContext';
import { hasPermission } from '@/lib/permissions';
import type {
  BackupSummary,
  ResetExecutionReport,
  ResetLockStatus,
  ResetOperationType,
} from '@/lib/systemReset/types';

interface OverviewOperation {
  type: ResetOperationType;
  title: string;
  shortTitle: string;
  severity: 'HIGH' | 'CRITICAL';
  description: string;
  confirmationPhrase: string;
  affectedTables: string[];
  modifiedOnlyTables: string[];
  stepCount: number;
}

interface ProtectedSummaryItem {
  table: string;
  category: string;
  recordCount: number;
  protectionNote: string;
}

const OP_ICONS: Record<ResetOperationType, React.ComponentType<{ className?: string }>> = {
  ACCOUNTING_RESET: Wallet,
  SALES_HISTORY_RESET: ShoppingCart,
  PURCHASE_HISTORY_RESET: PackageOpen,
  EXPENSE_HISTORY_RESET: Receipt,
  INVENTORY_RESET: Boxes,
  COMPLETE_BUSINESS_RESET: Flame,
};

function formatBytes(bytes: number | null | undefined): string {
  const safeBytes = typeof bytes === 'number' && Number.isFinite(bytes) && bytes >= 0 ? bytes : 0;
  if (safeBytes < 1024) return `${safeBytes} B`;
  if (safeBytes < 1024 * 1024) return `${(safeBytes / 1024).toFixed(1)} KB`;
  return `${(safeBytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function safeParseJson(res: Response): Promise<Record<string, any> | null> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) return null;
  try {
    return (await res.json()) as Record<string, any>;
  } catch {
    return null;
  }
}

export default function SystemResetManagementPage() {
  const { user, isLoading: authLoading } = useAuth();
  const canAccessReset = hasPermission(user, 'system:reset');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [operations, setOperations] = useState<OverviewOperation[]>([]);
  const [protectedSummary, setProtectedSummary] = useState<ProtectedSummaryItem[]>([]);
  const [activeLock, setActiveLock] = useState<ResetLockStatus | null>(null);
  const [history, setHistory] = useState<ResetExecutionReport[]>([]);
  const [backups, setBackups] = useState<BackupSummary[]>([]);
  const [latestBackupByType, setLatestBackupByType] = useState<Record<string, BackupSummary>>({});

  const [selectedResetType, setSelectedResetType] = useState<ResetOperationType | null>(null);
  const [backingUpType, setBackingUpType] = useState<ResetOperationType | null>(null);
  const [downloadingBackupId, setDownloadingBackupId] = useState<string | null>(null);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/admin/system-reset', {
        cache: 'no-store',
        credentials: 'include',
      });
      const data = await safeParseJson(res);
      if (!res.ok || !data?.success) {
        setError(
          data?.error ||
            `Failed to load System Reset & Data Management Center (HTTP ${res.status}).`
        );
        return;
      }
      setOperations(data.operations || []);
      setProtectedSummary(data.protectedSummary || []);
      setActiveLock(data.activeLock || null);
      setHistory(data.history || []);
      setBackups(data.backups || []);
      setLatestBackupByType(data.latestBackupByType || {});
    } catch (err: any) {
      setError(err?.message || 'Network error loading System Reset Center.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && canAccessReset) {
      loadOverview();
    } else if (!authLoading && !canAccessReset) {
      setLoading(false);
    }
  }, [authLoading, canAccessReset, loadOverview]);

  const handleQuickBackup = async (resetType: ResetOperationType) => {
    if (activeLock?.isLocked) return;
    setBackingUpType(resetType);
    setToast(null);
    try {
      const res = await fetch('/api/v1/admin/system-reset/backup', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resetType }),
      });
      const data = await safeParseJson(res);
      if (!res.ok || !data?.success) {
        setToast({
          type: 'error',
          message: data?.error || `Backup generation failed (HTTP ${res.status}).`,
        });
        return;
      }
      setToast({
        type: 'success',
        message: `Verified Excel backup ${data.backup.backupCode} generated (${data.backup.totalRecords} records).`,
      });
      await loadOverview();
    } catch (err: any) {
      setToast({
        type: 'error',
        message: err?.message || 'Network error generating backup.',
      });
    } finally {
      setBackingUpType(null);
    }
  };

  const handleDownloadBackup = async (backup: BackupSummary) => {
    setDownloadingBackupId(backup.id);
    setToast(null);
    try {
      const res = await fetch(`/api/v1/admin/system-reset/backups/${backup.id}/download`, {
        credentials: 'include',
      });
      if (!res.ok) {
        const errData = await safeParseJson(res);
        setToast({
          type: 'error',
          message: errData?.error || `Failed to download backup (HTTP ${res.status}).`,
        });
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = backup.fileName || `${backup.backupCode}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setToast({
        type: 'error',
        message: err?.message || 'Network error downloading backup file.',
      });
    } finally {
      setDownloadingBackupId(null);
    }
  };

  if (!authLoading && !canAccessReset) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="bg-white rounded-2xl border border-red-200 p-6 text-center space-y-3 shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-base font-black text-slate-900">System Reset Access Denied</h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            Your role does not hold the <code className="font-mono font-bold">system:reset</code> permission. Only authorized SUPER_ADMIN or ADMIN accounts can access this center.
          </p>
          <Link
            href="/admin/settings"
            prefetch={false}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Settings
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Breadcrumb & Sub-Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
          <Link
            href="/admin/settings"
            prefetch={false}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to General Settings
          </Link>
          <span>/</span>
          <span className="text-red-700 font-extrabold">System Reset &amp; Data Management</span>
        </div>

        <div className="flex items-center gap-2">
          {activeLock?.isLocked ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-100 text-red-800 text-xs font-extrabold">
              <Lock className="w-3.5 h-3.5" />
              System Locked: {activeLock.resetType}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              No Active Reset Lock
            </span>
          )}
          <button
            onClick={loadOverview}
            disabled={loading}
            className="p-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* High-Contrast Danger Zone Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-red-950 via-red-900 to-slate-950 text-white p-6 shadow-lg border border-red-800/60">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-500/20 border border-red-400/40 text-red-200 text-[11px] font-extrabold uppercase tracking-wider">
              <AlertTriangle className="w-3.5 h-3.5" />
              Permanent System Reset &amp; Data Management Center
            </div>
            <h1 className="text-2xl font-black tracking-tight">
              Controlled Business Data Reset Operations
            </h1>
            <p className="text-xs text-red-100/85 max-w-3xl leading-relaxed">
              Every reset follows a strict 10-step safety protocol: dependency analysis, complete Excel (.xlsx) backup generation, independent checksum &amp; row-count verification, detailed deletion preview, administrator password reauthentication, explicit typed confirmation, transactional execution with concurrency locking, and permanent audit logging.
            </p>
          </div>
          <div className="shrink-0 bg-white/10 border border-white/15 rounded-xl p-3.5 text-xs space-y-1 min-w-[220px]">
            <div className="font-extrabold text-emerald-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              Hard-Coded Catalogue Guard
            </div>
            <div className="text-[11px] text-slate-200">
              Products, IDs, images, categories, brands, prices, profiles &amp; settings are permanently protected at the server level.
            </div>
          </div>
        </div>
      </div>

      {toast && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-3 ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <span className="flex items-center gap-2">
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <XCircle className="w-4 h-4 text-red-600" />
            )}
            {toast.message}
          </span>
          <button onClick={() => setToast(null)} className="text-slate-400 hover:text-slate-700">
            Dismiss
          </button>
        </div>
      )}

      {activeLock?.isLocked && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-semibold flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              A system reset (<strong>{activeLock.resetType}</strong>) is currently active. New backups and reset operations are locked until it completes or the stale lock expires.
            </span>
          </span>
          <button
            type="button"
            onClick={loadOverview}
            className="px-3 py-1.5 rounded-lg bg-amber-200/80 hover:bg-amber-200 text-amber-950 font-bold shrink-0 transition"
          >
            Check Status
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-bold flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={loadOverview}
            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold shrink-0 transition"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-8 h-8 animate-spin text-red-600" />
          <p className="text-xs font-semibold">Loading system reset telemetry...</p>
        </div>
      ) : (
        <>
          {/* 1. RESET OPERATION CARDS */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <Database className="w-4 h-4 text-red-600" />
                Predefined Reset Operations ({operations.length})
              </h2>
              <span className="text-xs text-slate-500">
                Select an operation to inspect dependencies, generate Excel backup, and preview impact
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {operations.map((op) => {
                const Icon = OP_ICONS[op.type] || Database;
                const verifiedBackup = latestBackupByType[op.type];
                const isCritical = op.severity === 'CRITICAL';

                return (
                  <div
                    key={op.type}
                    className={`bg-white rounded-2xl border-2 p-5 flex flex-col justify-between gap-4 shadow-sm transition hover:shadow-md ${
                      isCritical ? 'border-red-300 bg-red-50/20' : 'border-slate-200 hover:border-red-200'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`p-2.5 rounded-xl ${
                              isCritical
                                ? 'bg-red-600 text-white'
                                : 'bg-red-50 text-red-700 border border-red-100'
                            }`}
                          >
                            <Icon className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="text-sm font-extrabold text-slate-900">{op.title}</h3>
                            <span className="text-[10px] font-mono text-slate-400">
                              {op.stepCount} FK-ordered steps
                            </span>
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                            isCritical
                              ? 'bg-red-600 text-white'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {op.severity}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed">{op.description}</p>

                      {/* Affected Tables Chips */}
                      <div className="flex flex-wrap gap-1">
                        {op.affectedTables.slice(0, 6).map((t) => (
                          <span
                            key={t}
                            className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-semibold"
                          >
                            {t}
                          </span>
                        ))}
                        {op.affectedTables.length > 6 && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-mono text-[10px] font-bold">
                            +{op.affectedTables.length - 6} more
                          </span>
                        )}
                      </div>

                      {/* Backup Status */}
                      <div
                        className={`p-2.5 rounded-xl text-[11px] flex items-center justify-between gap-2 ${
                          verifiedBackup
                            ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                            : 'bg-slate-50 border border-slate-200 text-slate-600'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 font-semibold truncate">
                          {verifiedBackup ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span className="truncate">Backup: {verifiedBackup.backupCode}</span>
                            </>
                          ) : (
                            <>
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              <span>No verified backup yet</span>
                            </>
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => handleQuickBackup(op.type)}
                        disabled={backingUpType === op.type || Boolean(activeLock?.isLocked)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold disabled:opacity-50 transition"
                      >
                        {backingUpType === op.type ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                        )}
                        Backup .xlsx
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedResetType(op.type)}
                        disabled={Boolean(activeLock?.isLocked)}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-white text-xs font-extrabold disabled:opacity-50 transition ${
                          isCritical
                            ? 'bg-red-700 hover:bg-red-800'
                            : 'bg-red-600 hover:bg-red-700'
                        }`}
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        Preview &amp; Reset
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 2. PROTECTED DATA GUARANTEE */}
          <section className="bg-white rounded-2xl border border-emerald-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 bg-emerald-50/70 border-b border-emerald-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <h2 className="text-sm font-extrabold text-emerald-950 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Permanently Protected Data (Never Deleted by Any Reset)
              </h2>
              <span className="text-[11px] font-bold text-emerald-800">
                Enforced via hard-coded backend deny-list &amp; post-reset row-count verification
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:gap-px bg-slate-100">
              {protectedSummary.map((item) => (
                <div key={item.table} className="bg-white p-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900 font-mono">
                      {item.table}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold font-mono">
                      {item.recordCount.toLocaleString()} rows
                    </span>
                  </div>
                  <div className="text-[10px] font-bold uppercase text-emerald-700">
                    {item.category}
                  </div>
                  <p className="text-[11px] text-slate-500 leading-snug">{item.protectionNote}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 3. BACKUP MANAGEMENT & AUTHORIZED DOWNLOADS */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                Verified Excel Backups &amp; Downloads ({backups.length})
              </h2>
              <span className="text-[11px] font-semibold text-slate-500">
                Stored outside live transactional tables &bull; Last verified backup is never auto-deleted
              </span>
            </div>
            {backups.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No Excel backups have been generated yet. Generate a backup from any reset card above.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50/80 text-[11px] uppercase text-slate-500 border-b border-slate-100">
                    <tr>
                      <th className="px-4 py-2.5">Backup Code</th>
                      <th className="px-4 py-2.5">Reset Type</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5 text-right">Records</th>
                      <th className="px-4 py-2.5 text-right">Size</th>
                      <th className="px-4 py-2.5">SHA-256</th>
                      <th className="px-4 py-2.5">Created</th>
                      <th className="px-4 py-2.5 text-right">Download</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {backups.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-mono font-bold text-slate-900">
                          {b.backupCode}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-slate-700">
                          {b.resetType.replace(/_/g, ' ')}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                              b.status === 'VERIFIED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {b.status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold">
                          {b.totalRecords.toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-600">
                          {formatBytes(b.fileSizeBytes)}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">
                          {(b.checksumSha256 || '').slice(0, 12)}...
                        </td>
                        <td className="px-4 py-2.5 text-slate-500 text-[11px]">
                          {new Date(b.createdAt).toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleDownloadBackup(b)}
                            disabled={downloadingBackupId === b.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold disabled:opacity-50 transition"
                          >
                            {downloadingBackupId === b.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Download className="w-3 h-3" />
                            )}
                            .xlsx
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 4. IMMUTABLE RESET HISTORY (reset_logs) */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <History className="w-4 h-4 text-slate-700" />
                <span>Permanent Reset Audit History</span>
                <code className="px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-700 font-mono text-[11px] font-semibold">
                  reset_logs
                </code>
                <span>({history.length})</span>
              </h2>
              <span className="text-[11px] font-semibold text-slate-500">
                Immutable audit records &bull; Cannot be deleted through the reset interface
              </span>
            </div>
            {history.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No system resets have been executed yet. All future resets will be permanently logged here.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {history.map((log) => {
                  const isExpanded = expandedLogId === log.id;
                  return (
                    <div key={log.id} className="p-4 hover:bg-slate-50/50 transition">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                              log.status === 'COMPLETED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : log.status === 'FAILED'
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {log.status}
                          </span>
                          <div>
                            <div className="text-xs font-extrabold text-slate-900 font-mono">
                              {log.resetCode}{' '}
                              <span className="font-sans font-bold text-slate-600">
                                &bull; {log.resetType.replace(/_/g, ' ')}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Admin: {log.adminEmail || log.adminId} ({log.adminRole}) &bull;{' '}
                              {new Date(log.startedAt).toLocaleString()}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          {log.backupReference && (
                            <span className="text-[11px] font-mono text-slate-600 bg-slate-100 px-2 py-1 rounded">
                              {log.backupReference.split(' ')[0]}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                            className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900"
                          >
                            Details
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                            <div className="font-bold text-slate-800">Deleted Counts</div>
                            <pre className="text-[11px] font-mono text-slate-600 overflow-x-auto">
                              {JSON.stringify(log.deletedCounts, null, 2)}
                            </pre>
                          </div>
                          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                            <div className="font-bold text-slate-800">
                              Verification &amp; Errors
                            </div>
                            {log.errorDetails && (
                              <p className="text-red-700 font-semibold">{log.errorDetails}</p>
                            )}
                            <pre className="text-[11px] font-mono text-slate-600 overflow-x-auto">
                              {JSON.stringify(
                                log.verification || { note: 'No verification snapshot' },
                                null,
                                2
                              )}
                            </pre>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* Guided Reset Workflow Modal */}
      {selectedResetType && (
        <ResetWorkflowModal
          resetType={selectedResetType}
          onClose={() => setSelectedResetType(null)}
          onCompleted={() => {
            loadOverview();
          }}
        />
      )}
    </div>
  );
}
