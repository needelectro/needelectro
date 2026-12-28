/**
 * NEED ELECTRO — Official Business Configuration (Single Source of Truth)
 * AMDADS GROUP
 * Market: Bangladesh | Currency: BDT (৳) | Timezone: Asia/Dhaka
 */

export const BUSINESS_CONFIG = {
  brand: {
    name: 'NEED ELECTRO',
    shortName: 'NEED ELECTRO',
    tagline: 'Trusted Electrical and Technological Solutions',
    parentCompany: 'AMDADS GROUP',
    established: '2023',
    market: 'Bangladesh',
    currency: 'BDT (৳)',
    currencySymbol: '৳',
    currencyCode: 'BDT',
    timezone: 'Asia/Dhaka',
    canonicalDomain: 'https://www.needelectro.store',
  },
  colors: {
    electricBlue: '#008CFF',
    darkNavy: '#002B5B',
    white: '#FFFFFF',
    lightGrey: '#F4F6F8',
    primary: '#008CFF',
    secondary: '#002B5B',
    background: '#F4F6F8',
  },
  contact: {
    phone: '01733 983752',
    phoneRaw: '+8801733983752',
    email: 'needelectro23@gmail.com',
    whatsapp: '+880 1733-983752',
    whatsappLink: 'https://wa.me/8801733983752',
    supportHours: 'Saturday – Thursday: 9:00 AM – 8:00 PM | Friday: 2:00 PM – 8:00 PM',
    emergencyHotline: '01733 983752',
  },
  showroom: {
    name: 'NEED ELECTRO Moulvibazar Showroom',
    streetAddress: 'MR Plaza, Shop No 4, Kusumbag, Madhubazar',
    locality: 'Moulvibazar',
    region: 'Sylhet',
    country: 'Bangladesh',
    countryCode: 'BD',
    fullAddress: 'MR Plaza, Shop No 4, Kusumbag, Madhubazar, Moulvibazar, Bangladesh',
    mapQuery: 'MR+Plaza+Kusumbag+Madhubazar+Moulvibazar+Bangladesh',
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=MR+Plaza+Kusumbag+Madhubazar+Moulvibazar+Bangladesh',
  },
  coverage: {
    nationwideDelivery: true,
    totalDistricts: 64,
    totalDivisions: 8,
    deliveryRates: {
      insideLocalDistrict: 60, // BDT (Moulvibazar)
      insideFreeThreshold: 10000, // Free delivery over ৳10,000
      outsideDistrict: 120, // BDT (All other 63 districts)
      outsideFreeThreshold: 15000, // Free delivery over ৳15,000
    },
    deliveryTimeframes: {
      insideMoulvibazar: '24–48 hours',
      outsideMoulvibazar: '3–5 business days',
    },
    serviceCoverage: {
      type: 'On-site Certified Technician Dispatch',
      primaryHubs: ['Moulvibazar', 'Sreemangal', 'Sylhet'],
      expansionStatus: 'On-site services available in Moulvibazar & verified Sylhet division hubs; nationwide courier delivery for all 64 districts',
    },
  },
  emi: {
    available: true,
    inquiryBased: true,
    supportedTenures: [3, 6, 9, 12],
    summary:
      'Installment (EMI) financing is available on eligible laptops and electronics through NEED ELECTRO showroom verification. Exact down payment, monthly installment, and applicable charges depend on the approved EMI plan at the time of purchase.',
    disclaimer:
      'EMI plans are subject to product eligibility, NID verification, and approved installment agreement. Applicable financing terms are disclosed transparently prior to confirmation.',
  },
  warranty: {
    replacementWindowDays: 7,
    serviceWorkmanshipDays: 30,
    tiers: [
      {
        type: 'Manufacturer Warranty',
        description: 'Official brand warranty provided by the hardware manufacturer (HP, Dell, Lenovo, Dahua, TP-Link, etc.) as specified on each product page and invoice.',
      },
      {
        type: 'NEED ELECTRO Service Warranty',
        description: 'Direct diagnostic and hardware service coverage handled by our Moulvibazar technical lab for eligible products and 30-day workmanship coverage on completed technical services.',
      },
      {
        type: '7-Day Replacement Guarantee',
        description: 'Dead-on-arrival (DOA), damaged, or incorrect items reported within 7 days of delivery in original packaging with invoice qualify for inspection and replacement.',
      },
    ],
  },
  seo: {
    defaultTitle: 'NEED ELECTRO | Laptops, Computers, CCTV & Electrical Solutions in Bangladesh',
    titleTemplate: '%s | NEED ELECTRO',
    defaultDescription:
      'Shop genuine new and used laptops, desktop computers, CCTV cameras, routers, and electrical products at NEED ELECTRO. Visit our showroom at MR Plaza, Shop No: 4, Kusumbag, Moulvibazar or order online with nationwide delivery across Bangladesh.',
    keywords: [
      'laptop price in bangladesh',
      'best laptop shop in bangladesh',
      'laptop shop in moulvibazar',
      'computer shop in moulvibazar',
      'used laptop price in bangladesh',
      'hp laptop price in bangladesh',
      'dell laptop price in bangladesh',
      'cctv camera price in bangladesh',
      'router price in bangladesh',
      'need electro',
      'amdads group',
    ],
  },
} as const;

export type BusinessConfig = typeof BUSINESS_CONFIG;
