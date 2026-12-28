/**
 * NEED ELECTRO — Official 24 Product Categories (Single Source of Truth)
 * Exact names, slugs, order (1–24), icons, and SEO metadata.
 * Do not rename, merge, remove, or rearrange without explicit authorization.
 */

export type CategoryIconKey =
  | 'laptop'
  | 'monitor-desktop'
  | 'cctv'
  | 'usb'
  | 'router'
  | 'network'
  | 'printer'
  | 'scan'
  | 'smartphone'
  | 'tablet'
  | 'monitor'
  | 'cpu'
  | 'keyboard'
  | 'headphones'
  | 'hard-drive'
  | 'battery-charging'
  | 'cable'
  | 'zap'
  | 'watch'
  | 'briefcase'
  | 'key-round'
  | 'gamepad'
  | 'smartphone-charging'
  | 'package';

export interface OfficialProductCategory {
  order: number;
  name: string;
  slug: string;
  icon: CategoryIconKey;
  shortDescription: string;
  seoTitle: string;
  seoDescription: string;
  intro: string;
  faqs: { q: string; a: string }[];
}

export const OFFICIAL_PRODUCT_CATEGORIES: readonly OfficialProductCategory[] = [
  {
    order: 1,
    name: 'Laptop',
    slug: 'laptop',
    icon: 'laptop',
    shortDescription: 'New and verified business laptops from HP, Dell, Lenovo, and Microsoft Surface.',
    seoTitle: 'Laptop Price in Bangladesh — HP, Dell, Lenovo & Surface',
    seoDescription:
      'Compare genuine new and verified business laptop prices in Bangladesh at NEED ELECTRO. Shop HP EliteBook, Dell Latitude, and Surface with warranty, Moulvibazar showroom pickup, and 64-district delivery.',
    intro:
      'Explore quality-tested student, business, and professional laptops from HP, Dell, Lenovo, and Microsoft Surface at NEED ELECTRO. Every laptop is inspected at our Moulvibazar showroom (MR Plaza, Shop No: 4, Kusumbag) with transparent BDT pricing, digital serial warranty, and nationwide courier delivery across Bangladesh.',
    faqs: [
      {
        q: 'What laptop brands are available at NEED ELECTRO?',
        a: 'We stock verified HP EliteBook, HP ProBook, Dell Latitude, Lenovo, and Microsoft Surface laptops with transparent specifications and BDT pricing.',
      },
      {
        q: 'Does NEED ELECTRO deliver laptops across Bangladesh?',
        a: 'Yes. Delivery takes 24–48 hours inside Moulvibazar (৳60, free over ৳10,000) and 3–5 business days across all other 63 districts (৳120, free over ৳15,000).',
      },
    ],
  },
  {
    order: 2,
    name: 'Desktop Computer',
    slug: 'desktop-computer',
    icon: 'monitor-desktop',
    shortDescription: 'Brand PCs, custom office workstations, and home desktop computers.',
    seoTitle: 'Desktop Computer Price in Bangladesh — Office & Home PCs',
    seoDescription:
      'Shop reliable desktop computers and custom PC builds in Bangladesh at NEED ELECTRO with official warranty and nationwide delivery.',
    intro:
      'Browse dependable desktop computers configured for office productivity, accounting, education, and home computing with transparent warranty support and nationwide delivery from NEED ELECTRO.',
    faqs: [
      {
        q: 'Can I order a custom desktop PC from NEED ELECTRO?',
        a: 'Yes. Contact our Moulvibazar showroom (01733 983752) or browse our Desktop Computer category for ready-to-use and custom-built configurations.',
      },
    ],
  },
  {
    order: 3,
    name: 'CCTV Camera',
    slug: 'cctv-camera',
    icon: 'cctv',
    shortDescription: 'HD analog cameras, IP cameras, ColorVu night vision, and DVR/NVR security kits.',
    seoTitle: 'CCTV Camera Price in Bangladesh — Dahua & Hikvision Security',
    seoDescription:
      'Buy genuine CCTV cameras, IP cameras, and DVR/NVR surveillance systems in Bangladesh at NEED ELECTRO with warranty and nationwide delivery.',
    intro:
      'Protect your home, office, or shop with genuine HD and IP CCTV cameras, ColorVu night-vision units, and DVR/NVR systems. Nationwide hardware delivery across all 64 districts plus certified on-site installation in Moulvibazar and verified Sylhet hubs.',
    faqs: [
      {
        q: 'Does NEED ELECTRO provide CCTV camera installation?',
        a: 'Yes. On-site CCTV installation is available in Moulvibazar and verified Sylhet division hubs, while CCTV hardware ships nationwide across Bangladesh.',
      },
    ],
  },
  {
    order: 4,
    name: 'Computer Accessories',
    slug: 'computer-accessories',
    icon: 'usb',
    shortDescription: 'Laptop bags, cooling pads, USB hubs, webcams, stands, and everyday PC essentials.',
    seoTitle: 'Computer Accessories Price in Bangladesh — Genuine PC Essentials',
    seoDescription:
      'Shop genuine computer accessories including USB hubs, webcams, laptop stands, cooling pads, and adapters in Bangladesh at NEED ELECTRO.',
    intro:
      'Find dependable everyday computer accessories—USB hubs, webcams, laptop bags, cooling pads, and adapters—backed by NEED ELECTRO quality checks and fast Bangladesh-wide delivery.',
    faqs: [],
  },
  {
    order: 5,
    name: 'Router',
    slug: 'router',
    icon: 'router',
    shortDescription: 'Dual-band Wi-Fi 5, Wi-Fi 6, Gigabit, and mesh wireless routers.',
    seoTitle: 'Router Price in Bangladesh — Wi-Fi 6 & Dual-Band Routers',
    seoDescription:
      'Buy genuine TP-Link, dual-band, and Wi-Fi 6 routers in Bangladesh at NEED ELECTRO with official warranty and fast nationwide delivery.',
    intro:
      'Upgrade your home or office wireless coverage with genuine dual-band, Gigabit, and Wi-Fi 6 routers built to handle concrete walls and multiple connected devices across Bangladesh.',
    faqs: [
      {
        q: 'Which router is best for a multi-room home in Bangladesh?',
        a: 'Choose a dual-band AC1200 or Wi-Fi 6 (AX1500+) router with Gigabit ports for stable speeds across concrete walls.',
      },
    ],
  },
  {
    order: 6,
    name: 'Networking Products',
    slug: 'networking-products',
    icon: 'network',
    shortDescription: 'Network switches, access points, ONU/ONT devices, PoE injectors, and range extenders.',
    seoTitle: 'Networking Products Price in Bangladesh — Switches, ONU & Access Points',
    seoDescription:
      'Shop gigabit switches, PoE switches, access points, Wi-Fi extenders, and fiber networking gear in Bangladesh at NEED ELECTRO.',
    intro:
      'Build reliable office, ISP, and CCTV networks with gigabit and PoE switches, wireless access points, and structured networking hardware from NEED ELECTRO.',
    faqs: [],
  },
  {
    order: 7,
    name: 'Printer',
    slug: 'printer',
    icon: 'printer',
    shortDescription: 'Laser printers, ink tank printers, thermal POS receipt printers, and multifunction units.',
    seoTitle: 'Printer Price in Bangladesh — Ink Tank, Laser & POS Printers',
    seoDescription:
      'Compare ink tank, laser, and thermal POS printer prices in Bangladesh at NEED ELECTRO with official warranty and nationwide delivery.',
    intro:
      'Shop high-efficiency ink tank printers, fast monochrome laser printers, and thermal POS receipt printers for homes, schools, offices, and retail counters across Bangladesh.',
    faqs: [],
  },
  {
    order: 8,
    name: 'Scanner',
    slug: 'scanner',
    icon: 'scan',
    shortDescription: 'Document flatbed scanners, sheet-fed office scanners, and barcode scanners.',
    seoTitle: 'Scanner Price in Bangladesh — Document & Barcode Scanners',
    seoDescription:
      'Buy reliable document scanners and 1D/2D barcode scanners in Bangladesh at NEED ELECTRO with warranty and nationwide shipping.',
    intro:
      'Digitize office records or speed up retail checkout with high-accuracy document scanners and handheld barcode scanners delivered nationwide by NEED ELECTRO.',
    faqs: [],
  },
  {
    order: 9,
    name: 'Smartphone',
    slug: 'smartphone',
    icon: 'smartphone',
    shortDescription: 'Genuine smartphones for communication, business, and everyday productivity.',
    seoTitle: 'Smartphone Price in Bangladesh — Genuine Mobile Phones',
    seoDescription:
      'Explore genuine smartphones in Bangladesh at NEED ELECTRO with transparent BDT pricing, warranty support, and fast delivery.',
    intro:
      'Discover reliable smartphones with verified specifications, transparent BDT pricing, and showroom support in Moulvibazar plus nationwide delivery across Bangladesh.',
    faqs: [],
  },
  {
    order: 10,
    name: 'Tablet',
    slug: 'tablet',
    icon: 'tablet',
    shortDescription: 'Android tablets, Windows tablets, and portable learning displays.',
    seoTitle: 'Tablet Price in Bangladesh — Study & Business Tablets',
    seoDescription:
      'Shop genuine tablets for students, reading, and business presentations in Bangladesh at NEED ELECTRO.',
    intro:
      'Browse portable tablets ideal for online classes, digital note-taking, business presentations, and media consumption with nationwide Bangladesh delivery.',
    faqs: [],
  },
  {
    order: 11,
    name: 'Monitor',
    slug: 'monitor',
    icon: 'monitor',
    shortDescription: 'Full HD IPS monitors, office displays, CCTV displays, and high-refresh monitors.',
    seoTitle: 'Monitor Price in Bangladesh — IPS, Office & Gaming Displays',
    seoDescription:
      'Compare LED and IPS monitor prices in Bangladesh at NEED ELECTRO. Genuine displays with official warranty and safe nationwide shipping.',
    intro:
      'Upgrade your workspace or security desk with crisp Full HD and IPS monitors from trusted brands, safely packaged for nationwide delivery across Bangladesh.',
    faqs: [],
  },
  {
    order: 12,
    name: 'Computer Components',
    slug: 'computer-components',
    icon: 'cpu',
    shortDescription: 'RAM modules, processors, motherboards, power supplies, casings, and cooling fans.',
    seoTitle: 'Computer Components Price in Bangladesh — RAM, CPU, Motherboard & PSU',
    seoDescription:
      'Buy genuine PC components including DDR4/DDR5 RAM, motherboards, processors, and power supplies in Bangladesh at NEED ELECTRO.',
    intro:
      'Build or upgrade your desktop or laptop with genuine RAM, processors, motherboards, power supplies, and thermal components tested by NEED ELECTRO technicians.',
    faqs: [],
  },
  {
    order: 13,
    name: 'Keyboard & Mouse',
    slug: 'keyboard-mouse',
    icon: 'keyboard',
    shortDescription: 'Wired, wireless, ergonomic, and mechanical keyboards and optical mice.',
    seoTitle: 'Keyboard & Mouse Price in Bangladesh — Wireless & Wired Combos',
    seoDescription:
      'Shop wired, wireless, and ergonomic keyboards and mice in Bangladesh at NEED ELECTRO with fast doorstep delivery.',
    intro:
      'Find comfortable wired and wireless keyboards, precision mice, and office combos built for daily typing and productivity.',
    faqs: [],
  },
  {
    order: 14,
    name: 'Headphones & Speakers',
    slug: 'headphones-speakers',
    icon: 'headphones',
    shortDescription: 'USB headsets, Bluetooth headphones, conference microphones, and desktop speakers.',
    seoTitle: 'Headphones & Speakers Price in Bangladesh — Audio Gear',
    seoDescription:
      'Buy genuine headphones, call-center headsets, earbuds, and desktop speakers in Bangladesh at NEED ELECTRO.',
    intro:
      'Enjoy clear audio for online classes, meetings, and entertainment with quality headphones, headsets, and desktop speakers.',
    faqs: [],
  },
  {
    order: 15,
    name: 'Storage Devices',
    slug: 'storage-devices',
    icon: 'hard-drive',
    shortDescription: 'NVMe SSDs, SATA SSDs, surveillance HDDs, external hard drives, and pen drives.',
    seoTitle: 'Storage Devices Price in Bangladesh — NVMe SSD, HDD & Pen Drives',
    seoDescription:
      'Shop genuine NVMe SSDs, SATA SSDs, CCTV surveillance hard drives, external drives, and flash drives in Bangladesh at NEED ELECTRO.',
    intro:
      'Boost laptop speed or expand CCTV and backup capacity with genuine NVMe/SATA SSDs, surveillance-grade hard drives, external drives, and USB flash drives.',
    faqs: [],
  },
  {
    order: 16,
    name: 'UPS & Power Backup',
    slug: 'ups-power-backup',
    icon: 'battery-charging',
    shortDescription: 'Offline/online UPS, mini router UPS, Pure Sine Wave IPS, inverters, and batteries.',
    seoTitle: 'UPS, IPS & Power Backup Price in Bangladesh — Mini UPS & Inverters',
    seoDescription:
      'Buy genuine computer UPS, Wi-Fi router mini UPS, Pure Sine Wave IPS, and backup batteries in Bangladesh at NEED ELECTRO.',
    intro:
      'Keep your computers, routers, CCTV systems, and home appliances running smoothly during load-shedding with reliable UPS, mini router UPS, and Pure Sine Wave IPS solutions.',
    faqs: [],
  },
  {
    order: 17,
    name: 'Cables & Connectors',
    slug: 'cables-connectors',
    icon: 'cable',
    shortDescription: 'HDMI, DisplayPort, USB-C, Cat6 LAN cables, CCTV coaxial cables, and connectors.',
    seoTitle: 'Cables & Connectors Price in Bangladesh — HDMI, Cat6 & Power Cables',
    seoDescription:
      'Shop genuine HDMI cables, Cat6 Ethernet cables, USB-C cables, power cords, and BNC/RJ45 connectors in Bangladesh at NEED ELECTRO.',
    intro:
      'Get durable, properly shielded HDMI, DisplayPort, USB-C, Cat6 Ethernet, CCTV coaxial, and power cables for clean and reliable connections.',
    faqs: [],
  },
  {
    order: 18,
    name: 'Electrical Products',
    slug: 'electrical-products',
    icon: 'zap',
    shortDescription: 'Circuit breakers (MCB/RCCB), distribution boards, switches, sockets, and wiring gear.',
    seoTitle: 'Electrical Products Price in Bangladesh — Breakers, Switches & Wiring',
    seoDescription:
      'Buy safety-certified electrical products, circuit breakers, distribution boards, sockets, and wiring accessories in Bangladesh at NEED ELECTRO.',
    intro:
      'Shop safety-verified electrical distribution hardware, circuit breakers, switches, multi-plugs, and wiring components backed by NEED ELECTRO technical expertise.',
    faqs: [],
  },
  {
    order: 19,
    name: 'Smart Gadgets',
    slug: 'smart-gadgets',
    icon: 'watch',
    shortDescription: 'Smart watches, smart Wi-Fi plugs, smart switches, sensors, and IoT gadgets.',
    seoTitle: 'Smart Gadgets Price in Bangladesh — Smart Home & Wearables',
    seoDescription:
      'Explore smart watches, smart Wi-Fi plugs, smart home switches, and everyday tech gadgets in Bangladesh at NEED ELECTRO.',
    intro:
      'Upgrade everyday convenience with smart home switches, Wi-Fi plugs, wearables, and modern smart gadgets delivered across Bangladesh.',
    faqs: [],
  },
  {
    order: 20,
    name: 'Office Equipment',
    slug: 'office-equipment',
    icon: 'briefcase',
    shortDescription: 'Attendance machines, projectors, paper shredders, laminators, and POS hardware.',
    seoTitle: 'Office Equipment Price in Bangladesh — Biometric, Projectors & POS',
    seoDescription:
      'Shop genuine biometric attendance machines, projectors, POS cash drawers, and office equipment in Bangladesh at NEED ELECTRO.',
    intro:
      'Equip offices, schools, and retail stores with reliable biometric attendance terminals, projectors, POS hardware, and essential office machines.',
    faqs: [],
  },
  {
    order: 21,
    name: 'Software & Licenses',
    slug: 'software-licenses',
    icon: 'key-round',
    shortDescription: 'Genuine antivirus licenses, Windows/Office software, and business ERP solutions.',
    seoTitle: 'Software & Licenses Price in Bangladesh — Antivirus, OS & ERP',
    seoDescription:
      'Buy genuine antivirus licenses, productivity software, and business software solutions in Bangladesh from NEED ELECTRO.',
    intro:
      'Protect your devices and streamline business operations with authentic antivirus licenses, operating system software, and NEED ELECTRO business tools.',
    faqs: [],
  },
  {
    order: 22,
    name: 'Gaming Accessories',
    slug: 'gaming-accessories',
    icon: 'gamepad',
    shortDescription: 'RGB gaming mice, mechanical keyboards, gaming headsets, mousepads, and controllers.',
    seoTitle: 'Gaming Accessories Price in Bangladesh — Headsets, Mice & Keyboards',
    seoDescription:
      'Shop responsive gaming mice, mechanical keyboards, RGB headsets, controllers, and mousepads in Bangladesh at NEED ELECTRO.',
    intro:
      'Level up your gaming setup with high-DPI gaming mice, mechanical keyboards, surround gaming headsets, and durable accessories.',
    faqs: [],
  },
  {
    order: 23,
    name: 'Mobile Accessories',
    slug: 'mobile-accessories',
    icon: 'smartphone-charging',
    shortDescription: 'Fast chargers, power banks, Type-C/Lightning cables, earphones, and phone stands.',
    seoTitle: 'Mobile Accessories Price in Bangladesh — Chargers, Power Banks & Cables',
    seoDescription:
      'Buy genuine fast chargers, power banks, data cables, and mobile accessories in Bangladesh at NEED ELECTRO.',
    intro:
      'Keep your smartphones powered and protected with original fast chargers, high-capacity power banks, braided cables, and mobile accessories.',
    faqs: [],
  },
  {
    order: 24,
    name: 'Other Products',
    slug: 'other-products',
    icon: 'package',
    shortDescription: 'Specialized tools, diagnostic meters, and miscellaneous electronics hardware.',
    seoTitle: 'Other Electronics & Tech Products in Bangladesh | NEED ELECTRO',
    seoDescription:
      'Browse specialized electronics, diagnostic tools, and miscellaneous technology hardware in Bangladesh at NEED ELECTRO.',
    intro:
      'Explore specialized electronics, diagnostic tools, and additional technology products available from NEED ELECTRO.',
    faqs: [],
  },
] as const;

export const OFFICIAL_CATEGORY_SLUGS = OFFICIAL_PRODUCT_CATEGORIES.map((c) => c.slug);

export const OFFICIAL_CATEGORY_BY_SLUG: Record<string, OfficialProductCategory> =
  Object.fromEntries(OFFICIAL_PRODUCT_CATEGORIES.map((c) => [c.slug, c]));

export function getOfficialCategoryBySlug(slug: string): OfficialProductCategory | undefined {
  return OFFICIAL_CATEGORY_BY_SLUG[slug];
}

export function isOfficialCategorySlug(slug: string): boolean {
  return Boolean(OFFICIAL_CATEGORY_BY_SLUG[slug]);
}

/**
 * Legacy category slug -> official category slug mapping (for 301 redirects & migrations)
 */
export const LEGACY_CATEGORY_SLUG_MAP: Record<string, string> = {
  'laptops-computers': 'laptop',
  'laptops': 'laptop',
  'cctv-surveillance': 'cctv-camera',
  'cctv-cameras': 'cctv-camera',
  'networking-accessories': 'networking-products',
  'electrical-smart-devices': 'electrical-products',
  'computer-accesories': 'computer-accessories',
  'general': 'other-products',
};
