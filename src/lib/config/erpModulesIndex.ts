import { AdminPermission } from '@/lib/permissions';

export interface ErpModuleSearchEntry {
  href: string;
  label: string;
  category: string;
  permission?: AdminPermission;
  keywords: string[];
}

export const ERP_MODULES_SEARCH_INDEX: ErpModuleSearchEntry[] = [
  { href: '/admin/dashboard', label: 'Dashboard', category: 'MAIN WORKSPACE', permission: 'dashboard:view', keywords: ['home', 'overview', 'kpi', 'summary'] },
  { href: '/admin/pos', label: 'POS / Billing', category: 'MAIN WORKSPACE', permission: 'pos:access', keywords: ['pos', 'billing', 'invoice', 'counter', 'sale', 'barcode'] },
  { href: '/admin/orders', label: 'Sales & Invoices', category: 'MAIN WORKSPACE', permission: 'orders:read', keywords: ['orders', 'sales', 'invoices', 'delivery', 'returns'] },
  { href: '/admin/products', label: 'Product Catalog', category: 'MAIN WORKSPACE', permission: 'products:read', keywords: ['products', 'catalog', 'sku', 'items', 'price'] },
  { href: '/admin/purchases', label: 'Purchase Inflow', category: 'MAIN WORKSPACE', permission: 'purchases:read', keywords: ['purchase', 'inflow', 'supplier', 'procurement', 'po'] },
  { href: '/admin/inventory', label: 'Inventory & Serials', category: 'MAIN WORKSPACE', permission: 'inventory:read', keywords: ['inventory', 'stock', 'serials', 'warehouse', 'transfer'] },
  { href: '/admin/categories', label: 'Categories', category: 'MAIN WORKSPACE', permission: 'products:read', keywords: ['categories', 'departments'] },
  { href: '/admin/emi', label: 'Laptop EMI System', category: 'MAIN WORKSPACE', permission: 'finance:emi', keywords: ['emi', 'installment', 'laptop', 'collection'] },
  { href: '/admin/promotions', label: 'Promotions & Offers', category: 'MAIN WORKSPACE', permission: 'products:write', keywords: ['promo', 'coupons', 'discounts'] },
  { href: '/admin/payments', label: 'Payments & Ledger', category: 'FINANCE & ACCOUNTS', permission: 'finance:read', keywords: ['cash', 'liquidity', 'expenses', 'ledger', 'accounting', 'payments'] },
  { href: '/admin/reports', label: 'Reports & Analytics', category: 'FINANCE & ACCOUNTS', permission: 'reports:view', keywords: ['reports', 'analytics', 'profit', 'loss', 'valuation'] },
  { href: '/admin/customers', label: 'Customer CRM', category: 'PEOPLE & SERVICES', permission: 'customers:read', keywords: ['customers', 'crm', 'clients', 'ledger'] },
  { href: '/admin/sellers', label: 'Merchant Sellers', category: 'PEOPLE & SERVICES', permission: 'products:read', keywords: ['sellers', 'merchants', 'vendors'] },
  { href: '/admin/jobs', label: 'Service & Repair Jobs', category: 'PEOPLE & SERVICES', permission: 'jobs:read', keywords: ['jobs', 'bookings', 'dispatch', 'repair', 'service'] },
  { href: '/admin/services', label: 'Electrical Services', category: 'PEOPLE & SERVICES', permission: 'services:read', keywords: ['electrical', 'services', 'ac', 'cctv'] },
  { href: '/admin/warranties', label: 'Warranty & Claims', category: 'PEOPLE & SERVICES', permission: 'orders:read', keywords: ['warranty', 'claims', 'rma', 'guarantee'] },
  { href: '/admin/technicians', label: 'Technicians', category: 'PEOPLE & SERVICES', permission: 'technicians:read', keywords: ['technicians', 'electricians', 'engineers'] },
  { href: '/admin/training', label: 'Training Academy', category: 'PEOPLE & SERVICES', permission: 'technicians:read', keywords: ['training', 'courses', 'academy'] },
  { href: '/admin/support', label: 'Support Tickets', category: 'PEOPLE & SERVICES', permission: 'support:read', keywords: ['support', 'tickets', 'helpdesk', 'disputes'] },
  { href: '/admin/digital-solutions', label: 'Digital Solutions', category: 'PEOPLE & SERVICES', permission: 'leads:read', keywords: ['digital', 'web', 'software', 'leads'] },
  { href: '/admin/erp-leads', label: 'ERP Leads', category: 'PEOPLE & SERVICES', permission: 'leads:read', keywords: ['erp', 'leads', 'demo'] },
  { href: '/admin/cms', label: 'Banners & Content CMS', category: 'ONLINE STORE & CONTENT', permission: 'cms:read', keywords: ['cms', 'banners', 'hero', 'website', 'content'] },
  { href: '/admin/reviews', label: 'Product Reviews', category: 'ONLINE STORE & CONTENT', permission: 'reviews:read', keywords: ['reviews', 'ratings'] },
  { href: '/admin/seo', label: 'SEO Management', category: 'ONLINE STORE & CONTENT', permission: 'settings:write', keywords: ['seo', 'meta', 'google'] },
  { href: '/admin/notifications', label: 'Notifications', category: 'ONLINE STORE & CONTENT', permission: 'notifications:read', keywords: ['notifications', 'alerts'] },
  { href: '/admin/branches', label: 'Branches & Locations', category: 'SYSTEM & ADMINISTRATION', permission: 'settings:write', keywords: ['branches', 'showroom', 'locations'] },
  { href: '/admin/staff', label: 'Roles & Staff RBAC', category: 'SYSTEM & ADMINISTRATION', permission: 'staff:manage', keywords: ['staff', 'roles', 'rbac', 'employees', 'permissions'] },
  { href: '/admin/settings', label: 'System Control Center', category: 'SYSTEM & ADMINISTRATION', permission: 'settings:write', keywords: ['settings', 'system', 'config', 'control'] },
  { href: '/admin/audit-logs', label: 'Audit Logs', category: 'SYSTEM & ADMINISTRATION', permission: 'audit:read', keywords: ['audit', 'logs', 'history'] },
  { href: '/admin/recycle-bin', label: 'Recycle Bin', category: 'SYSTEM & ADMINISTRATION', permission: 'audit:read', keywords: ['recycle', 'restore', 'deleted'] },
];
