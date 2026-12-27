import crypto from 'crypto';
import ExcelJS from 'exceljs';
import type { PrismaClient } from '@prisma/client';
import {
  RESET_OPERATIONS,
  type ResetOperationType,
  getRuleWhereClause,
} from './config';

export interface BackupVerificationSummary {
  backupId: string;
  backupCode: string;
  resetType: ResetOperationType;
  fileName: string;
  fileSizeBytes: number;
  sha256Checksum: string;
  affectedTables: string[];
  recordCounts: Record<string, number>;
  financialTotals: Record<string, number>;
  totalRecords: number;
  verified: boolean;
  verificationNotes: string;
  createdById: string;
  createdByName: string;
  createdAt: string;
}

function makeBackupCode(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `BKP-${y}${m}${d}-${rand}`;
}

function sanitizeSheetName(name: string): string {
  // Excel sheet names max 31 chars, no []:*?/\
  return name.replace(/[\[\]\:\*\?\/\\]/g, '_').slice(0, 31);
}

function flattenCellValue(val: unknown): string | number | boolean | null {
  if (val === null || val === undefined) return null;
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'number' || typeof val === 'boolean' || typeof val === 'string') {
    return val;
  }
  return JSON.stringify(val);
}

function sumNumericField(rows: Record<string, any>[], field: string): number {
  let total = 0;
  for (const row of rows) {
    const val = Number(row?.[field] ?? 0);
    if (Number.isFinite(val)) total += val;
  }
  return Math.round(total * 100) / 100;
}

/**
 * Generates a complete multi-sheet XLSX backup of all records affected by `resetType`,
 * verifies the workbook by re-parsing it and confirming exact row counts & SHA-256 hash,
 * and persists it in the dedicated `reset_backups` table outside live transactional tables.
 */
export async function generateAndVerifyBackup(
  db: PrismaClient,
  resetType: ResetOperationType,
  admin: { id: string; name: string }
): Promise<BackupVerificationSummary> {
  const op = RESET_OPERATIONS[resetType];
  if (!op) {
    throw new Error(`Invalid reset operation type: ${resetType}`);
  }

  const backupCode = makeBackupCode();
  const timestampSlug = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `need-electro-${resetType.toLowerCase()}-${timestampSlug}.xlsx`;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = `NEED ELECTRO Admin (${admin.name})`;
  workbook.created = new Date();
  workbook.modified = new Date();

  const summarySheet = workbook.addWorksheet('Backup_Summary');
  summarySheet.columns = [
    { header: 'Field / Table', key: 'label', width: 34 },
    { header: 'Value / Record Count', key: 'value', width: 28 },
    { header: 'Action / Notes', key: 'notes', width: 52 },
  ];

  const recordCounts: Record<string, number> = {};
  const financialTotals: Record<string, number> = {};
  const exportedSheetRowCounts: Record<string, number> = {};
  const affectedTables: string[] = [];
  let totalRecords = 0;

  // Export each affected table into its own worksheet
  for (const rule of op.tableRules) {
    const delegate = (db as any)[rule.model];
    if (!delegate || typeof delegate.findMany !== 'function') {
      throw new Error(`Prisma delegate missing for model "${rule.model}"`);
    }

    const where =
      rule.action === 'DELETE_FILTERED'
        ? getRuleWhereClause(resetType, rule.model)
        : undefined;

    const rows: Record<string, any>[] = await delegate.findMany({
      ...(where ? { where } : {}),
    });

    const tableKey = rule.tableName;
    affectedTables.push(tableKey);
    recordCounts[tableKey] = rows.length;
    totalRecords += rows.length;

    // Compute financial & valuation totals for verification
    if (rule.model === 'order') {
      financialTotals.ordersTotalAmount = sumNumericField(rows, 'totalAmount');
      financialTotals.ordersSubtotal = sumNumericField(rows, 'subtotal');
    } else if (rule.model === 'subOrder') {
      financialTotals.subOrdersSubtotal = sumNumericField(rows, 'subtotal');
      financialTotals.subOrdersCommission = sumNumericField(rows, 'commissionAmount');
    } else if (rule.model === 'booking') {
      financialTotals.bookingsTotalAmount = sumNumericField(rows, 'totalAmount');
    } else if (rule.model === 'serviceInvoice') {
      financialTotals.serviceInvoicesTotal = sumNumericField(rows, 'totalAmount');
    } else if (rule.model === 'servicePayment') {
      financialTotals.servicePaymentsTotal = sumNumericField(rows, 'amount');
    } else if (rule.model === 'emiAccount') {
      financialTotals.emiFinancedTotal = sumNumericField(rows, 'financedAmount');
    } else if (rule.model === 'emiInstallment') {
      financialTotals.emiInstallmentsPaidTotal = sumNumericField(rows, 'paidAmount');
    } else if (rule.model === 'technicianEarnings') {
      financialTotals.technicianEarningsTotal = sumNumericField(rows, 'technicianAmount');
      financialTotals.platformFeesTotal = sumNumericField(rows, 'platformFee');
    } else if (rule.model === 'walletTransaction') {
      financialTotals.walletTransactionsTotal = sumNumericField(rows, 'amount');
    } else if (rule.model === 'payoutRequest') {
      financialTotals.payoutRequestsTotal = sumNumericField(rows, 'amount');
    } else if (rule.model === 'product') {
      let stockUnits = 0;
      let stockValuation = 0;
      for (const r of rows) {
        const qty = Math.max(0, Number(r.stock ?? 0));
        stockUnits += qty;
        stockValuation += qty * Number(r.price ?? 0);
      }
      financialTotals.productStockUnitsBeforeReset = stockUnits;
      financialTotals.productStockValuationBDT = Math.round(stockValuation * 100) / 100;
    } else if (rule.model === 'part') {
      let partUnits = 0;
      let partValuation = 0;
      for (const r of rows) {
        const qty = Math.max(0, Number(r.stock ?? 0));
        partUnits += qty;
        partValuation += qty * Number(r.costPrice ?? r.price ?? 0);
      }
      financialTotals.partStockUnitsBeforeReset = partUnits;
      financialTotals.partStockValuationBDT = Math.round(partValuation * 100) / 100;
    }

    const sheetName = sanitizeSheetName(tableKey);
    const sheet = workbook.addWorksheet(sheetName);
    exportedSheetRowCounts[sheetName] = rows.length;

    if (rows.length > 0) {
      const headers = Object.keys(rows[0]);
      sheet.columns = headers.map((h) => ({
        header: h,
        key: h,
        width: Math.min(40, Math.max(14, h.length + 4)),
      }));
      sheet.getRow(1).font = { bold: true };

      for (const row of rows) {
        const flat: Record<string, any> = {};
        for (const h of headers) {
          flat[h] = flattenCellValue(row[h]);
        }
        sheet.addRow(flat);
      }
    } else {
      sheet.columns = [{ header: 'Status', key: 'status', width: 42 }];
      sheet.getRow(1).font = { bold: true };
    }
  }

  // Populate Summary sheet
  summarySheet.getRow(1).font = { bold: true };
  summarySheet.addRow({ label: 'Backup Code', value: backupCode, notes: 'Unique immutable backup identifier' });
  summarySheet.addRow({ label: 'Reset Operation', value: op.title, notes: op.type });
  summarySheet.addRow({ label: 'Generated By', value: admin.name, notes: `Admin ID: ${admin.id}` });
  summarySheet.addRow({ label: 'Generated At (UTC)', value: new Date().toISOString(), notes: 'Pre-reset snapshot' });
  summarySheet.addRow({ label: 'Total Exported Records', value: totalRecords, notes: `Across ${affectedTables.length} affected tables` });
  summarySheet.addRow({ label: '', value: '', notes: '' });
  summarySheet.addRow({ label: '--- TABLE RECORD COUNTS ---', value: '', notes: '' });
  for (const rule of op.tableRules) {
    summarySheet.addRow({
      label: rule.tableName,
      value: recordCounts[rule.tableName] ?? 0,
      notes: `${rule.action}: ${rule.description}`,
    });
  }
  summarySheet.addRow({ label: '', value: '', notes: '' });
  summarySheet.addRow({ label: '--- FINANCIAL & VALUATION TOTALS ---', value: '', notes: op.financialSummaryLabel });
  for (const [k, v] of Object.entries(financialTotals)) {
    summarySheet.addRow({ label: k, value: v, notes: 'Verified pre-reset aggregate' });
  }

  // Write to Buffer
  const rawBuffer = await workbook.xlsx.writeBuffer();
  const buffer = Buffer.from(rawBuffer as ArrayBuffer);
  const sha256Checksum = crypto.createHash('sha256').update(buffer).digest('hex');

  // INTEGRITY VERIFICATION: Re-parse generated XLSX buffer and verify every sheet & row count
  const verificationErrors: string[] = [];
  if (buffer.length < 100 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
    verificationErrors.push('Invalid XLSX ZIP signature or empty workbook buffer.');
  }

  try {
    const verifyWb = new ExcelJS.Workbook();
    await verifyWb.xlsx.load(buffer as any);

    if (!verifyWb.getWorksheet('Backup_Summary')) {
      verificationErrors.push('Missing Backup_Summary worksheet in generated workbook.');
    }

    for (const [sheetName, expectedRows] of Object.entries(exportedSheetRowCounts)) {
      const ws = verifyWb.getWorksheet(sheetName);
      if (!ws) {
        verificationErrors.push(`Missing worksheet "${sheetName}" in verified workbook.`);
        continue;
      }
      // Header is row 1; actual data rows = max(0, actualRowCount - 1)
      const actualDataRows = Math.max(0, ws.actualRowCount - 1);
      if (actualDataRows !== expectedRows) {
        verificationErrors.push(
          `Row count mismatch on "${sheetName}": expected ${expectedRows}, verified ${actualDataRows}.`
        );
      }
    }
  } catch (err: any) {
    verificationErrors.push(`XLSX re-parse integrity check failed: ${err?.message || String(err)}`);
  }

  const verified = verificationErrors.length === 0;
  const verificationNotes = verified
    ? `Verified ${totalRecords} records across ${affectedTables.length} worksheets. SHA-256: ${sha256Checksum.slice(0, 16)}...`
    : `VERIFICATION FAILED: ${verificationErrors.join(' | ')}`;

  const saved = await db.resetBackup.create({
    data: {
      backupCode,
      resetType,
      fileName,
      fileSizeBytes: buffer.length,
      sha256Checksum,
      fileDataBase64: buffer.toString('base64'),
      affectedTables: JSON.stringify(affectedTables),
      recordCounts: JSON.stringify(recordCounts),
      financialTotals: JSON.stringify(financialTotals),
      totalRecords,
      verified,
      verificationNotes,
      createdById: admin.id,
      createdByName: admin.name,
    },
  });

  if (!verified) {
    throw new Error(`Backup verification failed (${backupCode}): ${verificationNotes}`);
  }

  return {
    backupId: saved.id,
    backupCode: saved.backupCode,
    resetType: saved.resetType as ResetOperationType,
    fileName: saved.fileName,
    fileSizeBytes: saved.fileSizeBytes,
    sha256Checksum: saved.sha256Checksum,
    affectedTables,
    recordCounts,
    financialTotals,
    totalRecords: saved.totalRecords,
    verified: saved.verified,
    verificationNotes: saved.verificationNotes || '',
    createdById: saved.createdById,
    createdByName: saved.createdByName,
    createdAt: saved.createdAt.toISOString(),
  };
}

/**
 * Verifies an existing stored backup before allowing any destructive reset to proceed.
 * Re-computes SHA-256 over the stored XLSX bytes and confirms resetType and verified flag.
 */
export async function verifyStoredBackupIntegrity(
  db: PrismaClient,
  backupId: string,
  expectedResetType: ResetOperationType
): Promise<{
  valid: boolean;
  error?: string;
  backup?: {
    id: string;
    backupCode: string;
    fileName: string;
    totalRecords: number;
    sha256Checksum: string;
    recordCounts: Record<string, number>;
    financialTotals: Record<string, number>;
  };
}> {
  if (!backupId || typeof backupId !== 'string') {
    return { valid: false, error: 'A verified Excel backup ID is strictly required before executing any reset.' };
  }

  const backup = await db.resetBackup.findUnique({ where: { id: backupId } });
  if (!backup) {
    return { valid: false, error: `Backup record "${backupId}" not found. Generate a fresh backup first.` };
  }

  if (backup.resetType !== expectedResetType) {
    return {
      valid: false,
      error: `Backup "${backup.backupCode}" was created for ${backup.resetType}, not ${expectedResetType}.`,
    };
  }

  if (!backup.verified) {
    return {
      valid: false,
      error: `Backup "${backup.backupCode}" did not pass integrity verification and cannot be used for reset.`,
    };
  }

  const buffer = Buffer.from(backup.fileDataBase64, 'base64');
  if (buffer.length !== backup.fileSizeBytes) {
    return {
      valid: false,
      error: `Backup "${backup.backupCode}" byte size mismatch (${buffer.length} vs ${backup.fileSizeBytes}).`,
    };
  }

  const recomputedHash = crypto.createHash('sha256').update(buffer).digest('hex');
  if (recomputedHash !== backup.sha256Checksum) {
    return {
      valid: false,
      error: `Backup "${backup.backupCode}" SHA-256 checksum verification failed. File may be corrupted.`,
    };
  }

  return {
    valid: true,
    backup: {
      id: backup.id,
      backupCode: backup.backupCode,
      fileName: backup.fileName,
      totalRecords: backup.totalRecords,
      sha256Checksum: backup.sha256Checksum,
      recordCounts: JSON.parse(backup.recordCounts || '{}'),
      financialTotals: JSON.parse(backup.financialTotals || '{}'),
    },
  };
}
