'use client';

import React, { useState } from 'react';
import { Printer, Share2, Download, X, CheckCircle2, Plus } from 'lucide-react';
import { BUSINESS_CONFIG } from '@/lib/config/business';

export interface InvoiceItemData {
  name: string;
  sku?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface OfficialInvoiceData {
  invoiceNumber: string;
  createdAt: string | Date;
  status?: string;
  customer: {
    name: string;
    phone?: string;
    email?: string;
    address?: string;
  };
  items: InvoiceItemData[];
  subtotal: number;
  discount?: number;
  additionalCharge?: number;
  grandTotal: number;
  paymentMethod: string;
  paymentStatus: string;
  transactionRef?: string | null;
  amountReceived?: number;
  changeAmount?: number;
  remainingBalance?: number;
  paymentSplits?: Array<{ method: string; amount: number; trxId?: string }>;
  emiAccountNumber?: string | null;
  cashierName?: string;
}

interface OfficialInvoiceModalProps {
  invoice: OfficialInvoiceData | null;
  onClose: () => void;
  onNewSale?: () => void;
}

export default function OfficialInvoiceModal({
  invoice,
  onClose,
  onNewSale,
}: OfficialInvoiceModalProps) {
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  if (!invoice) return null;

  const formattedDate = new Date(invoice.createdAt).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    // Open clean printable invoice view where user can save as PDF on mobile & desktop
    const printWin = window.open('', '_blank', 'width=800,height=900');
    if (!printWin) {
      window.print();
      return;
    }

    const itemsRows = invoice.items
      .map(
        (it) => `
      <tr>
        <td style="padding:8px 6px;border-bottom:1px solid #e2e8f0;">
          <strong>${it.name}</strong>${it.sku ? `<div style="font-size:11px;color:#64748b;">SKU: ${it.sku}</div>` : ''}
        </td>
        <td style="padding:8px 6px;border-bottom:1px solid #e2e8f0;text-align:center;">${it.quantity}</td>
        <td style="padding:8px 6px;border-bottom:1px solid #e2e8f0;text-align:right;">৳${Number(it.unitPrice).toLocaleString()}</td>
        <td style="padding:8px 6px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;">৳${Number(it.totalPrice).toLocaleString()}</td>
      </tr>`
      )
      .join('');

    printWin.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>Invoice ${invoice.invoiceNumber} - ${BUSINESS_CONFIG.brand.name}</title>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <style>
    body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0f172a;margin:24px;font-size:13px;}
    .head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #002B5B;padding-bottom:12px;margin-bottom:16px;}
    table{width:100%;border-collapse:collapse;margin-top:12px;}
    th{background:#f8fafc;text-align:left;padding:8px 6px;font-size:11px;text-transform:uppercase;color:#475569;border-bottom:1px solid #cbd5e1;}
    .totals{margin-top:16px;margin-left:auto;width:260px;}
    .totals div{display:flex;justify-content:space-between;padding:4px 0;}
    .grand{font-size:16px;font-weight:800;border-top:2px solid #0f172a;padding-top:8px;margin-top:4px;}
  </style>
</head>
<body>
  <div class="head">
    <div>
      <div style="font-size:20px;font-weight:900;color:#002B5B;">${BUSINESS_CONFIG.brand.name}</div>
      <div style="font-size:11px;color:#475569;">A Sister Concern of ${BUSINESS_CONFIG.brand.parentCompany}</div>
      <div style="font-size:11px;color:#475569;">${BUSINESS_CONFIG.showroom.fullAddress}</div>
      <div style="font-size:11px;color:#475569;">Hotline: ${BUSINESS_CONFIG.contact.phone} &bull; ${BUSINESS_CONFIG.contact.email}</div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:16px;font-weight:900;color:#008CFF;">${invoice.invoiceNumber}</div>
      <div style="font-size:11px;color:#475569;">Date: ${formattedDate}</div>
      <div style="font-size:11px;font-weight:700;margin-top:4px;">Status: ${invoice.paymentStatus}</div>
    </div>
  </div>
  <div style="background:#f8fafc;padding:10px 12px;border-radius:8px;margin-bottom:14px;">
    <div><strong>Customer:</strong> ${invoice.customer.name}</div>
    <div><strong>Phone:</strong> ${invoice.customer.phone || 'N/A'}</div>
    ${invoice.customer.address ? `<div><strong>Address:</strong> ${invoice.customer.address}</div>` : ''}
    <div><strong>Payment:</strong> ${invoice.paymentMethod.replace(/_/g, ' ')}${invoice.transactionRef ? ` (Trx: ${invoice.transactionRef})` : ''}</div>
  </div>
  <table>
    <thead>
      <tr><th>Product</th><th style="text-align:center;">Qty</th><th style="text-align:right;">Rate</th><th style="text-align:right;">Amount</th></tr>
    </thead>
    <tbody>${itemsRows}</tbody>
  </table>
  <div class="totals">
    <div><span>Subtotal</span><span>৳${Number(invoice.subtotal).toLocaleString()}</span></div>
    ${invoice.discount ? `<div><span>Discount</span><span>-৳${Number(invoice.discount).toLocaleString()}</span></div>` : ''}
    ${invoice.additionalCharge ? `<div><span>Additional Charge</span><span>৳${Number(invoice.additionalCharge).toLocaleString()}</span></div>` : ''}
    <div class="grand"><span>Grand Total</span><span>৳${Number(invoice.grandTotal).toLocaleString()}</span></div>
    ${invoice.amountReceived != null ? `<div><span>Received</span><span>৳${Number(invoice.amountReceived).toLocaleString()}</span></div>` : ''}
    ${invoice.changeAmount ? `<div><span>Change</span><span>৳${Number(invoice.changeAmount).toLocaleString()}</span></div>` : ''}
    ${invoice.remainingBalance ? `<div><span>Balance Due</span><span>৳${Number(invoice.remainingBalance).toLocaleString()}</span></div>` : ''}
  </div>
  <p style="margin-top:28px;font-size:11px;color:#64748b;text-align:center;">Thank you for choosing NEED ELECTRO. Computer-generated official invoice.</p>
  <script>window.onload=function(){window.print();}</script>
</body>
</html>`);
    printWin.document.close();
  };

  const handleShare = async () => {
    const summaryText = [
      `NEED ELECTRO Official Invoice`,
      `Invoice #: ${invoice.invoiceNumber}`,
      `Date: ${formattedDate}`,
      `Customer: ${invoice.customer.name}${invoice.customer.phone ? ` (${invoice.customer.phone})` : ''}`,
      `Items:`,
      ...invoice.items.map(
        (it) => `- ${it.name} x${it.quantity} = ৳${Number(it.totalPrice).toLocaleString()}`
      ),
      `Grand Total: ৳${Number(invoice.grandTotal).toLocaleString()}`,
      `Payment: ${invoice.paymentMethod.replace(/_/g, ' ')} (${invoice.paymentStatus})`,
      `Hotline: ${BUSINESS_CONFIG.contact.phone}`,
    ].join('\n');

    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: `NEED ELECTRO Invoice ${invoice.invoiceNumber}`,
          text: summaryText,
        });
        setShareFeedback('Shared!');
      } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(summaryText);
        setShareFeedback('Invoice summary copied!');
      }
      setTimeout(() => setShareFeedback(null), 2500);
    } catch {
      // User cancelled native share sheet
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Top Action Header */}
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span className="text-xs font-black text-slate-900 uppercase tracking-wide">
              Official Invoice
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200"
            aria-label="Close invoice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Printable Invoice Content */}
        <div id="printable-invoice" className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4 text-slate-900">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-base font-black text-slate-950">{BUSINESS_CONFIG.brand.name}</h2>
              <p className="text-[11px] text-slate-500">A Sister Concern of {BUSINESS_CONFIG.brand.parentCompany}</p>
              <p className="text-[11px] text-slate-500">{BUSINESS_CONFIG.showroom.fullAddress}</p>
              <p className="text-[11px] text-slate-500">Hotline: {BUSINESS_CONFIG.contact.phone}</p>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono text-sm font-black text-brand-600">{invoice.invoiceNumber}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">{formattedDate}</div>
              <span
                className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                  invoice.paymentStatus === 'PAID'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {invoice.paymentStatus}
              </span>
            </div>
          </div>

          {/* Customer & Payment Info */}
          <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Customer</span>
              <p className="font-bold text-slate-900 truncate">{invoice.customer.name}</p>
              <p className="text-[11px] text-slate-600">{invoice.customer.phone || 'N/A'}</p>
              {invoice.customer.address && (
                <p className="text-[10px] text-slate-500 line-clamp-2">{invoice.customer.address}</p>
              )}
            </div>
            <div className="text-right">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Payment</span>
              <p className="font-bold text-slate-900">{invoice.paymentMethod.replace(/_/g, ' ')}</p>
              {invoice.transactionRef && (
                <p className="text-[10px] font-mono text-slate-600 truncate">Ref: {invoice.transactionRef}</p>
              )}
              {invoice.emiAccountNumber && (
                <p className="text-[10px] font-mono text-brand-700 font-bold">EMI: {invoice.emiAccountNumber}</p>
              )}
              {invoice.cashierName && (
                <p className="text-[10px] text-slate-400 mt-0.5">By: {invoice.cashierName}</p>
              )}
            </div>
          </div>

          {/* Payment Splits if Mixed */}
          {invoice.paymentSplits && invoice.paymentSplits.length > 0 && (
            <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-100 text-[11px] space-y-1">
              <span className="font-bold text-brand-800 uppercase text-[10px]">Mixed Payment Breakdown</span>
              {invoice.paymentSplits.map((sp, i) => (
                <div key={i} className="flex justify-between text-slate-700">
                  <span>
                    {sp.method.replace(/_/g, ' ')} {sp.trxId ? `(${sp.trxId})` : ''}
                  </span>
                  <span className="font-bold">৳{Number(sp.amount).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}

          {/* Items Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase font-black text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-2.5">Item</th>
                  <th className="py-2 px-2 text-center">Qty</th>
                  <th className="py-2 px-2 text-right">Rate</th>
                  <th className="py-2 px-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoice.items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="py-2 px-2.5">
                      <div className="font-bold text-slate-900 leading-tight">{it.name}</div>
                      {it.sku && <div className="text-[10px] font-mono text-slate-400">{it.sku}</div>}
                    </td>
                    <td className="py-2 px-2 text-center font-bold text-slate-700">{it.quantity}</td>
                    <td className="py-2 px-2 text-right text-slate-600">৳{Number(it.unitPrice).toLocaleString()}</td>
                    <td className="py-2 px-2.5 text-right font-black text-slate-950">
                      ৳{Number(it.totalPrice).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals Summary */}
          <div className="space-y-1 text-xs pt-1 border-t border-slate-200">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-semibold">৳{Number(invoice.subtotal).toLocaleString()}</span>
            </div>
            {(invoice.discount ?? 0) > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span className="font-bold">-৳{Number(invoice.discount).toLocaleString()}</span>
              </div>
            )}
            {(invoice.additionalCharge ?? 0) > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Additional Charge</span>
                <span className="font-semibold">৳{Number(invoice.additionalCharge).toLocaleString()}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-black text-slate-950 pt-1.5 border-t border-slate-200">
              <span>Grand Total</span>
              <span className="text-brand-600">৳{Number(invoice.grandTotal).toLocaleString()}</span>
            </div>
            {invoice.amountReceived != null && (
              <div className="flex justify-between text-slate-600 pt-1">
                <span>Amount Received</span>
                <span className="font-bold text-slate-900">৳{Number(invoice.amountReceived).toLocaleString()}</span>
              </div>
            )}
            {(invoice.changeAmount ?? 0) > 0 && (
              <div className="flex justify-between text-emerald-700 font-bold">
                <span>Change Returned</span>
                <span>৳{Number(invoice.changeAmount).toLocaleString()}</span>
              </div>
            )}
            {(invoice.remainingBalance ?? 0) > 0 && (
              <div className="flex justify-between text-amber-700 font-bold">
                <span>Remaining Balance</span>
                <span>৳{Number(invoice.remainingBalance).toLocaleString()}</span>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer Actions */}
        <div className="p-3 border-t border-slate-200 bg-slate-50 space-y-2 pb-safe">
          {shareFeedback && (
            <p className="text-center text-[11px] font-bold text-emerald-700">{shareFeedback}</p>
          )}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="h-10 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 app-tap"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="h-10 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 app-tap"
            >
              <Download className="w-3.5 h-3.5" /> PDF
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="h-10 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 app-tap"
            >
              <Share2 className="w-3.5 h-3.5" /> Share
            </button>
          </div>
          {onNewSale && (
            <button
              type="button"
              onClick={onNewSale}
              className="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-xs app-tap"
            >
              <Plus className="w-4 h-4" /> Start New Sale
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
