import { PROTECTED_DATA_MANIFEST } from './dependencyMap';
import { ResetStepDefinition } from './types';

export interface ProtectedTableSummaryRow {
  table: string;
  category: string;
  recordCount: number;
  protectionNote: string;
}

/**
 * Counts all permanently protected tables in a single PostgreSQL UNION ALL round-trip
 * (avoiding 15 concurrent pooler queries on Cloudflare Workers / Supabase),
 * with an automatic fallback to per-model Prisma counts for mock/non-Postgres clients.
 */
export async function countProtectedTablesSummary(
  db: any
): Promise<ProtectedTableSummaryRow[]> {
  if (typeof db?.$queryRawUnsafe === 'function') {
    try {
      const unionSql = PROTECTED_DATA_MANIFEST.map(
        (item) => `SELECT '${item.table}' AS "tableName", COUNT(*)::int AS "cnt" FROM "${item.table}"`
      ).join(' UNION ALL ');
      const rows = (await db.$queryRawUnsafe(unionSql)) as Array<{
        tableName: string;
        cnt: number | bigint | string;
      }>;
      const countMap = new Map<string, number>();
      for (const r of rows || []) {
        countMap.set(r.tableName, Number(r.cnt) || 0);
      }
      return PROTECTED_DATA_MANIFEST.map((item) => ({
        table: item.table,
        category: item.category,
        recordCount: countMap.get(item.table) ?? 0,
        protectionNote: item.protectionNote,
      }));
    } catch {
      // Fallback to individual Prisma delegate counts below
    }
  }

  return Promise.all(
    PROTECTED_DATA_MANIFEST.map(async (item) => {
      const delegate = db[item.prismaModel];
      const recordCount = delegate ? await delegate.count() : 0;
      return {
        table: item.table,
        category: item.category,
        recordCount,
        protectionNote: item.protectionNote,
      };
    })
  );
}

/**
 * Single source of truth for step-specific Prisma `where` clauses.
 * Ensures Backup, Preview, Execution, and Post-Reset Verification
 * always inspect and operate on the exact same record set.
 */
export function getStepWhereClause(step: ResetStepDefinition): Record<string, any> | undefined {
  switch (step.stepKey) {
    case 'sales_del_sale_stock_movements':
      return {
        OR: [
          { reason: { in: ['SALE', 'RETURN'] } },
          { referenceType: { in: ['ORDER', 'RETURN'] } },
        ],
      };

    case 'purchase_del_stock_movements':
      return {
        OR: [
          { reason: 'PURCHASE' },
          { referenceType: 'PURCHASE_ORDER' },
        ],
      };

    case 'expense_del_wallet_outflows':
      return {
        type: { in: ['WITHDRAWAL', 'COMMISSION', 'ADJUSTMENT', 'BONUS'] },
      };

    case 'expense_del_damage_writeoffs':
      return {
        reason: 'DAMAGE',
      };

    case 'acct_unlink_service_warranty_invoice':
      return {
        invoiceId: { not: null },
      };

    case 'sales_unlink_reviews':
    case 'full_unlink_reviews':
      return {
        bookingId: { not: null },
      };

    default:
      return undefined;
  }
}

export async function countStepRecords(db: any, step: ResetStepDefinition): Promise<number> {
  if (step.action === 'ZERO_STOCK') {
    const [prodCount, partCount] = await Promise.all([
      db.product.count({ where: { stock: { not: 0 } } }),
      db.part.count({ where: { stock: { not: 0 } } }),
    ]);
    return prodCount + partCount;
  }

  if (step.action === 'ZERO_BALANCES') {
    const [techCount, sellerCount] = await Promise.all([
      db.technicianProfile.count({
        where: {
          OR: [
            { walletBalance: { not: 0 } },
            { totalWithdrawn: { not: 0 } },
            { totalCompletedJobs: { not: 0 } },
          ],
        },
      }),
      db.sellerProfile.count({
        where: {
          OR: [{ walletBalance: { not: 0 } }, { totalEarned: { not: 0 } }],
        },
      }),
    ]);
    return techCount + sellerCount;
  }

  const where = getStepWhereClause(step);
  const delegate = db[step.prismaModel];
  if (!delegate) {
    throw new Error(`Unknown Prisma delegate "${step.prismaModel}" for step "${step.stepKey}"`);
  }
  return delegate.count(where ? { where } : undefined);
}

export async function fetchStepRecordsForBackup(
  db: any,
  step: ResetStepDefinition
): Promise<Array<Record<string, any>>> {
  if (step.action === 'ZERO_STOCK') {
    const [products, parts] = await Promise.all([
      db.product.findMany({
        select: {
          id: true,
          sku: true,
          name: true,
          stock: true,
          price: true,
          discountPrice: true,
          categoryId: true,
          brandId: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
      db.part.findMany({
        select: {
          id: true,
          sku: true,
          name: true,
          stock: true,
          price: true,
          costPrice: true,
          unit: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    return [
      ...products.map((p: any) => ({ entityType: 'Product', ...p })),
      ...parts.map((p: any) => ({ entityType: 'Part', ...p })),
    ];
  }

  if (step.action === 'ZERO_BALANCES') {
    const [techs, sellers] = await Promise.all([
      db.technicianProfile.findMany({
        select: {
          id: true,
          userId: true,
          walletBalance: true,
          totalWithdrawn: true,
          totalCompletedJobs: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
      db.sellerProfile.findMany({
        select: {
          id: true,
          businessName: true,
          walletBalance: true,
          totalEarned: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    return [
      ...techs.map((t: any) => ({ entityType: 'TechnicianProfile', ...t })),
      ...sellers.map((s: any) => ({ entityType: 'SellerProfile', ...s })),
    ];
  }

  const where = getStepWhereClause(step);
  const delegate = db[step.prismaModel];
  if (!delegate) {
    throw new Error(`Unknown Prisma delegate "${step.prismaModel}" for step "${step.stepKey}"`);
  }
  return delegate.findMany(where ? { where } : undefined);
}

export function computeFinancialTotals(
  rows: Array<Record<string, any>>,
  amountFields?: string[]
): Record<string, number> {
  const totals: Record<string, number> = {};
  if (!amountFields || amountFields.length === 0) return totals;

  for (const field of amountFields) {
    let sum = 0;
    for (const row of rows) {
      const val = Number(row[field]);
      if (Number.isFinite(val)) sum += val;
    }
    totals[field] = Math.round(sum * 100) / 100;
  }
  return totals;
}
