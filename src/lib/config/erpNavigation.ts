import React from 'react';
import {
  LayoutDashboard,
  ScanBarcode,
  ShoppingBag,
  Package,
  Layers,
  PackagePlus,
  Boxes,
  CalendarCheck,
  Tag,
  CreditCard,
  BarChart3,
  Users,
  Store,
  Briefcase,
  Zap,
  ShieldCheck,
  Wrench,
  GraduationCap,
  LifeBuoy,
  Code2,
  Building,
  FileText,
  Star,
  Search,
  Bell,
  Building2,
  Settings,
  History,
  RotateCcw,
  UserCog,
} from 'lucide-react';
import { AdminPermission } from '@/lib/permissions';

export type SidebarBadgeKey =
  | 'pendingOrders'
  | 'lowStockProducts'
  | 'pendingPurchases'
  | 'overdueEmiCount'
  | 'requestedBookings'
  | 'warrantyClaims'
  | 'pendingTechnicians'
  | 'openTickets'
  | 'unreadNotifications';

export interface SidebarSection {
  id: string;
  code: string;
  label: string;
  defaultOpen: boolean;
}

export interface SidebarItem {
  href: string;
  label: string;
  shortLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: AdminPermission;
  staticBadge?: string;
  badgeKey?: SidebarBadgeKey;
  sectionId: string;
  category: string;
  mobileGroup: string;
  keywords?: string[];
}

export const SIDEBAR_SECTIONS: SidebarSection[] = [
  { id: 'main', code: '01', label: 'MAIN WORKSPACE', defaultOpen: true },
  { id: 'finance', code: '02', label: 'FINANCE & ACCOUNTS', defaultOpen: true },
  { id: 'people', code: '03', label: 'PEOPLE & SERVICES', defaultOpen: true },
  { id: 'store', code: '04', label: 'ONLINE STORE & CONTENT', defaultOpen: false },
  { id: 'system', code: '05', label: 'SYSTEM & ADMINISTRATION', defaultOpen: false },
];

export const MOBILE_DRAWER_GROUPS = SIDEBAR_SECTIONS.map((s) => s.label);

export const SIDEBAR_ITEMS: SidebarItem[] = [
  // 01. MAIN WORKSPACE
  {
    href: '/admin/dashboard',
    label: 'Dashboard',
    shortLabel: 'Home',
    icon: LayoutDashboard,
    permission: 'dashboard:view',
    sectionId: 'main',
    category: 'MAIN WORKSPACE',
    mobileGroup: 'MAIN WORKSPACE',
    keywords: ['home', 'overview', 'kpi', 'summary', 'analytics'],
  },
  {
    href: '/admin/pos',
    label: 'POS / Billing',
    shortLabel: 'POS',
    icon: ScanBarcode,
    permission: 'pos:access',
    staticBadge: 'FAST',
    sectionId: 'main',
    category: 'MAIN WORKSPACE',
    mobileGroup: 'MAIN WORKSPACE',
    keywords: ['point of sale', 'counter', 'invoice', 'bill', 'checkout', 'barcode'],
  },
  {
    href: '/admin/orders',
    label: 'Sales & Invoices',
    shortLabel: 'Orders',
    icon: ShoppingBag,
    permission: 'orders:read',
    badgeKey: 'pendingOrders',
    sectionId: 'main',
    category: 'MAIN WORKSPACE',
    mobileGroup: 'MAIN WORKSPACE',
    keywords: ['orders', 'sales', 'invoices', 'fulfillment', 'delivery', 'returns'],
  },
  {
    href: '/admin/products',
    label: 'Product Catalog',
    shortLabel: 'Products',
    icon: Package,
    permission: 'products:read',
    sectionId: 'main',
    category: 'MAIN WORKSPACE',
    mobileGroup: 'MAIN WORKSPACE',
    keywords: ['items', 'sku', 'catalog', 'pricing', 'stock'],
  },
  {
    href: '/admin/purchases',
    label: 'Purchase Inflow',
    shortLabel: 'Purchases',
    icon: PackagePlus,
    permission: 'purchases:read',
    badgeKey: 'pendingPurchases',
    sectionId: 'main',
    category: 'MAIN WORKSPACE',
    mobileGroup: 'MAIN WORKSPACE',
    keywords: ['procurement', 'supplier bills', 'restock', 'po', 'inflow'],
  },
  {
    href: '/admin/inventory',
    label: 'Inventory & Serials',
    shortLabel: 'Inventory',
    icon: Boxes,
    permission: 'inventory:read',
    badgeKey: 'lowStockProducts',
    sectionId: 'main',
    category: 'MAIN WORKSPACE',
    mobileGroup: 'MAIN WORKSPACE',
    keywords: ['stock', 'warehouse', 'serial', 'transfer', 'low stock', 'adjustment'],
  },
  {
    href: '/admin/categories',
    label: 'Categories',
    shortLabel: 'Categories',
    icon: Layers,
    permission: 'products:read',
    sectionId: 'main',
    category: 'MAIN WORKSPACE',
    mobileGroup: 'MAIN WORKSPACE',
    keywords: ['product categories', 'taxonomy', 'departments'],
  },
  {
    href: '/admin/emi',
    label: 'Laptop EMI System',
    shortLabel: 'EMI',
    icon: CalendarCheck,
    permission: 'finance:emi',
    badgeKey: 'overdueEmiCount',
    sectionId: 'main',
    category: 'MAIN WORKSPACE',
    mobileGroup: 'MAIN WORKSPACE',
    keywords: ['installment', 'emi', 'laptop finance', 'due', 'collection'],
  },
  {
    href: '/admin/promotions',
    label: 'Promotions & Offers',
    shortLabel: 'Promos',
    icon: Tag,
    permission: 'products:write',
    sectionId: 'main',
    category: 'MAIN WORKSPACE',
    mobileGroup: 'MAIN WORKSPACE',
    keywords: ['coupons', 'discounts', 'campaigns', 'vouchers'],
  },

  // 02. FINANCE & ACCOUNTS
  {
    href: '/admin/payments',
    label: 'Payments & Ledger',
    shortLabel: 'Payments',
    icon: CreditCard,
    permission: 'finance:read',
    sectionId: 'finance',
    category: 'FINANCE & ACCOUNTS',
    mobileGroup: 'FINANCE & ACCOUNTS',
    keywords: ['cash', 'liquidity', 'expenses', 'accounting', 'ledger', 'payout', 'income'],
  },
  {
    href: '/admin/reports',
    label: 'Reports & Analytics',
    shortLabel: 'Reports',
    icon: BarChart3,
    permission: 'reports:view',
    sectionId: 'finance',
    category: 'FINANCE & ACCOUNTS',
    mobileGroup: 'FINANCE & ACCOUNTS',
    keywords: ['profit', 'loss', 'p&l', 'valuation', 'sales report', 'export'],
  },

  // 03. PEOPLE & SERVICES
  {
    href: '/admin/customers',
    label: 'Customer CRM',
    shortLabel: 'Customers',
    icon: Users,
    permission: 'customers:read',
    sectionId: 'people',
    category: 'PEOPLE & SERVICES',
    mobileGroup: 'PEOPLE & SERVICES',
    keywords: ['clients', 'buyers', 'customer ledger', 'crm', 'contacts'],
  },
  {
    href: '/admin/sellers',
    label: 'Merchant Sellers',
    shortLabel: 'Sellers',
    icon: Store,
    permission: 'products:read',
    sectionId: 'people',
    category: 'PEOPLE & SERVICES',
    mobileGroup: 'PEOPLE & SERVICES',
    keywords: ['vendors', 'merchants', 'marketplace', 'suppliers'],
  },
  {
    href: '/admin/jobs',
    label: 'Service & Repair Jobs',
    shortLabel: 'Jobs',
    icon: Briefcase,
    permission: 'jobs:read',
    badgeKey: 'requestedBookings',
    sectionId: 'people',
    category: 'PEOPLE & SERVICES',
    mobileGroup: 'PEOPLE & SERVICES',
    keywords: ['bookings', 'dispatch', 'repair', 'service requests', 'field work'],
  },
  {
    href: '/admin/services',
    label: 'Electrical Services',
    shortLabel: 'Services',
    icon: Zap,
    permission: 'services:read',
    sectionId: 'people',
    category: 'PEOPLE & SERVICES',
    mobileGroup: 'PEOPLE & SERVICES',
    keywords: ['service catalog', 'ac', 'cctv', 'electrical', 'installation'],
  },
  {
    href: '/admin/warranties',
    label: 'Warranty & Claims',
    shortLabel: 'Warranty',
    icon: ShieldCheck,
    permission: 'orders:read',
    badgeKey: 'warrantyClaims',
    sectionId: 'people',
    category: 'PEOPLE & SERVICES',
    mobileGroup: 'PEOPLE & SERVICES',
    keywords: ['rma', 'claims', 'guarantee', 'device registration'],
  },
  {
    href: '/admin/technicians',
    label: 'Technicians',
    shortLabel: 'Techs',
    icon: Wrench,
    permission: 'technicians:read',
    badgeKey: 'pendingTechnicians',
    sectionId: 'people',
    category: 'PEOPLE & SERVICES',
    mobileGroup: 'PEOPLE & SERVICES',
    keywords: ['electricians', 'engineers', 'field team', 'verification'],
  },
  {
    href: '/admin/training',
    label: 'Training Academy',
    shortLabel: 'Training',
    icon: GraduationCap,
    permission: 'technicians:read',
    sectionId: 'people',
    category: 'PEOPLE & SERVICES',
    mobileGroup: 'PEOPLE & SERVICES',
    keywords: ['courses', 'certificates', 'academy', 'students'],
  },
  {
    href: '/admin/support',
    label: 'Support Tickets',
    shortLabel: 'Support',
    icon: LifeBuoy,
    permission: 'support:read',
    badgeKey: 'openTickets',
    sectionId: 'people',
    category: 'PEOPLE & SERVICES',
    mobileGroup: 'PEOPLE & SERVICES',
    keywords: ['helpdesk', 'complaints', 'tickets', 'disputes'],
  },
  {
    href: '/admin/digital-solutions',
    label: 'Digital Solutions',
    shortLabel: 'Digital',
    icon: Code2,
    permission: 'leads:read',
    sectionId: 'people',
    category: 'PEOPLE & SERVICES',
    mobileGroup: 'PEOPLE & SERVICES',
    keywords: ['web development', 'software leads', 'b2b'],
  },
  {
    href: '/admin/erp-leads',
    label: 'ERP Leads',
    shortLabel: 'ERP Leads',
    icon: Building,
    permission: 'leads:read',
    sectionId: 'people',
    category: 'PEOPLE & SERVICES',
    mobileGroup: 'PEOPLE & SERVICES',
    keywords: ['enterprise leads', 'demo requests', 'saas'],
  },

  // 04. ONLINE STORE & CONTENT
  {
    href: '/admin/cms',
    label: 'Banners & Content CMS',
    shortLabel: 'CMS',
    icon: FileText,
    permission: 'cms:read',
    sectionId: 'store',
    category: 'ONLINE STORE & CONTENT',
    mobileGroup: 'ONLINE STORE & CONTENT',
    keywords: ['hero', 'banners', 'website', 'gallery', 'guides', 'content'],
  },
  {
    href: '/admin/reviews',
    label: 'Product Reviews',
    shortLabel: 'Reviews',
    icon: Star,
    permission: 'reviews:read',
    sectionId: 'store',
    category: 'ONLINE STORE & CONTENT',
    mobileGroup: 'ONLINE STORE & CONTENT',
    keywords: ['ratings', 'feedback', 'testimonials'],
  },
  {
    href: '/admin/seo',
    label: 'SEO Management',
    shortLabel: 'SEO',
    icon: Search,
    permission: 'settings:write',
    sectionId: 'store',
    category: 'ONLINE STORE & CONTENT',
    mobileGroup: 'ONLINE STORE & CONTENT',
    keywords: ['meta tags', 'sitemap', 'google', 'search engine'],
  },
  {
    href: '/admin/notifications',
    label: 'Notifications',
    shortLabel: 'Alerts',
    icon: Bell,
    permission: 'notifications:read',
    badgeKey: 'unreadNotifications',
    sectionId: 'store',
    category: 'ONLINE STORE & CONTENT',
    mobileGroup: 'ONLINE STORE & CONTENT',
    keywords: ['alerts', 'announcements', 'broadcast', 'messages'],
  },

  // 05. SYSTEM & ADMINISTRATION
  {
    href: '/admin/branches',
    label: 'Branches & Locations',
    shortLabel: 'Branches',
    icon: Building2,
    permission: 'settings:write',
    sectionId: 'system',
    category: 'SYSTEM & ADMINISTRATION',
    mobileGroup: 'SYSTEM & ADMINISTRATION',
    keywords: ['showroom', 'hubs', 'warehouses', 'transfers'],
  },
  {
    href: '/admin/staff',
    label: 'Roles & Staff RBAC',
    shortLabel: 'Staff',
    icon: UserCog,
    permission: 'staff:manage',
    sectionId: 'system',
    category: 'SYSTEM & ADMINISTRATION',
    mobileGroup: 'SYSTEM & ADMINISTRATION',
    keywords: ['employees', 'permissions', 'users', 'rbac', 'roles'],
  },
  {
    href: '/admin/settings',
    label: 'System Control Center',
    shortLabel: 'Settings',
    icon: Settings,
    permission: 'settings:write',
    sectionId: 'system',
    category: 'SYSTEM & ADMINISTRATION',
    mobileGroup: 'SYSTEM & ADMINISTRATION',
    keywords: ['configuration', 'preferences', 'system reset', 'legal', 'tax'],
  },
  {
    href: '/admin/audit-logs',
    label: 'Audit Logs',
    shortLabel: 'Audits',
    icon: History,
    permission: 'audit:read',
    sectionId: 'system',
    category: 'SYSTEM & ADMINISTRATION',
    mobileGroup: 'SYSTEM & ADMINISTRATION',
    keywords: ['security logs', 'activity trail', 'compliance'],
  },
  {
    href: '/admin/recycle-bin',
    label: 'Recycle Bin',
    shortLabel: 'Recovery',
    icon: RotateCcw,
    permission: 'audit:read',
    sectionId: 'system',
    category: 'SYSTEM & ADMINISTRATION',
    mobileGroup: 'SYSTEM & ADMINISTRATION',
    keywords: ['restore', 'deleted items', 'archived'],
  },
];

// Additional sub-route permission mapping (routes not directly in the sidebar)
export const EXTRA_ROUTE_PERMISSIONS: Array<{ prefix: string; permission: AdminPermission; title: string }> = [
  { prefix: '/admin/settings/system-reset', permission: 'system:reset', title: 'System Reset' },
];
