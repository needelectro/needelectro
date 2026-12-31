'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Boxes, Building2, TrendingUp } from 'lucide-react';

export interface SalesTrendPoint {
  dateKey: string;
  label: string;
  sales: number;
  purchases: number;
  orders: number;
}

export interface CategoryDistributionItem {
  name: string;
  skuCount: number;
  stockUnits: number;
  valuation: number;
}

export interface BranchSummaryItem {
  id: string;
  name: string;
  district?: string;
  isHeadquarters?: boolean;
  warehouseCount: number;
  purchaseCount: number;
}

export function formatCompactBDT(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 10000000) return `${sign}৳${(abs / 10000000).toFixed(1)}Cr`;
  if (abs >= 100000) return `${sign}৳${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${sign}৳${(abs / 1000).toFixed(1)}k`;
  return `${sign}৳${Math.round(abs).toLocaleString()}`;
}

export function SalesPurchaseTrendChart({
  data,
  showPurchases = true,
}: {
  data: SalesTrendPoint[];
  showPurchases?: boolean;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div className="h-44 flex flex-col items-center justify-center text-xs text-slate-400">
        <TrendingUp className="w-5 h-5 mb-1.5 text-slate-300" />
        No sales or purchase activity recorded in the last 7 days.
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.sales || 0, showPurchases ? d.purchases || 0 : 0))
  );
  const totalSales7d = data.reduce((s, d) => s + (d.sales || 0), 0);
  const totalPurchases7d = data.reduce((s, d) => s + (d.purchases || 0), 0);
  const totalOrders7d = data.reduce((s, d) => s + (d.orders || 0), 0);

  const activePoint = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="space-y-3">
      {/* Compact Header Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#008CFF]" />
            <span className="text-slate-500 font-medium">7D Sales:</span>
            <span className="font-extrabold text-[#002B5B]">৳{Math.round(totalSales7d).toLocaleString()}</span>
            <span className="text-[10px] text-slate-400">({totalOrders7d} orders)</span>
          </div>
          {showPurchases && (
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#002B5B]" />
              <span className="text-slate-500 font-medium">7D Purchases:</span>
              <span className="font-extrabold text-slate-800">৳{Math.round(totalPurchases7d).toLocaleString()}</span>
            </div>
          )}
        </div>
        {activePoint ? (
          <div className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
            {activePoint.label} ({activePoint.dateKey}): Sales ৳{Math.round(activePoint.sales).toLocaleString()}
            {showPurchases ? ` · Purchases ৳${Math.round(activePoint.purchases).toLocaleString()}` : ''}
          </div>
        ) : (
          <span className="text-[10px] text-slate-400">Last 7 days · Hover bars for daily totals</span>
        )}
      </div>

      {/* Responsive Clean Bar Chart */}
      <div className="relative pt-2">
        <div className="grid grid-cols-7 gap-1.5 sm:gap-3 items-end h-36 sm:h-40 border-b border-slate-200 pb-2 px-1">
          {data.map((point, idx) => {
            const salesHeight = point.sales > 0 ? Math.max(6, Math.round((point.sales / maxVal) * 100)) : 2;
            const purchaseHeight =
              point.purchases > 0 ? Math.max(6, Math.round((point.purchases / maxVal) * 100)) : 2;
            const isHovered = hoveredIdx === idx;

            return (
              <div
                key={point.dateKey}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className={`flex flex-col items-center justify-end h-full rounded-lg px-0.5 transition-colors cursor-default ${
                  isHovered ? 'bg-slate-50' : ''
                }`}
              >
                <div className="w-full flex items-end justify-center gap-1 flex-1 min-h-0 pt-2">
                  <div
                    style={{ height: `${salesHeight}%` }}
                    className={`w-3 sm:w-4 rounded-t-md transition-all ${
                      point.sales > 0
                        ? isHovered
                          ? 'bg-[#0267C1]'
                          : 'bg-[#008CFF]'
                        : 'bg-slate-100'
                    }`}
                    title={`${point.label} Sales: ৳${Math.round(point.sales).toLocaleString()}`}
                  />
                  {showPurchases && (
                    <div
                      style={{ height: `${purchaseHeight}%` }}
                      className={`w-3 sm:w-4 rounded-t-md transition-all ${
                        point.purchases > 0
                          ? isHovered
                            ? 'bg-slate-700'
                            : 'bg-[#002B5B]'
                          : 'bg-slate-100'
                      }`}
                      title={`${point.label} Purchases: ৳${Math.round(point.purchases).toLocaleString()}`}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-3 pt-1.5 px-1">
          {data.map((point) => (
            <div key={point.dateKey} className="text-center">
              <p className="text-[10px] font-bold text-slate-600">{point.label}</p>
              <p className="text-[9px] text-slate-400 truncate">
                {point.sales > 0 ? formatCompactBDT(point.sales) : '৳0'}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function InventoryDistributionChart({
  categories,
  stockValuation,
  stockRetailValuation,
  availableStock,
  lowStock,
  outOfStock,
}: {
  categories: CategoryDistributionItem[];
  stockValuation: number;
  stockRetailValuation: number;
  availableStock: number;
  lowStock: number;
  outOfStock: number;
}) {
  const maxVal = Math.max(1, ...categories.map((c) => c.valuation || 0));

  return (
    <div className="space-y-3">
      {/* Valuation Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="bg-slate-50 border border-slate-200/70 rounded-lg p-2.5">
          <p className="text-[10px] font-bold uppercase text-slate-500">Cost Valuation</p>
          <p className="text-sm font-black text-[#002B5B] mt-0.5">{formatCompactBDT(stockValuation)}</p>
        </div>
        <div className="bg-slate-50 border border-slate-200/70 rounded-lg p-2.5">
          <p className="text-[10px] font-bold uppercase text-slate-500">Retail Value</p>
          <p className="text-sm font-black text-[#008CFF] mt-0.5">{formatCompactBDT(stockRetailValuation)}</p>
        </div>
        <div className="bg-slate-50 border border-slate-200/70 rounded-lg p-2.5">
          <p className="text-[10px] font-bold uppercase text-slate-500">Available Units</p>
          <p className="text-sm font-black text-slate-900 mt-0.5">{availableStock.toLocaleString()}</p>
        </div>
        <div className="bg-slate-50 border border-slate-200/70 rounded-lg p-2.5">
          <p className="text-[10px] font-bold uppercase text-slate-500">Low / Out SKUs</p>
          <p className="text-sm font-black text-slate-900 mt-0.5">
            <span className={lowStock > 0 ? 'text-amber-600' : ''}>{lowStock}</span>
            <span className="text-slate-300 mx-1">/</span>
            <span className={outOfStock > 0 ? 'text-red-600' : ''}>{outOfStock}</span>
          </p>
        </div>
      </div>

      {/* Category Distribution Bars */}
      {categories.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-400">
          <Boxes className="w-5 h-5 mx-auto mb-1 text-slate-300" />
          No categorized inventory stock available yet.
        </div>
      ) : (
        <div className="space-y-2">
          {categories.map((cat) => {
            const pct = Math.max(4, Math.round((cat.valuation / maxVal) * 100));
            return (
              <div key={cat.name} className="space-y-1">
                <div className="flex items-center justify-between text-[11px] gap-2">
                  <span className="font-semibold text-slate-800 truncate">{cat.name}</span>
                  <span className="text-slate-500 shrink-0 font-mono text-[10px]">
                    {cat.stockUnits.toLocaleString()} units ·{' '}
                    <strong className="text-[#002B5B]">৳{Math.round(cat.valuation).toLocaleString()}</strong>
                  </span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${pct}%` }}
                    className="h-full bg-[#008CFF] rounded-full transition-all"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ReceivablesPayablesPanel({
  customerOutstanding,
  emiOutstanding,
  supplierPayables,
  pendingPayoutLiabilities,
  technicianCommissions,
  platformCommissions,
  monthlyRevenue,
  monthlyExpenses,
}: {
  customerOutstanding: number;
  emiOutstanding: number;
  supplierPayables: number;
  pendingPayoutLiabilities: number;
  technicianCommissions: number;
  platformCommissions: number;
  monthlyRevenue: number;
  monthlyExpenses: number;
}) {
  const maxBalance = Math.max(1, customerOutstanding, supplierPayables, pendingPayoutLiabilities);

  const rows = [
    {
      label: 'Customer Outstanding (Orders + EMI)',
      value: customerOutstanding,
      sub: emiOutstanding > 0 ? `Includes ৳${emiOutstanding.toLocaleString()} EMI receivable` : 'Unpaid customer invoices',
      barColor: 'bg-[#008CFF]',
      href: '/admin/payments',
    },
    {
      label: 'Supplier Payables Due',
      value: supplierPayables,
      sub: 'Outstanding vendor balances from purchases',
      barColor: 'bg-[#002B5B]',
      href: '/admin/purchases?tab=suppliers',
    },
    {
      label: 'Pending Technician Payouts',
      value: pendingPayoutLiabilities,
      sub: 'Awaiting withdrawal settlement',
      barColor: 'bg-amber-500',
      href: '/admin/technicians',
    },
  ];

  return (
    <div className="space-y-3.5">
      <div className="space-y-2.5">
        {rows.map((r) => {
          const width = r.value > 0 ? Math.max(5, Math.round((r.value / maxBalance) * 100)) : 2;
          return (
            <Link
              key={r.label}
              href={r.href}
              className="block p-2.5 rounded-lg border border-slate-200/70 hover:border-[#008CFF]/50 hover:bg-slate-50/70 transition"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-800 truncate">{r.label}</span>
                <span className="font-mono font-black text-[#002B5B] shrink-0 flex items-center gap-1">
                  ৳{Math.round(r.value).toLocaleString()}
                  <ArrowUpRight className="w-3 h-3 text-slate-400" />
                </span>
              </div>
              <p className="text-[10px] text-slate-500 mt-0.5">{r.sub}</p>
              <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden mt-2">
                <div style={{ width: `${width}%` }} className={`h-full rounded-full ${r.barColor}`} />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Monthly Cash & Service Commission Breakdown */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
        <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-200/70">
          <p className="text-[10px] font-bold text-slate-500">Month Revenue</p>
          <p className="text-xs sm:text-sm font-black text-emerald-700 mt-0.5">
            ৳{Math.round(monthlyRevenue).toLocaleString()}
          </p>
        </div>
        <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-200/70">
          <p className="text-[10px] font-bold text-slate-500">Month Expenses</p>
          <p className="text-xs sm:text-sm font-black text-slate-800 mt-0.5">
            ৳{Math.round(monthlyExpenses).toLocaleString()}
          </p>
        </div>
        <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-200/70">
          <p className="text-[10px] font-bold text-slate-500">Tech Share (85%)</p>
          <p className="text-xs sm:text-sm font-black text-slate-800 mt-0.5">
            ৳{Math.round(technicianCommissions).toLocaleString()}
          </p>
        </div>
        <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-200/70">
          <p className="text-[10px] font-bold text-slate-500">Platform (15%)</p>
          <p className="text-xs sm:text-sm font-black text-[#008CFF] mt-0.5">
            ৳{Math.round(platformCommissions).toLocaleString()}
          </p>
        </div>
      </div>
    </div>
  );
}

export function BranchOverviewList({ branches }: { branches: BranchSummaryItem[] }) {
  if (!branches || branches.length === 0) {
    return (
      <div className="py-6 text-center text-xs text-slate-400">
        <Building2 className="w-5 h-5 mx-auto mb-1 text-slate-300" />
        No active branches configured yet.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {branches.map((b) => (
        <Link
          key={b.id}
          href="/admin/branches"
          className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200/80 hover:border-[#008CFF]/50 hover:bg-slate-50/70 transition"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-900 truncate">{b.name}</span>
              {b.isHeadquarters && (
                <span className="px-1.5 py-0.2 rounded bg-[#EFF7FF] text-[#008CFF] text-[9px] font-extrabold uppercase shrink-0">
                  HQ
                </span>
              )}
            </div>
            <p className="text-[10px] text-slate-500 mt-0.5">
              {b.district || 'Active Branch'} · {b.warehouseCount} warehouse{b.warehouseCount === 1 ? '' : 's'}
            </p>
          </div>
          <span className="text-[11px] font-mono font-bold text-[#002B5B] bg-slate-100 px-2 py-0.5 rounded-md shrink-0">
            {b.purchaseCount} POs
          </span>
        </Link>
      ))}
    </div>
  );
}
