import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Truck, Clock, MapPin, ShieldCheck, CheckCircle2, CreditCard, Phone } from 'lucide-react';
import { BUSINESS_CONFIG } from '@/lib/config/business';

export const metadata: Metadata = {
  title: 'Delivery Policy — Nationwide Shipping Across Bangladesh',
  description:
    'Official NEED ELECTRO delivery policy: ৳60 delivery in Moulvibazar (24–48 hrs, free over ৳10,000) and ৳120 nationwide courier delivery across all 64 districts of Bangladesh (3–5 days, free over ৳15,000).',
  alternates: {
    canonical: 'https://www.needelectro.store/delivery-policy',
  },
};

const DELIVERY_FAQS = [
  {
    q: 'Does NEED ELECTRO deliver laptops and electronics across all 64 districts of Bangladesh?',
    a: 'Yes. We deliver laptops, desktop computers, CCTV cameras, routers, and electrical accessories nationwide across all 64 districts via trusted courier partners.',
  },
  {
    q: 'What are the delivery charges?',
    a: 'Inside Moulvibazar district, standard delivery is ৳60 (free on orders of ৳10,000 or more). Outside Moulvibazar (all other 63 districts), standard courier delivery is ৳120 (free on orders of ৳15,000 or more).',
  },
  {
    q: 'How long does delivery take?',
    a: 'Orders inside Moulvibazar are typically delivered within 24–48 hours. Orders to other districts across Bangladesh are typically delivered within 3–5 business days after confirmation.',
  },
  {
    q: 'Can I pick up my order directly from the showroom?',
    a: 'Yes. You can inspect and collect your order directly from our physical showroom at MR Plaza, Shop No: 4, Kusumbag, Moulvibazar, Bangladesh.',
  },
];

export default function DeliveryPolicyPage() {
  const { deliveryRates, deliveryTimeframes } = BUSINESS_CONFIG.coverage;

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: DELIVERY_FAQS.map((item) => ({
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
          <Truck className="w-3.5 h-3.5" />
          Authoritative Shipping &amp; Delivery Policy
        </div>
        <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
          Nationwide Delivery Policy
        </h1>
        <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
          NEED ELECTRO dispatches quality-checked laptops, computers, CCTV cameras, networking devices, and electrical hardware from our Moulvibazar showroom to all 64 districts of Bangladesh.
        </p>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 text-brand-600 font-black text-sm">
            <MapPin className="w-4 h-4" />
            Inside Moulvibazar District
          </div>
          <p className="text-2xl font-black text-slate-950">৳{deliveryRates.insideLocalDistrict}</p>
          <ul className="text-xs text-slate-600 space-y-1.5">
            <li className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-brand-500 shrink-0" />
              Estimated time: <strong>{deliveryTimeframes.insideMoulvibazar}</strong>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <strong>Free delivery</strong> on orders of ৳{deliveryRates.insideFreeThreshold.toLocaleString('en-BD')} or more
            </li>
            <li className="flex items-center gap-2">
              <CreditCard className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              Cash on Delivery, bKash, Nagad &amp; Showroom Pickup available
            </li>
          </ul>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 text-brand-600 font-black text-sm">
            <Truck className="w-4 h-4" />
            Outside Moulvibazar (All Other 63 Districts)
          </div>
          <p className="text-2xl font-black text-slate-950">৳{deliveryRates.outsideDistrict}</p>
          <ul className="text-xs text-slate-600 space-y-1.5">
            <li className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-brand-500 shrink-0" />
              Estimated time: <strong>{deliveryTimeframes.outsideMoulvibazar}</strong>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <strong>Free delivery</strong> on orders of ৳{deliveryRates.outsideFreeThreshold.toLocaleString('en-BD')} or more
            </li>
            <li className="flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              Protective packaging &amp; courier tracking across all 8 divisions
            </li>
          </ul>
        </div>
      </section>

      <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-4">
        <h2 className="text-lg font-black text-slate-900">Order Processing &amp; Important Notes</h2>
        <ul className="text-xs sm:text-sm text-slate-600 space-y-2.5 list-disc list-inside leading-relaxed">
          <li>Every laptop, computer, and electronic item undergoes pre-dispatch inspection and serial recording at our Moulvibazar showroom ({BUSINESS_CONFIG.showroom.fullAddress}).</li>
          <li>Orders confirmed before 4:00 PM on working days (Saturday–Thursday) are typically processed for same-day or next-day courier handover.</li>
          <li>Nationwide courier delivery applies to physical products across all 64 districts. On-site electrical and technical dispatch is available in Moulvibazar and verified Sylhet division hubs.</li>
          <li>Remote union/char areas or national holidays may add 1–2 extra days to standard courier transit times.</li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-black text-slate-900">Delivery FAQs</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {DELIVERY_FAQS.map((item) => (
            <div key={item.q} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900">{item.q}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-black">Questions about shipping to your district?</h2>
          <p className="text-xs text-slate-300 mt-1">Call {BUSINESS_CONFIG.contact.phone} or check your district page.</p>
        </div>
        <div className="flex items-center gap-3">
          <a href={`tel:${BUSINESS_CONFIG.contact.phoneRaw}`} className="btn-primary text-xs py-2.5 px-4 flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5" /> Call Hotline
          </a>
          <Link href="/locations" className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition">
            64 Districts
          </Link>
        </div>
      </section>
    </div>
  );
}
