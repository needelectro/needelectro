'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle,
  Database,
  HardDrive,
  RefreshCw,
} from 'lucide-react';
import type {
  BackupSummary,
  ResetExecutionReport,
  ResetOperationType,
  ResetPreviewPayload,
} from '@/lib/systemReset/types';

interface ResetWorkflowModalProps {
  resetType: ResetOperationType;
  onClose: () => void;
  onCompleted: () => void;
}

function createIdempotencyKey(resetType: ResetOperationType): string {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 12)
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `reset-${resetType.toLowerCase()}-${rand}`;
}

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

export default function ResetWorkflowModal({
  resetType,
  onClose,
  onCompleted,
}: ResetWorkflowModalProps) {
  const [step, setStep] = useState<'BACKUP_PREVIEW' | 'CONFIRM' | 'EXECUTING' | 'REPORT'>(
    'BACKUP_PREVIEW'
  );
  const [preview, setPreview] = useState<ResetPreviewPayload | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(true);
  const [generatingBackup, setGeneratingBackup] = useState(false);
  const [downloadingBackup, setDownloadingBackup] = useState(false);
  const [activeBackup, setActiveBackup] = useState<BackupSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Confirmation dialog fields
  const [password, setPassword] = useState('');
  const [confirmationText, setConfirmationText] = useState('');
  const [acknowledgedIrreversible, setAcknowledgedIrreversible] = useState(false);
  const [idempotencyKey] = useState(() => createIdempotencyKey(resetType));

  // Execution report
  const [report, setReport] = useState<ResetExecutionReport | null>(null);

  const loadPreview = async () => {
    setLoadingPreview(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/admin/system-reset/preview', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resetType }),
      });
      const data = await safeParseJson(res);
      if (!res.ok || !data?.success) {
        setError(data?.error || `Failed to load reset preview (HTTP ${res.status}).`);
        return;
      }
      setPreview(data.preview);
      setActiveBackup((prev) => prev || data.preview.latestVerifiedBackup || null);
    } catch (err: any) {
      setError(err?.message || 'Network error while loading preview.');
    } finally {
      setLoadingPreview(false);
    }
  };

  useEffect(() => {
    loadPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetType]);

  const handleGenerateBackup = async () => {
    setGeneratingBackup(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/admin/system-reset/backup', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resetType }),
      });
      const data = await safeParseJson(res);
      if (!res.ok || !data?.success) {
        setError(data?.error || `Backup generation or verification failed (HTTP ${res.status}).`);
        if (data?.backup) setActiveBackup(data.backup);
        return;
      }
      setActiveBackup(data.backup);
      await loadPreview();
    } catch (err: any) {
      setError(err?.message || 'Network error while generating backup.');
    } finally {
      setGeneratingBackup(false);
    }
  };

  const handleDownloadActiveBackup = async () => {
    if (!activeBackup) return;
    setDownloadingBackup(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/admin/system-reset/backups/${activeBackup.id}/download`, {
        credentials: 'include',
      });
      if (!res.ok) {
        const errData = await safeParseJson(res);
        setError(errData?.error || `Failed to download backup (HTTP ${res.status}).`);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = activeBackup.fileName || `${activeBackup.backupCode}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err?.message || 'Network error while downloading backup.');
    } finally {
      setDownloadingBackup(false);
    }
  };

  const confirmationMatches = useMemo(() => {
    if (!preview) return false;
    return confirmationText.trim() === preview.definition.confirmationPhrase;
  }, [confirmationText, preview]);

  const canSubmitExecution = useMemo(() => {
    return (
      Boolean(activeBackup && activeBackup.status === 'VERIFIED') &&
      password.length > 0 &&
      confirmationMatches &&
      acknowledgedIrreversible &&
      Boolean(preview && !preview.activeLock.isLocked)
    );
  }, [activeBackup, password, confirmationMatches, acknowledgedIrreversible, preview]);

  const handleExecuteReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmitExecution || !activeBackup) return;

    setStep('EXECUTING');
    setError(null);

    try {
      const res = await fetch('/api/v1/admin/system-reset/execute', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resetType,
          backupId: activeBackup.id,
          password,
          confirmationText: confirmationText.trim(),
          idempotencyKey,
        }),
      });
      const data = await safeParseJson(res);

      if (data?.report) {
        setReport(data.report);
      }

      if (!res.ok || !data?.success) {
        setError(data?.error || `Reset execution failed (HTTP ${res.status}).`);
        setStep(data?.report ? 'REPORT' : 'CONFIRM');
        return;
      }

      setPassword('');
      setStep('REPORT');
      onCompleted();
    } catch (err: any) {
      setError(err?.message || 'Network error during reset execution.');
      setStep('CONFIRM');
    }
  };

  const backupVerified = Boolean(activeBackup && activeBackup.status === 'VERIFIED');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-2xl border-2 border-red-200 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-red-700 to-red-800 text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white/15">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight">
                {preview?.definition.title || resetType.replace(/_/g, ' ')}
              </h2>
              <p className="text-[11px] text-red-100">
                Controlled Permanent Reset Workflow &bull; Mandatory Verified Backup &amp; Reauthentication
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={step === 'EXECUTING'}
            className="p-1.5 rounded-lg text-red-100 hover:bg-white/15 disabled:opacity-40 transition"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stepper Bar */}
        <div className="px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-3 text-[11px] font-bold shrink-0">
          <span
            className={`px-2.5 py-1 rounded-full ${
              step === 'BACKUP_PREVIEW'
                ? 'bg-red-600 text-white'
                : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            1. Backup &amp; Preview
          </span>
          <span className="text-slate-300">&rarr;</span>
          <span
            className={`px-2.5 py-1 rounded-full ${
              step === 'CONFIRM'
                ? 'bg-red-600 text-white'
                : step === 'EXECUTING' || step === 'REPORT'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-200 text-slate-500'
            }`}
          >
            2. Reauth &amp; Confirmation
          </span>
          <span className="text-slate-300">&rarr;</span>
          <span
            className={`px-2.5 py-1 rounded-full ${
              step === 'EXECUTING'
                ? 'bg-amber-500 text-white'
                : step === 'REPORT'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-200 text-slate-500'
            }`}
          >
            3. Execution &amp; Verification Report
          </span>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold flex items-center justify-between gap-3">
              <span className="flex items-start gap-2.5">
                <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{error}</span>
              </span>
              {step === 'BACKUP_PREVIEW' && !preview && (
                <button
                  type="button"
                  onClick={loadPreview}
                  className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold shrink-0 transition"
                >
                  Retry Preview
                </button>
              )}
            </div>
          )}

          {loadingPreview && step === 'BACKUP_PREVIEW' && (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
              <Loader2 className="w-7 h-7 animate-spin text-red-600" />
              <p className="text-xs font-semibold">
                Analyzing foreign-key dependencies and live database record counts...
              </p>
            </div>
          )}

          {/* STEP 1: BACKUP & DETAILED PREVIEW */}
          {!loadingPreview && preview && step === 'BACKUP_PREVIEW' && (
            <div className="space-y-5">
              {/* Mandatory Excel Backup Verification Card */}
              <div
                className={`p-4 rounded-xl border-2 ${
                  backupVerified
                    ? 'bg-emerald-50/70 border-emerald-300'
                    : 'bg-amber-50 border-amber-300'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <FileSpreadsheet
                        className={`w-5 h-5 ${
                          backupVerified ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      />
                      <h3 className="text-sm font-extrabold text-slate-900">
                        Step A: Mandatory Excel (.xlsx) Backup &amp; Integrity Check
                      </h3>
                    </div>
                    {backupVerified && activeBackup ? (
                      <div className="text-xs text-emerald-900 space-y-0.5">
                        <p className="font-bold flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          Verified Backup Ready: {activeBackup.backupCode}
                        </p>
                        <p className="text-[11px] text-emerald-800">
                          File: <span className="font-mono">{activeBackup.fileName}</span> ({formatBytes(activeBackup.fileSizeBytes)}) &bull; {activeBackup.totalRecords.toLocaleString()} records verified &bull; SHA-256: <span className="font-mono">{activeBackup.checksumSha256.slice(0, 16)}...</span>
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs text-amber-900">
                        Deletion is strictly blocked until a complete Excel backup of all affected records is generated and independently verified.
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {backupVerified && activeBackup && (
                      <button
                        type="button"
                        onClick={handleDownloadActiveBackup}
                        disabled={downloadingBackup}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 text-xs font-bold disabled:opacity-50 transition"
                      >
                        {downloadingBackup ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        Download .xlsx
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleGenerateBackup}
                      disabled={generatingBackup}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-50 transition"
                    >
                      {generatingBackup ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5" />
                      )}
                      {generatingBackup
                        ? 'Generating & Verifying...'
                        : backupVerified
                          ? 'Generate Fresh Backup'
                          : 'Generate & Verify Backup'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Impact KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-xl bg-red-50 border border-red-200">
                  <div className="text-[11px] font-bold uppercase text-red-700">
                    Estimated Records to Delete
                  </div>
                  <div className="text-2xl font-black text-red-900 mt-1">
                    {preview.totalEstimatedDeletions.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-red-700 mt-0.5">
                    Across {preview.definition.affectedTables.length} transactional table(s)
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                  <div className="text-[11px] font-bold uppercase text-amber-800">
                    Records to Zero (Preserved)
                  </div>
                  <div className="text-2xl font-black text-amber-950 mt-1">
                    {preview.totalEstimatedZeroUpdates.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-amber-800 mt-0.5">
                    Stock/balance fields zeroed, rows kept
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-[11px] font-bold uppercase text-emerald-700">
                    Protected Records Preserved
                  </div>
                  <div className="text-2xl font-black text-emerald-900 mt-1">
                    {preview.totalPreservedRecords.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-emerald-700 mt-0.5">
                    Products, profiles, admins &amp; settings
                  </div>
                </div>
              </div>

              {/* Affected Tables Breakdown */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                    <Database className="w-4 h-4 text-red-600" />
                    Execution Plan &amp; Affected Database Tables (Topological FK Order)
                  </h3>
                  <span className="text-[11px] font-semibold text-slate-500">
                    {preview.affectedTableCounts.length} ordered steps
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50/70 text-[11px] text-slate-500 uppercase border-b border-slate-100">
                      <tr>
                        <th className="px-4 py-2">#</th>
                        <th className="px-4 py-2">Table</th>
                        <th className="px-4 py-2">Action</th>
                        <th className="px-4 py-2">Scope / Filter</th>
                        <th className="px-4 py-2 text-right">Estimated Rows</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {preview.affectedTableCounts.map((row, i) => (
                        <tr key={`${row.table}-${i}`} className="hover:bg-slate-50/60">
                          <td className="px-4 py-2 text-slate-400 font-mono">{i + 1}</td>
                          <td className="px-4 py-2 font-mono font-bold text-slate-900">
                            {row.table}
                          </td>
                          <td className="px-4 py-2">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                                row.action === 'DELETE_ROWS'
                                  ? 'bg-red-100 text-red-800'
                                  : row.action === 'ZERO_STOCK' || row.action === 'ZERO_BALANCES'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-blue-100 text-blue-800'
                              }`}
                            >
                              {row.action}
                            </span>
                          </td>
                          <td className="px-4 py-2 text-slate-600 text-[11px]">
                            {row.filterDescription || 'All transactional rows'}
                          </td>
                          <td className="px-4 py-2 text-right font-mono font-bold text-slate-900">
                            {row.estimatedRecords.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Related Storage Objects & Dependencies / Warnings */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5">
                  <h4 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                    <HardDrive className="w-4 h-4 text-slate-600" />
                    Related Storage Objects
                  </h4>
                  <div className="space-y-2">
                    {preview.storageObjects.map((obj, idx) => (
                      <div key={idx} className="p-2.5 rounded-lg bg-white border border-slate-200 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-slate-800">{obj.source}</span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                              obj.status === 'PRESERVED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {obj.status} ({obj.estimatedObjectCount})
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">{obj.notes}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-red-200 bg-red-50/40 space-y-2.5">
                  <h4 className="text-xs font-extrabold text-red-900 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-red-600" />
                    Dependencies &amp; Execution Warnings
                  </h4>
                  <ul className="space-y-1.5 text-[11px] text-slate-700 list-disc pl-4">
                    {preview.definition.dependencies.map((d, i) => (
                      <li key={`dep-${i}`}>{d}</li>
                    ))}
                    {preview.definition.warnings.map((w, i) => (
                      <li key={`warn-${i}`} className="text-red-800 font-semibold">
                        {w}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: PASSWORD REAUTH & EXPLICIT TYPED CONFIRMATION */}
          {preview && step === 'CONFIRM' && (
            <form id="reset-confirm-form" onSubmit={handleExecuteReset} className="space-y-5">
              <div className="p-4 rounded-xl bg-red-50 border-2 border-red-300 space-y-2">
                <div className="flex items-center gap-2 text-red-900 font-extrabold text-sm">
                  <ShieldAlert className="w-5 h-5 text-red-600" />
                  Final Security Verification Required
                </div>
                <p className="text-xs text-red-800">
                  You are about to permanently execute <strong>{preview.definition.title}</strong> ({preview.totalEstimatedDeletions.toLocaleString()} row deletions, {preview.totalEstimatedZeroUpdates.toLocaleString()} zero-updates). Verified backup <span className="font-mono font-bold">{activeBackup?.backupCode}</span> is attached.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-red-600" />
                    Administrator Password Reauthentication
                  </label>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your current admin password"
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-red-600" />
                    Type Exact Confirmation Phrase
                  </label>
                  <input
                    type="text"
                    required
                    value={confirmationText}
                    onChange={(e) => setConfirmationText(e.target.value)}
                    placeholder={preview.definition.confirmationPhrase}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Must match exactly:{' '}
                    <code className="px-1.5 py-0.5 rounded bg-red-100 text-red-800 font-bold">
                      {preview.definition.confirmationPhrase}
                    </code>
                  </p>
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={acknowledgedIrreversible}
                  onChange={(e) => setAcknowledgedIrreversible(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-red-600"
                />
                <span className="text-xs text-slate-700">
                  I have reviewed the affected tables and verified backup{' '}
                  <strong className="font-mono">{activeBackup?.backupCode}</strong>, and I understand this transactional reset is permanent and cannot be undone from the admin panel.
                </span>
              </label>

              <div className="text-[11px] text-slate-400 font-mono">
                Idempotency Key: {idempotencyKey}
              </div>
            </form>
          )}

          {/* STEP 3: EXECUTING */}
          {step === 'EXECUTING' && (
            <div className="py-16 flex flex-col items-center justify-center gap-4 text-center">
              <Loader2 className="w-10 h-10 animate-spin text-red-600" />
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Executing Transactional Reset &amp; Verifying Integrity...
                </h3>
                <p className="text-xs text-slate-500 mt-1 max-w-md">
                  Financial write operations are locked while affected tables are cleared in strict foreign-key order and protected product catalogue tables are verified. Do not close this window.
                </p>
              </div>
            </div>
          )}

          {/* STEP 4: PERMANENT EXECUTION REPORT */}
          {step === 'REPORT' && report && (
            <div className="space-y-5">
              <div
                className={`p-4 rounded-xl border-2 flex items-start gap-3 ${
                  report.status === 'COMPLETED'
                    ? 'bg-emerald-50 border-emerald-300'
                    : 'bg-red-50 border-red-300'
                }`}
              >
                {report.status === 'COMPLETED' ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Reset Execution {report.status} &bull; {report.resetCode}
                  </h3>
                  <p className="text-xs text-slate-700">
                    Backup Reference: <span className="font-mono font-bold">{report.backupReference}</span>
                  </p>
                  {report.errorDetails && (
                    <p className="text-xs text-red-700 font-semibold">{report.errorDetails}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 space-y-2">
                  <h4 className="text-xs font-extrabold text-slate-900">
                    Deleted Record Counts
                  </h4>
                  <div className="space-y-1 text-xs">
                    {Object.entries(report.deletedCounts).map(([k, v]) => (
                      <div key={k} className="flex justify-between py-1 border-b border-slate-100">
                        <span className="font-mono text-slate-700">{k}</span>
                        <span className="font-mono font-bold text-slate-900">
                          {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-2">
                  <h4 className="text-xs font-extrabold text-emerald-900 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    Protected Catalogue &amp; Config Integrity
                  </h4>
                  {report.verification ? (
                    <div className="space-y-1 text-xs max-h-56 overflow-y-auto">
                      {Object.entries(report.verification.protectedDataIntegrity).map(
                        ([table, info]) => (
                          <div
                            key={table}
                            className="flex justify-between py-1 border-b border-emerald-100"
                          >
                            <span className="font-mono text-slate-700">{table}</span>
                            <span
                              className={`font-mono font-bold ${
                                info.intact ? 'text-emerald-700' : 'text-red-700'
                              }`}
                            >
                              {info.beforeCount} &rarr; {info.afterCount}{' '}
                              {info.intact ? 'INTACT' : 'CHANGED'}
                            </span>
                          </div>
                        )
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">No post-reset verification data.</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          {step === 'BACKUP_PREVIEW' && (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!backupVerified || loadingPreview || Boolean(preview?.activeLock.isLocked)}
                onClick={() => setStep('CONFIRM')}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold disabled:opacity-40 transition"
              >
                {backupVerified
                  ? 'Proceed to Security Confirmation'
                  : 'Verify Excel Backup First'}
              </button>
            </>
          )}

          {step === 'CONFIRM' && (
            <>
              <button
                type="button"
                onClick={() => setStep('BACKUP_PREVIEW')}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Back to Preview
              </button>
              <button
                type="submit"
                form="reset-confirm-form"
                disabled={!canSubmitExecution}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold disabled:opacity-40 transition"
              >
                Execute Permanent Reset
              </button>
            </>
          )}

          {step === 'REPORT' && (
            <div className="w-full flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold"
              >
                Close Report
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
