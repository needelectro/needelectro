import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarCheck, ShieldCheck, MapPin, Phone, CheckCircle2, Info } from 'lucide-react';
import { BUSINESS_CONFIG } from '@/lib/config/business';

export const metadata: Metadata = {
  title: 'Laptop & Electronics EMI Information in Bangladesh',
  description:
    'Learn about NEED ELECTRO EMI installment eligibility, required verification documents, supported tenures (3–12 months), and transparent terms at our Moulvibazar showroom.',
  alternates: {
    canonical: 'https://www.needelectro.store/emi',
  },
};

const EMI_FAQS = [
  {
    q: 'Does NEED ELECTRO offer laptop EMI?',
    a: 'Yes, installment (EMI) financing is available on eligible laptops and electronics through NEED ELECTRO showroom verification. Exact eligibility, down payment, and monthly installment terms are confirmed prior to signing.',
  },
  {
    q: 'What installment durations are supported?',
    a: 'NEED ELECTRO EMI agreements support 3, 6, 9, and 12 month installment schedules depending on the product and approved financing plan.',
  },
  {
    q: 'Are EMI plans 0% interest?',
    a: 'Interest rates or processing charges depend on the specific approved EMI plan or partner scheme. All applicable charges, down payment, monthly installment, and total payable amount are clearly disclosed before confirmation.',
  },
  {
    q: 'Where can I apply for EMI?',
    a: 'EMI verification and agreement setup are handled through our physical showroom at MR Plaza, Shop No: 4, Kusumbag, Moulvibazar, Bangladesh. Call 01733 983752 to verify product eligibility before visiting.',
  },
];

export default function EmiPage() {
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: EMI_FAQS.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      <section className="glass-card-dark text-white rounded-3xl p-8 sm:p-10 space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-bold text-brand-300">
          <CalendarCheck className="w-3.5 h-3.5" />
          Transparent Installment Financing
        </div>
        <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
          Laptop &amp; Electronics EMI Information
        </h1>
        <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
          {BUSINESS_CONFIG.emi.summary}
        </p>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3">
          <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Supported Tenures &amp; Transparency
          </h2>
          <ul className="text-xs text-slate-600 space-y-2 leading-relaxed">
            <li><strong>Installment Tenures:</strong> {BUSINESS_CONFIG.emi.supportedTenures.join(', ')} months (subject to approved agreement).</li>
            <li><strong>Down Payment &amp; Monthly Schedule:</strong> Calculated transparently based on the product price and approved plan before you commit.</li>
            <li><strong>Digital Tracking:</strong> Every approved EMI agreement is tracked in our official EMI system with installment receipts.</li>
          </ul>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3">
          <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-brand-600" />
            Eligibility &amp; Verification
          </h2>
          <ul className="text-xs text-slate-600 space-y-2 leading-relaxed">
            <li>Valid Bangladesh National ID (NID) card of the applicant.</li>
            <li>Active mobile number and verifiable residential/business address.</li>
            <li>In-person verification at our showroom: <strong>{BUSINESS_CONFIG.showroom.fullAddress}</strong>.</li>
          </ul>
        </div>
      </section>

      <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3 text-xs text-amber-950">
        <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <p>{BUSINESS_CONFIG.emi.disclaimer}</p>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-black text-slate-900">EMI Frequently Asked Questions</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {EMI_FAQS.map((item) => (
            <div key={item.q} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900">{item.q}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-black">Check EMI Eligibility for a Specific Product</h2>
          <p className="text-xs text-slate-300 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-brand-400" />
            {BUSINESS_CONFIG.showroom.fullAddress}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <a href={`tel:${BUSINESS_CONFIG.contact.phoneRaw}`} className="btn-primary text-xs py-2.5 px-4 flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5" /> Call {BUSINESS_CONFIG.contact.phone}
          </a>
          <Link href="/shop" className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition">
            Browse Laptops
          </Link>
        </div>
      </section>
    </div>
  );
}
