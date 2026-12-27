"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  ShieldAlert,
  ShieldCheck,
  Database,
  FileSpreadsheet,
  Download,
  AlertTriangle,
  Lock,
  CheckCircle2,
  XCircle,
  Loader2,
  RefreshCw,
  History,
  Eye,
  KeyRound,
  Trash2,
  RotateCcw,
  Calculator,
  ShoppingCart,
  PackagePlus,
  Wallet,
  Boxes,
  Flame,
  HardDrive,
  FileCheck2,
  ChevronRight,
  X,
} from "lucide-react";

interface ResetOperation {
  type: string;
  title: string;
  shortTitle: string;
  severity: "HIGH" | "CRITICAL";
  description: string;
  confirmationPhrase: string;
  tableRules: Array<{
    model: string;
    tableName: string;
    action: "DELETE_ALL" | "DELETE_FILTERED" | "ZERO_FIELDS";
    description: string;
    filterDescription?: string;
    dependencyNote: string;
  }>;
  relatedStorageObjects: string[];
  warnings: string[];
  financialSummaryLabel: string;
}

interface ProtectedCategory {
  key: string;
  label: string;
  models: string[];
  details: string;
}

interface BackupRecord {
  id: string;
  backupId?: string;
  backupCode: string;
  resetType: string;
  fileName: string;
  fileSizeBytes: number;
  sha256Checksum: string;
  affectedTables: string[];
  recordCounts: Record<string, number>;
  financialTotals: Record<string, number>;
  totalRecords: number;
  verified: boolean;
  verificationNotes?: string;
  createdById: string;
  createdByName: string;
  createdAt: string;
}

interface ResetLogRecord {
  id: string;
  resetId: string;
  resetType: string;
  adminId: string;
  adminName: string;
  adminEmail: string;
  status: string;
  affectedTables: string[];
  deletedRecordCounts: Record<string, number>;
  updatedRecordCounts: Record<string, number>;
  preservedRecordCounts: Record<string, number>;
  backupId?: string;
  backupReference?: string;
  verificationResults?: {
    passed: boolean;
    remainingTargetRecords: Record<string, number>;
    protectedDataIntact: boolean;
    inventoryZeroed?: boolean;
    checks: string[];
  };
  executionReport?: any;
  errorDetails?: string;
  startedAt: string;
  completedAt?: string;
}

interface ResetPreview {
  resetType: string;
  title: string;
  severity: "HIGH" | "CRITICAL";
  description: string;
  confirmationPhrase: string;
  affectedTables: Array<{
    tableName: string;
    model: string;
    action: "DELETE_ALL" | "DELETE_FILTERED" | "ZERO_FIELDS";
    estimatedRecords: number;
    description: string;
    filterDescription?: string;
    dependencyNote: string;
  }>;
  totalEstimatedRecordsToDelete: number;
  totalEstimatedRecordsToZero: number;
  estimatedRecordsToPreserve: Record<string, number>;
  totalPreservedRecords: number;
  latestVerifiedBackup: {
    id: string;
    backupCode: string;
    fileName: string;
    totalRecords: number;
    fileSizeBytes: number;
    sha256Checksum: string;
    createdAt: string;
    createdByName: string;
  } | null;
  relatedStorageObjects: string[];
  warnings: string[];
  activeLock: any;
  generatedAt: string;
}

const OP_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  ACCOUNTING_RESET: Calculator,
  SALES_HISTORY_RESET: ShoppingCart,
  PURCHASE_HISTORY_RESET: PackagePlus,
  EXPENSE_HISTORY_RESET: Wallet,
  INVENTORY_RESET: Boxes,
  COMPLETE_BUSINESS_RESET: Flame,
};

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function generateIdempotencyKey(resetType: string): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  return `reset-${resetType.toLowerCase()}-${rand}`;
}

export default function SystemResetCenter() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [migrationRequired, setMigrationRequired] = useState(false);

  const [operations, setOperations] = useState<ResetOperation[]>([]);
  const [protectedCategories, setProtectedCategories] = useState<ProtectedCategory[]>([]);
  const [activeLock, setActiveLock] = useState<any>(null);
  const [resetLogs, setResetLogs] = useState<ResetLogRecord[]>([]);
  const [backups, setBackups] = useState<BackupRecord[]>([]);

  // Active Workflow State
  const [selectedOp, setSelectedOp] = useState<ResetOperation | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [preview, setPreview] = useState<ResetPreview | null>(null);

  // Backup State for Current Workflow
  const [backupLoading, setBackupLoading] = useState(false);
  const [activeBackup, setActiveBackup] = useState<BackupRecord | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);

  // Confirmation Dialog State
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [password, setPassword] = useState("");
  const [typedConfirmation, setTypedConfirmation] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState("");

  // Execution & Report State
  const [executing, setExecuting] = useState(false);
  const [progressStage, setProgressStage] = useState<string>("");
  const [executionReport, setExecutionReport] = useState<any | null>(null);
  const [executionError, setExecutionError] = useState<string | null>(null);

  // History Report Modal
  const [inspectReport, setInspectReport] = useState<any | null>(null);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/admin/system-reset", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to load System Reset Center.");
      }
      setMigrationRequired(Boolean(data.migrationRequired));
      setOperations(data.operations || []);
      setProtectedCategories(data.protectedCategories || []);
      setActiveLock(data.activeLock || null);
      setResetLogs(data.resetLogs || []);
      setBackups(data.backups || []);
    } catch (err: any) {
      setError(err?.message || "Failed to load System Reset Center.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const handleSelectOperation = async (op: ResetOperation) => {
    setSelectedOp(op);
    setPreview(null);
    setActiveBackup(null);
    setBackupError(null);
    setExecutionReport(null);
    setExecutionError(null);
    setShowConfirmModal(false);
    setPassword("");
    setTypedConfirmation("");
    setIdempotencyKey(generateIdempotencyKey(op.type));

    setPreviewLoading(true);
    try {
      const res = await fetch("/api/v1/admin/system-reset/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resetType: op.type }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to generate reset preview.");
      }
      setPreview(data.preview);
    } catch (err: any) {
      setBackupError(err?.message || "Failed to load reset preview.");
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleGenerateBackup = async () => {
    if (!selectedOp) return;
    setBackupLoading(true);
    setBackupError(null);
    try {
      const res = await fetch("/api/v1/admin/system-reset/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resetType: selectedOp.type }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to generate and verify Excel backup.");
      }
      const b = data.backup;
      setActiveBackup({
        ...b,
        id: b.backupId || b.id,
      });
      await fetchOverview();
    } catch (err: any) {
      setBackupError(err?.message || "Backup generation failed.");
    } finally {
      setBackupLoading(false);
    }
  };

  const handleExecuteReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOp || !activeBackup) return;

    setExecuting(true);
    setExecutionError(null);
    setExecutionReport(null);
    setProgressStage("Verifying administrator credentials & Excel backup SHA-256 integrity...");

    try {
      const timer1 = setTimeout(() => {
        setProgressStage("Acquiring exclusive concurrency lock & executing FK-ordered PostgreSQL transaction...");
      }, 600);
      const timer2 = setTimeout(() => {
        setProgressStage("Running post-reset integrity verification & recording permanent audit report...");
      }, 1500);

      const res = await fetch("/api/v1/admin/system-reset/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resetType: selectedOp.type,
          backupId: activeBackup.id,
          password,
          confirmationPhrase: typedConfirmation.trim(),
          idempotencyKey,
        }),
      });

      clearTimeout(timer1);
      clearTimeout(timer2);

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Reset execution failed.");
      }

      setExecutionReport(data.report);
      setShowConfirmModal(false);
      setPassword("");
      setTypedConfirmation("");
      setProgressStage("Reset verified and completed.");
      await fetchOverview();
    } catch (err: any) {
      setExecutionError(err?.message || "Reset execution failed.");
      setProgressStage("");
    } finally {
      setExecuting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-500 gap-3">
        <Loader2 className="w-5 h-5 animate-spin text-red-600" />
        <span className="text-sm font-semibold">Loading System Reset &amp; Data Management Center...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* DANGER ZONE HEADER BANNER */}
      <div className="rounded-2xl border-2 border-red-200 bg-gradient-to-br from-red-50 via-white to-amber-50/40 p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-2xl bg-red-600 text-white shadow-sm shrink-0">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-red-600 text-white">
                  Restricted Danger Zone
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-900 text-white">
                  Backup-Enforced
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800">
                  Product Catalogue Protected
                </span>
              </div>
              <h2 className="text-xl font-black text-slate-950 mt-2">
                Permanent System Reset &amp; Data Management Center
              </h2>
              <p className="text-xs text-slate-600 mt-1 max-w-3xl leading-relaxed">
                Controlled administrative tool to permanently reset selected business transaction tables. Every operation requires a freshly generated &amp; verified Excel (.xlsx) backup, detailed deletion preview, password reauthentication, and exact typed confirmation.
              </p>
            </div>
          </div>
          <button
            onClick={fetchOverview}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-xs self-start md:self-center"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh Status
          </button>
        </div>

        {activeLock && (
          <div className="mt-4 p-3.5 rounded-xl bg-amber-100 border border-amber-300 text-amber-950 text-xs flex items-center gap-3">
            <Lock className="w-4 h-4 shrink-0 text-amber-700" />
            <div>
              <strong>Active Concurrency Lock:</strong> Reset <code className="font-mono font-bold">{activeLock.resetId}</code> ({activeLock.resetType}) is currently running by {activeLock.adminName}. Concurrent financial writes and resets are temporarily paused.
            </div>
          </div>
        )}

        {migrationRequired && (
          <div className="mt-4 p-3.5 rounded-xl bg-red-100 border border-red-300 text-red-900 text-xs flex items-center gap-3">
            <AlertTriangle className="w-4 h-4 shrink-0 text-red-700" />
            <div>
              <strong>Database Migration Required:</strong> The <code className="font-mono">reset_backups</code> and <code className="font-mono">reset_logs</code> tables have not been created yet. Apply the non-destructive migration <code className="font-mono">20261227000000_system_reset_management</code> before executing any reset.
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 p-3.5 rounded-xl bg-red-100 border border-red-300 text-red-900 text-xs flex items-center gap-2">
            <XCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* PROTECTED DATA SAFEGUARD PANEL */}
      <div className="bg-white rounded-2xl border border-emerald-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 bg-emerald-50/80 border-b border-emerald-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <div>
              <h3 className="text-sm font-black text-emerald-950">
                Strictly Protected Data (Backend Hard-Coded Safeguards)
              </h3>
              <p className="text-[11px] text-emerald-800">
                The following records and storage assets are protected at the server engine level and can NEVER be deleted by any reset operation.
              </p>
            </div>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold">
            <Lock className="w-3 h-3" /> 100% Preserved
          </span>
        </div>
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {protectedCategories.map((cat) => (
            <div
              key={cat.key}
              className="p-3.5 rounded-xl border border-emerald-100 bg-emerald-50/30 space-y-1.5"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{cat.label}</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">{cat.details}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 6 PREDEFINED RESET OPERATION CARDS */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Database className="w-4 h-4 text-red-600" />
              1. Select Reset Operation
            </h3>
            <p className="text-xs text-slate-500">
              Choose a predefined transactional reset scope to inspect affected tables, generate a verified Excel backup, and preview impact before execution.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {operations.map((op) => {
            const Icon = OP_ICONS[op.type] || Database;
            const isSelected = selectedOp?.type === op.type;
            const isCritical = op.severity === "CRITICAL";
            const latestOpBackup = backups.find((b) => b.resetType === op.type && b.verified);

            return (
              <div
                key={op.type}
                className={`rounded-2xl border-2 p-5 transition-all flex flex-col justify-between bg-white ${
                  isSelected
                    ? "border-red-600 ring-2 ring-red-500/20 shadow-md"
                    : isCritical
                    ? "border-red-200 hover:border-red-400 shadow-xs"
                    : "border-slate-200 hover:border-slate-400 shadow-xs"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`p-2.5 rounded-xl ${
                        isCritical
                          ? "bg-red-600 text-white"
                          : "bg-red-50 text-red-600 border border-red-100"
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex items-center gap-1.5">
                      {op.type === "INVENTORY_RESET" && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800">
                          Stock → 0 Only
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                          isCritical
                            ? "bg-red-600 text-white"
                            : "bg-orange-100 text-orange-800"
                        }`}
                      >
                        {op.severity}
                      </span>
                    </div>
                  </div>

                  <h4 className="text-sm font-black text-slate-950 mt-3">{op.title}</h4>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    {op.description}
                  </p>

                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                    <span>{op.tableRules.length} affected table rules</span>
                    {latestOpBackup ? (
                      <span className="text-emerald-700 font-semibold flex items-center gap-1">
                        <FileCheck2 className="w-3.5 h-3.5" /> Backup ready
                      </span>
                    ) : (
                      <span className="text-amber-600 font-semibold">No backup yet</span>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => handleSelectOperation(op)}
                  className={`mt-4 w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition ${
                    isSelected
                      ? "bg-slate-900 text-white"
                      : isCritical
                      ? "bg-red-600 hover:bg-red-700 text-white"
                      : "bg-slate-100 hover:bg-slate-900 hover:text-white text-slate-900"
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  {isSelected ? "Inspecting Preview Below" : "Preview & Prepare Reset"}
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* INTERACTIVE RESET WORKFLOW: PREVIEW -> BACKUP -> CONFIRM -> REPORT */}
      {selectedOp && (
        <div className="bg-white rounded-2xl border-2 border-slate-900 shadow-lg overflow-hidden">
          <div className="px-6 py-4 bg-slate-950 text-white flex items-center justify-between">
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-red-400">
                Guided 10-Step Safe Reset Workflow
              </div>
              <h3 className="text-base font-black mt-0.5 flex items-center gap-2">
                {selectedOp.title}
                <span className="px-2 py-0.5 rounded text-[10px] bg-red-600 text-white">
                  {selectedOp.type}
                </span>
              </h3>
            </div>
            <button
              onClick={() => {
                setSelectedOp(null);
                setPreview(null);
                setActiveBackup(null);
                setExecutionReport(null);
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              title="Close Workflow"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 space-y-6">
            {/* Step Progress Indicator */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl border bg-emerald-50 border-emerald-200 text-emerald-900 font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>1. Deletion Preview</span>
              </div>
              <div
                className={`p-3 rounded-xl border font-bold flex items-center gap-2 ${
                  activeBackup?.verified
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-amber-50 border-amber-300 text-amber-900"
                }`}
              >
                {activeBackup?.verified ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <FileSpreadsheet className="w-4 h-4 text-amber-600 shrink-0" />
                )}
                <span>2. Excel Backup &amp; Verify</span>
              </div>
              <div
                className={`p-3 rounded-xl border font-bold flex items-center gap-2 ${
                  executionReport
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : activeBackup?.verified
                    ? "bg-red-50 border-red-300 text-red-900"
                    : "bg-slate-50 border-slate-200 text-slate-400"
                }`}
              >
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>3. Password &amp; Confirm</span>
              </div>
              <div
                className={`p-3 rounded-xl border font-bold flex items-center gap-2 ${
                  executionReport
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-slate-50 border-slate-200 text-slate-400"
                }`}
              >
                <FileCheck2 className="w-4 h-4 shrink-0" />
                <span>4. Verify &amp; Report</span>
              </div>
            </div>

            {previewLoading && (
              <div className="py-10 flex items-center justify-center gap-2 text-slate-500 text-xs font-semibold">
                <Loader2 className="w-4 h-4 animate-spin text-slate-900" />
                Analyzing database tables, foreign-key dependencies, and record counts...
              </div>
            )}

            {preview && !previewLoading && (
              <>
                {/* PREVIEW SUMMARY KPI CARDS */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-red-50 border border-red-200">
                    <div className="text-[11px] font-bold uppercase text-red-700">
                      Estimated Records to Delete
                    </div>
                    <div className="text-2xl font-black text-red-900 mt-1">
                      {preview.totalEstimatedRecordsToDelete.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-red-700 mt-0.5">
                      Permanently removed in FK-safe order
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                    <div className="text-[11px] font-bold uppercase text-amber-800">
                      Records to Zero (Not Deleted)
                    </div>
                    <div className="text-2xl font-black text-amber-950 mt-1">
                      {preview.totalEstimatedRecordsToZero.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-amber-800 mt-0.5">
                      Quantities / balances reset to 0; rows kept
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="text-[11px] font-bold uppercase text-emerald-800">
                      Protected Records Preserved
                    </div>
                    <div className="text-2xl font-black text-emerald-950 mt-1">
                      {preview.totalPreservedRecords.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-emerald-800 mt-0.5">
                      Products, customers, suppliers, admins &amp; settings
                    </div>
                  </div>
                </div>

                {/* AFFECTED TABLES DEPENDENCY TABLE */}
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 mb-2">
                    Affected Database Tables (PostgreSQL FK Execution Order)
                  </h4>
                  <div className="border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <tr>
                          <th className="px-4 py-2.5">#</th>
                          <th className="px-4 py-2.5">Table</th>
                          <th className="px-4 py-2.5">Action</th>
                          <th className="px-4 py-2.5 text-right">Est. Records</th>
                          <th className="px-4 py-2.5">Scope &amp; FK Dependency Note</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {preview.affectedTables.map((t, i) => (
                          <tr key={`${t.tableName}-${i}`} className="hover:bg-slate-50/70">
                            <td className="px-4 py-2.5 font-mono text-slate-400">{i + 1}</td>
                            <td className="px-4 py-2.5 font-mono font-bold text-slate-900">
                              {t.tableName}
                            </td>
                            <td className="px-4 py-2.5">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  t.action === "ZERO_FIELDS"
                                    ? "bg-amber-100 text-amber-800"
                                    : t.action === "DELETE_FILTERED"
                                    ? "bg-orange-100 text-orange-800"
                                    : "bg-red-100 text-red-800"
                                }`}
                              >
                                {t.action}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900">
                              {t.estimatedRecords.toLocaleString()}
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="font-medium text-slate-800">{t.description}</div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {t.dependencyNote}
                                {t.filterDescription ? ` • Filter: ${t.filterDescription}` : ""}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* PRESERVED COUNTS & STORAGE / WARNINGS */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-2">
                    <div className="text-xs font-black text-emerald-950 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      Protected Table Record Counts (Guaranteed Unchanged)
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                      {Object.entries(preview.estimatedRecordsToPreserve).map(([tbl, cnt]) => (
                        <div
                          key={tbl}
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-emerald-100 flex items-center justify-between text-[11px]"
                        >
                          <span className="font-mono text-slate-600 truncate">{tbl}</span>
                          <span className="font-bold text-emerald-800 ml-2">{cnt}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/50 space-y-3">
                    <div>
                      <div className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                        Execution Warnings &amp; Dependencies
                      </div>
                      <ul className="mt-1.5 space-y-1 text-[11px] text-amber-900 list-disc pl-4">
                        {preview.warnings.map((w, idx) => (
                          <li key={idx}>{w}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="pt-2 border-t border-amber-200/70">
                      <div className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                        <HardDrive className="w-3.5 h-3.5 text-slate-600" />
                        Related Storage Objects
                      </div>
                      <ul className="mt-1 space-y-1 text-[11px] text-slate-700 list-disc pl-4">
                        {preview.relatedStorageObjects.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>

                {/* MANDATORY EXCEL BACKUP STEP */}
                <div className="p-5 rounded-2xl border-2 border-blue-200 bg-blue-50/40 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-black text-slate-950 flex items-center gap-2">
                        <FileSpreadsheet className="w-4 h-4 text-blue-600" />
                        Mandatory Step: Generate &amp; Verify Excel (.xlsx) Backup
                      </h4>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Reset execution is permanently locked on the server until a complete Excel backup is exported, re-parsed, and SHA-256 verified.
                      </p>
                    </div>
                    <button
                      onClick={handleGenerateBackup}
                      disabled={backupLoading || migrationRequired}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs disabled:opacity-50 shrink-0"
                    >
                      {backupLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Exporting &amp; Verifying XLSX...
                        </>
                      ) : (
                        <>
                          <FileSpreadsheet className="w-4 h-4" />
                          Generate &amp; Verify Excel Backup
                        </>
                      )}
                    </button>
                  </div>

                  {backupError && (
                    <div className="p-3 rounded-xl bg-red-100 border border-red-300 text-red-900 text-xs font-medium">
                      {backupError}
                    </div>
                  )}

                  {activeBackup && (
                    <div className="p-4 rounded-xl bg-white border border-emerald-300 shadow-xs space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                          <div>
                            <div className="text-xs font-black text-emerald-900">
                              Backup Verified &amp; Locked: {activeBackup.backupCode}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {activeBackup.fileName} ({formatBytes(activeBackup.fileSizeBytes)}) • {activeBackup.totalRecords.toLocaleString()} records
                            </div>
                          </div>
                        </div>
                        <a
                          href={`/api/v1/admin/system-reset/backups/${activeBackup.id}/download`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                        >
                          <Download className="w-3.5 h-3.5" /> Download .xlsx
                        </a>
                      </div>
                      <div className="text-[11px] text-slate-600 font-mono bg-slate-50 px-3 py-2 rounded-lg border border-slate-200 break-all">
                        SHA-256: {activeBackup.sha256Checksum}
                      </div>
                      {activeBackup.financialTotals &&
                        Object.keys(activeBackup.financialTotals).length > 0 && (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {Object.entries(activeBackup.financialTotals).map(([k, v]) => (
                              <div
                                key={k}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px]"
                              >
                                <div className="text-slate-500 truncate">{k}</div>
                                <div className="font-mono font-bold text-slate-900">
                                  {Number(v).toLocaleString()}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                    </div>
                  )}
                </div>

                {/* PROCEED TO CONFIRMATION BAR */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 border-t border-slate-200">
                  <div className="text-xs text-slate-600">
                    {activeBackup?.verified ? (
                      <span className="text-emerald-700 font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        Verified backup attached ({activeBackup.backupCode}). Ready for final confirmation.
                      </span>
                    ) : (
                      <span className="text-amber-700 font-semibold flex items-center gap-1.5">
                        <Lock className="w-4 h-4" />
                        Generate &amp; verify an Excel backup above to unlock reset execution.
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => {
                      setExecutionError(null);
                      setShowConfirmModal(true);
                    }}
                    disabled={!activeBackup?.verified || Boolean(activeLock) || migrationRequired}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Trash2 className="w-4 h-4" />
                    Proceed to Password &amp; Final Confirmation
                  </button>
                </div>
              </>
            )}

            {/* EXECUTION REPORT (SUCCESS) */}
            {executionReport && (
              <div className="p-5 rounded-2xl border-2 border-emerald-400 bg-emerald-50/60 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                    <div>
                      <h4 className="text-sm font-black text-emerald-950">
                        Permanent Reset Execution Report — {executionReport.resetId}
                      </h4>
                      <p className="text-xs text-emerald-800">
                        {executionReport.title} completed and verified at{" "}
                        {new Date(executionReport.completedAt).toLocaleString()}.
                        {executionReport.replayedFromIdempotency && " (Idempotent replay)"}
                      </p>
                    </div>
                  </div>
                  <a
                    href={`/api/v1/admin/system-reset/backups/${executionReport.backupId}/download`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" /> Backup ({executionReport.backupCode})
                  </a>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-white border border-emerald-200">
                    <div className="text-slate-500 font-semibold">Total Deleted Records</div>
                    <div className="text-xl font-black text-slate-900 mt-0.5">
                      {executionReport.totalDeletedRecords?.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-emerald-200">
                    <div className="text-slate-500 font-semibold">Total Zeroed Records</div>
                    <div className="text-xl font-black text-slate-900 mt-0.5">
                      {executionReport.totalUpdatedRecords?.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-emerald-200">
                    <div className="text-slate-500 font-semibold">Post-Reset Verification</div>
                    <div className="text-sm font-black text-emerald-700 mt-1">
                      {executionReport.verificationResults?.passed
                        ? "ALL CHECKS PASSED"
                        : "VERIFICATION WARNING"}
                    </div>
                  </div>
                </div>

                {executionReport.verificationResults?.checks && (
                  <div className="bg-white p-3.5 rounded-xl border border-emerald-200 space-y-1">
                    <div className="text-[11px] font-black uppercase text-slate-600 mb-1">
                      Verification Audit Checks
                    </div>
                    {executionReport.verificationResults.checks.map((c: string, i: number) => (
                      <div key={i} className="text-[11px] font-mono text-slate-700">
                        • {c}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PASSWORD REAUTHENTICATION & TYPED CONFIRMATION MODAL */}
      {showConfirmModal && selectedOp && activeBackup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border-2 border-red-600 shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 bg-red-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5" />
                <h3 className="text-sm font-black uppercase tracking-wide">
                  Final Authorization: {selectedOp.title}
                </h3>
              </div>
              {!executing && (
                <button
                  onClick={() => setShowConfirmModal(false)}
                  className="p-1 rounded-lg hover:bg-red-700"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <form onSubmit={handleExecuteReset} className="p-6 space-y-4">
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 space-y-1">
                <div className="font-bold">Irreversible Transactional Reset</div>
                <p>
                  This action will permanently delete{" "}
                  <strong>{preview?.totalEstimatedRecordsToDelete.toLocaleString() ?? 0}</strong>{" "}
                  records and zero{" "}
                  <strong>{preview?.totalEstimatedRecordsToZero.toLocaleString() ?? 0}</strong>{" "}
                  records.
                </p>
                <p className="font-mono text-[11px] text-emerald-800 pt-1">
                  Verified Backup Attached: {activeBackup.backupCode}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Administrator Password Reauthentication
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your admin password"
                  disabled={executing}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Type Confirmation Phrase Exactly:{" "}
                  <code className="px-1.5 py-0.5 rounded bg-slate-100 text-red-700 font-mono">
                    {selectedOp.confirmationPhrase}
                  </code>
                </label>
                <input
                  type="text"
                  required
                  value={typedConfirmation}
                  onChange={(e) => setTypedConfirmation(e.target.value)}
                  placeholder={selectedOp.confirmationPhrase}
                  disabled={executing}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-hidden focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                />
              </div>

              {executing && progressStage && (
                <div className="p-3.5 rounded-xl bg-slate-900 text-white text-xs flex items-center gap-2.5">
                  <Loader2 className="w-4 h-4 animate-spin text-red-400 shrink-0" />
                  <span>{progressStage}</span>
                </div>
              )}

              {executionError && (
                <div className="p-3.5 rounded-xl bg-red-100 border border-red-300 text-red-900 text-xs flex items-start gap-2">
                  <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{executionError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={executing}
                  onClick={() => setShowConfirmModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    executing ||
                    !password ||
                    typedConfirmation.trim() !== selectedOp.confirmationPhrase
                  }
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black disabled:opacity-40"
                >
                  {executing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Executing Reset...
                    </>
                  ) : (
                    <>
                      <RotateCcw className="w-4 h-4" />
                      Execute Permanent Reset
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VERIFIED BACKUPS & DOWNLOAD SECTION */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-blue-600" />
              Verified Excel Backup Archive
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Stored outside live transactional tables. Last verified backups are never automatically deleted.
            </p>
          </div>
          <span className="text-xs font-bold text-slate-500">
            {backups.length} backup{backups.length === 1 ? "" : "s"}
          </span>
        </div>

        {backups.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No reset backups generated yet. Select a reset operation above to export a verified Excel backup.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <tr>
                  <th className="px-4 py-3">Backup Code</th>
                  <th className="px-4 py-3">Operation</th>
                  <th className="px-4 py-3">Records</th>
                  <th className="px-4 py-3">Size</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created By</th>
                  <th className="px-4 py-3 text-right">Download</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {backups.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-slate-900">{b.backupCode}</div>
                      <div className="text-[10px] font-mono text-slate-400 truncate max-w-[180px]">
                        SHA256: {b.sha256Checksum.slice(0, 14)}...
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-700">{b.resetType}</td>
                    <td className="px-4 py-3 font-mono font-bold">
                      {b.totalRecords.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{formatBytes(b.fileSizeBytes)}</td>
                    <td className="px-4 py-3">
                      {b.verified ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3 h-3" /> Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800">
                          <XCircle className="w-3 h-3" /> Failed
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{b.createdByName}</div>
                      <div className="text-[10px] text-slate-400">
                        {new Date(b.createdAt).toLocaleString()}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <a
                        href={`/api/v1/admin/system-reset/backups/${b.id}/download`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-blue-600 text-white text-[11px] font-bold transition"
                      >
                        <Download className="w-3 h-3" /> XLSX
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* PERMANENT RESET HISTORY (IMMUTABLE AUDIT LOGS) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <History className="w-4 h-4 text-slate-700" />
              Permanent Reset Execution History
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Immutable audit trail (<code className="font-mono">reset_logs</code>). Records cannot be removed through the reset interface.
            </p>
          </div>
          <span className="text-xs font-bold text-slate-500">
            {resetLogs.length} record{resetLogs.length === 1 ? "" : "s"}
          </span>
        </div>

        {resetLogs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No system resets have been executed yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <tr>
                  <th className="px-4 py-3">Reset ID</th>
                  <th className="px-4 py-3">Operation</th>
                  <th className="px-4 py-3">Administrator</th>
                  <th className="px-4 py-3">Deleted / Zeroed</th>
                  <th className="px-4 py-3">Backup Ref</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Report</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {resetLogs.map((log) => {
                  const totalDel = Object.values(log.deletedRecordCounts || {}).reduce(
                    (a, b) => a + Number(b || 0),
                    0
                  );
                  const totalUpd = Object.values(log.updatedRecordCounts || {}).reduce(
                    (a, b) => a + Number(b || 0),
                    0
                  );
                  return (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-slate-900">{log.resetId}</div>
                        <div className="text-[10px] text-slate-400">
                          {new Date(log.startedAt).toLocaleString()}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-700">{log.resetType}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{log.adminName}</div>
                        <div className="text-[10px] text-slate-400">{log.adminEmail}</div>
                      </td>
                      <td className="px-4 py-3 font-mono">
                        <span className="text-red-700 font-bold">{totalDel.toLocaleString()} del</span>
                        {totalUpd > 0 && (
                          <span className="text-amber-700 font-bold ml-2">
                            {totalUpd.toLocaleString()} zeroed
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                        {log.backupReference || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            log.status === "COMPLETED"
                              ? "bg-emerald-100 text-emerald-800"
                              : log.status === "FAILED"
                              ? "bg-red-100 text-red-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => setInspectReport(log)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-slate-700"
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* REPORT INSPECTOR MODAL */}
      {inspectReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between sticky top-0">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                  Immutable Audit Record
                </div>
                <div className="text-sm font-black">{inspectReport.resetId} — {inspectReport.resetType}</div>
              </div>
              <button
                onClick={() => setInspectReport(null)}
                className="p-1 rounded-lg hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Administrator</div>
                  <div className="font-bold text-slate-900">{inspectReport.adminName} ({inspectReport.adminEmail})</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Status</div>
                  <div className="font-bold text-slate-900">{inspectReport.status}</div>
                </div>
              </div>
              {inspectReport.errorDetails && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-900 font-mono">
                  Error: {inspectReport.errorDetails}
                </div>
              )}
              <div>
                <div className="font-bold text-slate-700 mb-1">Deleted Record Counts</div>
                <pre className="p-3 rounded-xl bg-slate-950 text-emerald-300 text-[11px] overflow-x-auto">
                  {JSON.stringify(inspectReport.deletedRecordCounts, null, 2)}
                </pre>
              </div>
              {inspectReport.verificationResults && (
                <div>
                  <div className="font-bold text-slate-700 mb-1">Verification Results</div>
                  <pre className="p-3 rounded-xl bg-slate-950 text-sky-300 text-[11px] overflow-x-auto">
                    {JSON.stringify(inspectReport.verificationResults, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
