import crypto from 'crypto';
import ExcelJS from 'exceljs';
import { prisma as defaultPrisma } from '@/lib/prisma';
import { RESET_OPERATIONS } from './dependencyMap';
import { computeFinancialTotals, fetchStepRecordsForBackup } from './queryHelpers';
import {
  BackupSummary,
  BackupVerificationResult,
  ResetOperationType,
} from './types';

function sanitizeSheetName(raw: string, usedNames: Set<string>): string {
  // Excel sheet names max 31 chars and cannot contain []:*?/\
  let base = raw.replace(/[\[\]:*?\/\\]/g, '_').trim().slice(0, 28) || 'Sheet';
  let candidate = base;
  let idx = 1;
  while (usedNames.has(candidate)) {
    candidate = `${base.slice(0, 26)}_${idx}`;
    idx += 1;
  }
  usedNames.add(candidate);
  return candidate;
}

function serializeCellValue(val: any): string | number | boolean | null {
  if (val === null || val === undefined) return null;
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'number' || typeof val === 'boolean' || typeof val === 'string') return val;
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

function generateBackupCode(resetType: ResetOperationType): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  const shortCode = resetType.split('_')[0].slice(0, 4).toUpperCase();
  return `RST-BKP-${shortCode}-${datePart}-${rand}`;
}

export function formatBackupSummary(row: any): BackupSummary {
  return {
    id: row.id,
    backupCode: row.backupCode,
    resetType: row.resetType as ResetOperationType,
    fileName: row.fileName,
    fileSizeBytes: row.fileSizeBytes,
    checksumSha256: row.checksumSha256,
    status: row.status,
    totalRecords: row.totalRecords,
    recordCounts: safeJsonParse(row.recordCountsJson, {}),
    totals: safeJsonParse(row.totalsJson, {}),
    verification: safeJsonParse(row.verificationJson, null),
    isProtectedLastBackup: Boolean(row.isProtectedLastBackup),
    createdById: row.createdById,
    createdByEmail: row.createdByEmail || null,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  };
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Generates a complete multi-sheet XLSX backup of all records affected by a ResetOperationType,
 * independently re-parses the generated XLSX buffer to verify integrity & exact row counts,
 * and persists the verified backup in `reset_backups` (outside live transactional tables).
 */
export async function generateAndVerifyResetBackup(
  params: {
    resetType: ResetOperationType;
    adminId: string;
    adminEmail?: string | null;
  },
  db: any = defaultPrisma
): Promise<BackupSummary> {
  const def = RESET_OPERATIONS[params.resetType];
  if (!def) {
    throw new Error(`Unsupported reset operation type: ${params.resetType}`);
  }

  const backupCode = generateBackupCode(params.resetType);
  const timestamp = new Date().toISOString();
  const fileName = `need-electro-${params.resetType.toLowerCase()}-${backupCode}.xlsx`;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'NEED ELECTRO System Reset Center';
  workbook.created = new Date();
  workbook.modified = new Date();

  const usedSheetNames = new Set<string>(['Summary_Verification']);
  const summarySheet = workbook.addWorksheet('Summary_Verification');
  summarySheet.columns = [
    { header: 'Metric / Table', key: 'metric', width: 34 },
    { header: 'Value / Count', key: 'value', width: 28 },
    { header: 'Notes / Financial Totals', key: 'notes', width: 52 },
  ];

  summarySheet.addRow({ metric: 'Backup Code', value: backupCode, notes: 'Unique immutable backup identifier' });
  summarySheet.addRow({ metric: 'Reset Operation', value: def.title, notes: params.resetType });
  summarySheet.addRow({ metric: 'Generated At (UTC)', value: timestamp, notes: 'Pre-reset snapshot' });
  summarySheet.addRow({ metric: 'Administrator ID', value: params.adminId, notes: params.adminEmail || '' });
  summarySheet.addRow({ metric: '---', value: '---', notes: '---' });

  const recordCounts: Record<string, number> = {};
  const totals: Record<string, Record<string, number>> = {};
  const sheetToStepTable: Array<{
    sheetName: string;
    label: string;
    expectedRows: number;
    financialTotals: Record<string, number>;
  }> = [];

  let totalRecords = 0;

  for (const step of def.steps) {
    const rows = await fetchStepRecordsForBackup(db, step);
    const label = step.filterDescription ? `${step.table} (${step.stepKey})` : step.table;
    const sheetName = sanitizeSheetName(step.table.replace(/,\s*/g, '_'), usedSheetNames);
    const sheet = workbook.addWorksheet(sheetName);

    const stepTotals = computeFinancialTotals(rows, step.amountFields);
    recordCounts[label] = rows.length;
    if (Object.keys(stepTotals).length > 0) {
      totals[label] = stepTotals;
    }
    totalRecords += rows.length;

    if (rows.length > 0) {
      const headers = Object.keys(rows[0]);
      sheet.columns = headers.map((h) => ({
        header: h,
        key: h,
        width: Math.min(40, Math.max(14, h.length + 4)),
      }));

      for (const row of rows) {
        const serialized: Record<string, any> = {};
        for (const h of headers) {
          serialized[h] = serializeCellValue(row[h]);
        }
        sheet.addRow(serialized);
      }

      // Style header row
      sheet.getRow(1).font = { bold: true };
    } else {
      sheet.columns = [
        { header: 'status', key: 'status', width: 28 },
        { header: 'table', key: 'table', width: 28 },
        { header: 'rowCount', key: 'rowCount', width: 14 },
      ];
      // Keep 0 data rows beyond header so re-parse data row count equals 0
      sheet.getRow(1).font = { bold: true };
    }

    sheetToStepTable.push({
      sheetName,
      label,
      expectedRows: rows.length,
      financialTotals: stepTotals,
    });

    summarySheet.addRow({
      metric: label,
      value: rows.length,
      notes:
        Object.keys(stepTotals).length > 0
          ? JSON.stringify(stepTotals)
          : step.filterDescription || step.description,
    });
  }

  summarySheet.getRow(1).font = { bold: true };

  // Write XLSX to Buffer
  const arrayBuffer = await workbook.xlsx.writeBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const checksumSha256 = crypto.createHash('sha256').update(buffer).digest('hex');

  // INDEPENDENT VERIFICATION: Re-parse the generated XLSX buffer from scratch
  const verification = await verifyBackupBuffer({
    buffer,
    expectedChecksum: checksumSha256,
    expectedSheets: sheetToStepTable,
  });

  const status = verification.verified ? 'VERIFIED' : 'FAILED';

  // Store backup in isolated `reset_backups` table (never deleting the last verified backup)
  const saved = await db.resetBackup.create({
    data: {
      backupCode,
      resetType: params.resetType,
      createdById: params.adminId,
      createdByEmail: params.adminEmail || null,
      fileName,
      fileSizeBytes: buffer.byteLength,
      checksumSha256,
      status,
      recordCountsJson: JSON.stringify(recordCounts),
      totalsJson: JSON.stringify(totals),
      verificationJson: JSON.stringify(verification),
      totalRecords,
      fileData: buffer,
      isProtectedLastBackup: status === 'VERIFIED',
    },
  });

  return formatBackupSummary(saved);
}

/**
 * Independently re-reads an XLSX buffer with ExcelJS and verifies:
 * 1. SHA-256 checksum matches
 * 2. Every expected worksheet exists
 * 3. Data row count in every worksheet matches the expected count exactly
 */
export async function verifyBackupBuffer(params: {
  buffer: Buffer;
  expectedChecksum: string;
  expectedSheets: Array<{
    sheetName: string;
    label: string;
    expectedRows: number;
    financialTotals: Record<string, number>;
  }>;
}): Promise<BackupVerificationResult> {
  const errors: string[] = [];
  const actualChecksum = crypto.createHash('sha256').update(params.buffer).digest('hex');
  if (actualChecksum !== params.expectedChecksum) {
    errors.push('SHA-256 checksum mismatch after workbook serialization.');
  }

  const verifyWb = new ExcelJS.Workbook();
  try {
    await verifyWb.xlsx.load(params.buffer as any);
  } catch (err: any) {
    return {
      verified: false,
      verifiedAt: new Date().toISOString(),
      checksumSha256: actualChecksum,
      expectedTotalRecords: params.expectedSheets.reduce((acc, s) => acc + s.expectedRows, 0),
      verifiedTotalRecords: 0,
      expectedSheets: params.expectedSheets.map((s) => s.sheetName),
      verifiedSheets: [],
      perTableComparison: {},
      errors: [`Failed to re-parse XLSX workbook: ${err?.message || 'Unknown error'}`],
    };
  }

  const verifiedSheets = verifyWb.worksheets.map((ws) => ws.name);
  const perTableComparison: BackupVerificationResult['perTableComparison'] = {};
  let expectedTotalRecords = 0;
  let verifiedTotalRecords = 0;

  for (const item of params.expectedSheets) {
    expectedTotalRecords += item.expectedRows;
    const ws = verifyWb.getWorksheet(item.sheetName);
    if (!ws) {
      errors.push(`Missing expected worksheet "${item.sheetName}" for "${item.label}".`);
      perTableComparison[item.label] = {
        expectedRows: item.expectedRows,
        exportedRows: item.expectedRows,
        reParsedRows: 0,
        matched: false,
        financialTotals: item.financialTotals,
      };
      continue;
    }

    // Row 1 is always the header row; data rows = max(0, actualRowCount - 1)
    const reParsedRows = Math.max(0, ws.actualRowCount - 1);
    verifiedTotalRecords += reParsedRows;
    const matched = reParsedRows === item.expectedRows;
    if (!matched) {
      errors.push(
        `Row count mismatch for "${item.label}": expected ${item.expectedRows}, verified ${reParsedRows}.`
      );
    }

    perTableComparison[item.label] = {
      expectedRows: item.expectedRows,
      exportedRows: item.expectedRows,
      reParsedRows,
      matched,
      financialTotals: item.financialTotals,
    };
  }

  return {
    verified: errors.length === 0 && verifiedTotalRecords === expectedTotalRecords,
    verifiedAt: new Date().toISOString(),
    checksumSha256: actualChecksum,
    expectedTotalRecords,
    verifiedTotalRecords,
    expectedSheets: params.expectedSheets.map((s) => s.sheetName),
    verifiedSheets,
    perTableComparison,
    errors,
  };
}

/**
 * Verifies an existing backup record in DB before permitting any reset execution.
 * Re-hashes stored `fileData` and confirms `status === 'VERIFIED'` and checksum integrity.
 */
export async function verifyStoredBackupForExecution(
  backupId: string,
  expectedResetType: ResetOperationType,
  db: any = defaultPrisma
): Promise<{ valid: boolean; backup?: any; reason?: string }> {
  if (!backupId) {
    return { valid: false, reason: 'A verified Excel backup is required before executing any reset.' };
  }

  const backup = await db.resetBackup.findUnique({ where: { id: backupId } });
  if (!backup) {
    return { valid: false, reason: `Backup record "${backupId}" was not found.` };
  }

  if (backup.resetType !== expectedResetType) {
    return {
      valid: false,
      reason: `Backup "${backup.backupCode}" is for ${backup.resetType}, not ${expectedResetType}.`,
    };
  }

  if (backup.status !== 'VERIFIED') {
    return {
      valid: false,
      reason: `Backup "${backup.backupCode}" has status "${backup.status}". Only VERIFIED backups allow reset execution.`,
    };
  }

  if (!backup.fileData || backup.fileData.length === 0) {
    return {
      valid: false,
      reason: `Backup "${backup.backupCode}" binary payload is missing or empty.`,
    };
  }

  const buffer = Buffer.isBuffer(backup.fileData) ? backup.fileData : Buffer.from(backup.fileData);
  const actualChecksum = crypto.createHash('sha256').update(buffer).digest('hex');
  if (actualChecksum !== backup.checksumSha256) {
    return {
      valid: false,
      reason: `Backup "${backup.backupCode}" failed SHA-256 integrity verification.`,
    };
  }

  return { valid: true, backup };
}

export async function listResetBackups(
  limit = 25,
  db: any = defaultPrisma
): Promise<BackupSummary[]> {
  try {
    const rows = await db.resetBackup.findMany({
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        backupCode: true,
        resetType: true,
        createdById: true,
        createdByEmail: true,
        fileName: true,
        fileSizeBytes: true,
        checksumSha256: true,
        status: true,
        recordCountsJson: true,
        totalsJson: true,
        verificationJson: true,
        totalRecords: true,
        isProtectedLastBackup: true,
        createdAt: true,
      },
    });
    return rows.map(formatBackupSummary);
  } catch (err: any) {
    if (String(err?.code) === 'P2021' || String(err?.message || '').includes('reset_backups')) {
      return [];
    }
    throw err;
  }
}

export async function getLatestVerifiedBackup(
  resetType: ResetOperationType,
  db: any = defaultPrisma
): Promise<BackupSummary | null> {
  try {
    const row = await db.resetBackup.findFirst({
      where: { resetType, status: 'VERIFIED' },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        backupCode: true,
        resetType: true,
        createdById: true,
        createdByEmail: true,
        fileName: true,
        fileSizeBytes: true,
        checksumSha256: true,
        status: true,
        recordCountsJson: true,
        totalsJson: true,
        verificationJson: true,
        totalRecords: true,
        isProtectedLastBackup: true,
        createdAt: true,
      },
    });
    return row ? formatBackupSummary(row) : null;
  } catch (err: any) {
    if (String(err?.code) === 'P2021' || String(err?.message || '').includes('reset_backups')) {
      return null;
    }
    throw err;
  }
}
