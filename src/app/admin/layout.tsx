'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/context/AuthContext';
import { isStaffOrAdmin, hasPermission, AdminPermission } from '@/lib/permissions';
import {
  LayoutDashboard,
  Package,
  Layers,
  Boxes,
  ShoppingBag,
  Users,
  CreditCard,
  CalendarCheck,
  Zap,
  Wrench,
  Briefcase,
  Code2,
  Building,
  Star,
  Tag,
  FileText,
  Bell,
  LifeBuoy,
  BarChart3,
  ShieldCheck,
  GraduationCap,
  Store,
  Settings,
  History,
  Menu,
  ChevronLeft,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Plus,
  LogOut,
  Building2,
  ChevronDown,
  Loader2,
  RotateCcw,
  ShieldAlert,
  ScanBarcode,
  Home,
  LayoutGrid,
  X,
  Receipt,
  PackagePlus,
} from 'lucide-react';

interface SidebarItem {
  href: string;
  label: string;
  shortLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: AdminPermission;
  badge?: string;
  category: string;
  mobileGroup: string;
}

const SIDEBAR_ITEMS: SidebarItem[] = [
  // Core
  { href: '/admin/dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard, permission: 'dashboard:view', category: 'General', mobileGroup: 'Sales & Orders' },
  { href: '/admin/pos', label: 'POS & Billing', shortLabel: 'POS', icon: ScanBarcode, permission: 'pos:access', badge: 'FAST', category: 'Sales & Orders', mobileGroup: 'Sales & Orders' },

  // Sales & Orders
  { href: '/admin/orders', label: 'Orders', shortLabel: 'Orders', icon: ShoppingBag, permission: 'orders:read', category: 'Sales & Orders', mobileGroup: 'Sales & Orders' },
  { href: '/admin/warranties', label: 'Warranties & Claims', shortLabel: 'Warranty', icon: ShieldCheck, permission: 'orders:read', category: 'Sales & Orders', mobileGroup: 'Sales & Orders' },
  { href: '/admin/promotions', label: 'Promotions', shortLabel: 'Promos', icon: Tag, permission: 'products:write', category: 'Sales & Orders', mobileGroup: 'Sales & Orders' },

  // Products & Inventory
  { href: '/admin/products', label: 'Products', shortLabel: 'Products', icon: Package, permission: 'products:read', category: 'Products & Inventory', mobileGroup: 'Products & Inventory' },
  { href: '/admin/purchases', label: 'Purchase Inflow', shortLabel: 'Purchases', icon: PackagePlus, permission: 'purchases:read', category: 'Products & Inventory', mobileGroup: 'Products & Inventory' },
  { href: '/admin/inventory', label: 'Inventory & Stock', shortLabel: 'Stock', icon: Boxes, permission: 'inventory:read', category: 'Products & Inventory', mobileGroup: 'Products & Inventory' },
  { href: '/admin/categories', label: 'Categories', shortLabel: 'Categories', icon: Layers, permission: 'products:read', category: 'Products & Inventory', mobileGroup: 'Products & Inventory' },

  // Customers & Suppliers
  { href: '/admin/customers', label: 'Customers', shortLabel: 'Customers', icon: Users, permission: 'customers:read', category: 'Customers & Suppliers', mobileGroup: 'Customers & Suppliers' },
  { href: '/admin/sellers', label: 'Merchant Sellers', shortLabel: 'Sellers', icon: Store, permission: 'products:read', category: 'Customers & Suppliers', mobileGroup: 'Customers & Suppliers' },
  { href: '/admin/digital-solutions', label: 'Digital Solutions', shortLabel: 'Digital', icon: Code2, permission: 'leads:read', category: 'Customers & Suppliers', mobileGroup: 'Customers & Suppliers' },
  { href: '/admin/erp-leads', label: 'ERP Leads', shortLabel: 'ERP Leads', icon: Building, permission: 'leads:read', category: 'Customers & Suppliers', mobileGroup: 'Customers & Suppliers' },

  // Payments & Accounting
  { href: '/admin/payments', label: 'Payments & Ledger', shortLabel: 'Payments', icon: CreditCard, permission: 'finance:read', category: 'Payments & Accounting', mobileGroup: 'Payments & Accounting' },
  { href: '/admin/emi', label: 'EMI Management', shortLabel: 'EMI', icon: CalendarCheck, permission: 'finance:emi', category: 'Payments & Accounting', mobileGroup: 'Payments & Accounting' },

  // Services & Technicians
  { href: '/admin/jobs', label: 'Job Management', shortLabel: 'Jobs', icon: Briefcase, permission: 'jobs:read', category: 'Services & Technicians', mobileGroup: 'Services & Technicians' },
  { href: '/admin/technicians', label: 'Technicians', shortLabel: 'Techs', icon: Wrench, permission: 'technicians:read', category: 'Services & Technicians', mobileGroup: 'Services & Technicians' },
  { href: '/admin/services', label: 'Electrical Services', shortLabel: 'Services', icon: Zap, permission: 'services:read', category: 'Services & Technicians', mobileGroup: 'Services & Technicians' },
  { href: '/admin/training', label: 'Training Academy', shortLabel: 'Training', icon: GraduationCap, permission: 'technicians:read', category: 'Services & Technicians', mobileGroup: 'Services & Technicians' },

  // Reports & Analytics
  { href: '/admin/reports', label: 'Reports & Analytics', shortLabel: 'Reports', icon: BarChart3, permission: 'reports:view', category: 'Reports & Analytics', mobileGroup: 'Reports & Analytics' },
  { href: '/admin/reviews', label: 'Reviews', shortLabel: 'Reviews', icon: Star, permission: 'reviews:read', category: 'Reports & Analytics', mobileGroup: 'Reports & Analytics' },
  { href: '/admin/support', label: 'Support Tickets', shortLabel: 'Support', icon: LifeBuoy, permission: 'support:read', category: 'Reports & Analytics', mobileGroup: 'Reports & Analytics' },
  { href: '/admin/notifications', label: 'Notifications', shortLabel: 'Alerts', icon: Bell, permission: 'notifications:read', category: 'Reports & Analytics', mobileGroup: 'Reports & Analytics' },

  // Administration
  { href: '/admin/staff', label: 'Staff & Roles', shortLabel: 'Staff', icon: ShieldCheck, permission: 'staff:manage', category: 'Administration', mobileGroup: 'Administration' },
  { href: '/admin/branches', label: 'Branches', shortLabel: 'Branches', icon: Building2, permission: 'settings:write', category: 'Administration', mobileGroup: 'Administration' },
  { href: '/admin/cms', label: 'Content CMS', shortLabel: 'CMS', icon: FileText, permission: 'cms:read', category: 'Administration', mobileGroup: 'Administration' },
  { href: '/admin/seo', label: 'SEO Management', shortLabel: 'SEO', icon: Search, permission: 'settings:write', category: 'Administration', mobileGroup: 'Administration' },
  { href: '/admin/audit-logs', label: 'Audit Logs', shortLabel: 'Audits', icon: History, permission: 'audit:read', category: 'Administration', mobileGroup: 'Administration' },
  { href: '/admin/recycle-bin', label: 'Recycle Bin', shortLabel: 'Recovery', icon: RotateCcw, permission: 'audit:read', category: 'Administration', mobileGroup: 'Administration' },

  // Settings
  { href: '/admin/settings', label: 'Settings', shortLabel: 'Settings', icon: Settings, permission: 'settings:write', category: 'Settings', mobileGroup: 'Settings' },
];

const MOBILE_DRAWER_GROUPS = [
  'Sales & Orders',
  'Products & Inventory',
  'Customers & Suppliers',
  'Payments & Accounting',
  'Services & Technicians',
  'Reports & Analytics',
  'Administration',
  'Settings',
];

const BRANCHES = [
  'Moulvibazar Headquarters',
  'Sreemangal Regional Branch',
  'Sylhet Central Hub',
  'Dhaka Enterprise Center',
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const isLoginPage = pathname === '/admin/login';

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [hoveredNavTooltip, setHoveredNavTooltip] = useState<{ label: string; top: number } | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState(BRANCHES[0]);
  const [branchDropdownOpen, setBranchDropdownOpen] = useState(false);
  const [quickActionOpen, setQuickActionOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const fetchUnread = async () => {
      try {
        const res = await fetch('/api/v1/admin/notifications');
        if (res.ok && active) {
          const data = await res.json();
          setUnreadNotifications(data.unreadCount || 0);
        }
      } catch {}
    };

    fetchUnread();
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    if (!globalSearch.trim() || globalSearch.length < 2) {
      setSearchResults([]);
      setShowSearchResults(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`/api/v1/admin/search?q=${encodeURIComponent(globalSearch.trim())}`);
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data.results || []);
          setShowSearchResults(true);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsSearching(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [globalSearch]);

  useEffect(() => {
    if (isLoginPage) return;

    if (!isLoading) {
      if (!user) {
        router.replace('/admin/login?redirect=' + encodeURIComponent(pathname || '/admin/dashboard'));
      } else if (!isStaffOrAdmin(user)) {
        router.replace('/admin/login?error=unauthorized');
      }
    }
  }, [user, isLoading, pathname, router, isLoginPage]);

  // Close drawers/dropdowns on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setMobileSearchOpen(false);
    setQuickActionOpen(false);
    setBranchDropdownOpen(false);
    setShowSearchResults(false);
    setHoveredNavTooltip(null);
  }, [pathname]);

  // Clear collapsed tooltip when expanding sidebar
  useEffect(() => {
    if (!sidebarCollapsed) {
      setHoveredNavTooltip(null);
    }
  }, [sidebarCollapsed]);

  const authorizedItems = useMemo(() => {
    if (!user) return [];
    return SIDEBAR_ITEMS.filter((item) => !item.permission || hasPermission(user, item.permission));
  }, [user]);

  // Build RBAC-compliant Bottom Navigation (max 4 primary tabs + More)
  const mobileBottomTabs = useMemo(() => {
    if (!user) return [];
    const primaryCandidates: Array<{
      href: string;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      permission: AdminPermission;
      highlight?: boolean;
    }> = [
      { href: '/admin/dashboard', label: 'Home', icon: Home, permission: 'dashboard:view' },
      { href: '/admin/pos', label: 'POS', icon: ScanBarcode, permission: 'pos:access', highlight: true },
      { href: '/admin/products', label: 'Products', icon: Package, permission: 'products:read' },
      { href: '/admin/orders', label: 'Orders', icon: ShoppingBag, permission: 'orders:read' },
      // Role-aware fallbacks when a user doesn't have POS/Products/Orders (e.g., Accountant, Inventory, Service Manager)
      { href: '/admin/inventory', label: 'Stock', icon: Boxes, permission: 'inventory:read' },
      { href: '/admin/payments', label: 'Payments', icon: CreditCard, permission: 'finance:read' },
      { href: '/admin/emi', label: 'EMI', icon: CalendarCheck, permission: 'finance:emi' },
      { href: '/admin/jobs', label: 'Jobs', icon: Briefcase, permission: 'jobs:read' },
      { href: '/admin/technicians', label: 'Techs', icon: Wrench, permission: 'technicians:read' },
      { href: '/admin/customers', label: 'Customers', icon: Users, permission: 'customers:read' },
      { href: '/admin/support', label: 'Support', icon: LifeBuoy, permission: 'support:read' },
      { href: '/admin/reports', label: 'Reports', icon: BarChart3, permission: 'reports:view' },
    ];

    const allowed = primaryCandidates.filter((item) => hasPermission(user, item.permission));
    return allowed.slice(0, 4);
  }, [user]);

  const currentPageTitle = useMemo(() => {
    const matched = SIDEBAR_ITEMS.find(
      (item) => pathname === item.href || pathname?.startsWith(item.href + '/')
    );
    if (matched) return matched.shortLabel || matched.label;
    if (pathname?.includes('system-reset')) return 'System Reset';
    return 'ERP';
  }, [pathname]);

  const quickActions = useMemo(() => {
    if (!user) return [];
    const all = [
      { href: '/admin/pos', label: 'New POS Bill', icon: Receipt, color: 'text-brand-600', permission: 'pos:access' as AdminPermission },
      { href: '/admin/purchases?tab=new', label: 'Purchase Inflow', icon: PackagePlus, color: 'text-emerald-600', permission: 'purchases:create' as AdminPermission },
      { href: '/admin/products?action=new', label: 'Add Product', icon: Package, color: 'text-indigo-600', permission: 'products:write' as AdminPermission },
      { href: '/admin/inventory?action=adjust', label: 'Stock Entry', icon: Boxes, color: 'text-sky-600', permission: 'inventory:adjust' as AdminPermission },
      { href: '/admin/customers?action=new', label: 'Add Customer', icon: Users, color: 'text-emerald-600', permission: 'customers:write' as AdminPermission },
      { href: '/admin/payments?action=new', label: 'Record Payment', icon: CreditCard, color: 'text-amber-600', permission: 'finance:read' as AdminPermission },
      { href: '/admin/services?action=new', label: 'New Service', icon: Zap, color: 'text-purple-600', permission: 'services:write' as AdminPermission },
      { href: '/admin/staff?action=invite', label: 'Add Staff', icon: ShieldCheck, color: 'text-teal-600', permission: 'staff:manage' as AdminPermission },
    ];
    return all.filter((a) => hasPermission(user, a.permission));
  }, [user]);

  const handleLogout = async () => {
    await logout();
    router.replace('/admin/login');
  };

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!globalSearch.trim()) return;
    router.push(`/admin/products?search=${encodeURIComponent(globalSearch.trim())}`);
    setShowSearchResults(false);
    setMobileSearchOpen(false);
  };

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-brand-500" />
        <p className="text-xs text-slate-400 font-medium">Verifying ERP session...</p>
      </div>
    );
  }

  if (!user || !isStaffOrAdmin(user)) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-brand-500" />
        <p className="text-xs text-slate-400 font-medium">Redirecting to admin login...</p>
      </div>
    );
  }

  const isPosPage = pathname === '/admin/pos' || pathname?.startsWith('/admin/pos/');

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#F4F6F8] text-slate-900 flex flex-col antialiased erp-mobile-shell">
      {/* 1A. COMPACT MOBILE APP HEADER (<1024px) */}
      <header
        className="lg:hidden sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-[0_1px_4px_rgba(15,23,42,0.04)] pt-safe"
        aria-label="Mobile ERP Header"
      >
        <div className="px-3 h-[52px] flex items-center justify-between gap-2">
          {/* Left: Small Logo + Current Page Title */}
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href="/admin/dashboard"
              className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center shrink-0 shadow-2xs app-tap"
              title="NEED ELECTRO ERP"
            >
              <Image
                src="/brand/needelectro-icon.png"
                alt="NEED ELECTRO"
                width={24}
                height={24}
                className="w-5 h-5 object-contain"
                priority
              />
            </Link>
            <div className="min-w-0 flex flex-col">
              <span className="font-extrabold text-[14px] text-slate-950 tracking-tight leading-tight truncate">
                {currentPageTitle}
              </span>
              <span className="text-[10px] font-bold text-brand-600 uppercase tracking-wider leading-none truncate">
                NEED ELECTRO ERP
              </span>
            </div>
          </div>

          {/* Right: Compact Search, Quick Action, Notification, Profile */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => setMobileSearchOpen(!mobileSearchOpen)}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 active:bg-slate-200 transition app-tap"
              aria-label="Global ERP Search"
            >
              {mobileSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>

            {quickActions.length > 0 && (
              <div className="relative">
                <button
                  onClick={() => setQuickActionOpen(!quickActionOpen)}
                  className="h-8 px-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[11px] font-bold flex items-center gap-1 shadow-2xs active:scale-95 transition app-tap"
                  aria-label="Quick Actions"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Quick</span>
                </button>

                {quickActionOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setQuickActionOpen(false)}
                    />
                    <div className="absolute right-0 mt-1.5 w-48 bg-white rounded-xl border border-slate-200 shadow-xl py-1.5 z-50">
                      {quickActions.map((act) => {
                        const Icon = act.icon;
                        return (
                          <Link
                            key={act.href}
                            href={act.href}
                            onClick={() => setQuickActionOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 text-xs text-slate-800 hover:bg-slate-50 font-semibold"
                          >
                            <Icon className={`w-3.5 h-3.5 ${act.color}`} />
                            <span>{act.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            {hasPermission(user, 'notifications:read') && (
              <Link
                href="/admin/notifications"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 transition relative app-tap"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifications > 0 && (
                  <span className="absolute top-1 right-1 bg-red-600 text-white text-[9px] font-black rounded-full px-1 min-w-[15px] h-[15px] flex items-center justify-center">
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </span>
                )}
              </Link>
            )}

            <button
              onClick={() => setMobileMenuOpen(true)}
              className="w-8 h-8 rounded-lg bg-gradient-to-tr from-brand-700 to-brand-500 text-white font-black text-xs flex items-center justify-center shadow-2xs ml-0.5 app-tap"
              aria-label="User Menu"
              title={`${user.name} (${user.role})`}
            >
              {user.name.charAt(0).toUpperCase()}
            </button>
          </div>
        </div>

        {/* Expandable Mobile Global Search Bar */}
        {mobileSearchOpen && (
          <div className="px-3 pb-2.5 pt-1 border-t border-slate-100 bg-white relative">
            <form onSubmit={handleGlobalSearch} className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                autoFocus
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search SKU, order #, phone, customer..."
                className="w-full h-10 pl-9 pr-8 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              />
              {isSearching && (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              )}
            </form>
            {showSearchResults && (
              <div className="mt-1.5 bg-white rounded-xl border border-slate-200 shadow-lg max-h-64 overflow-y-auto divide-y divide-slate-100">
                {searchResults.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-400">No matching records found.</div>
                ) : (
                  searchResults.map((item, idx) => (
                    <Link
                      key={idx}
                      href={item.link}
                      onClick={() => {
                        setShowSearchResults(false);
                        setMobileSearchOpen(false);
                        setGlobalSearch('');
                      }}
                      className="p-2.5 flex items-center justify-between gap-2 hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${item.badgeColor || 'bg-slate-100 text-slate-700'}`}>
                            {item.type}
                          </span>
                          <span className="text-xs font-bold text-slate-900 truncate">{item.title}</span>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate">{item.subtitle}</p>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                    </Link>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </header>

      {/* 1B. DESKTOP GLOBAL NAVIGATION HEADER (>=1024px — Compact Laptop-Optimized) */}
      <header className="hidden lg:block sticky top-0 z-40 shrink-0 bg-white border-b border-slate-200/90 shadow-2xs">
        <div className="px-3 xl:px-4 h-12 flex items-center justify-between gap-2.5">
          {/* Left: Logo & Sidebar Collapse Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <Link href="/admin/dashboard" className="flex items-center gap-2 group">
              <div className="w-7 h-7 rounded-lg bg-[#002B5B] flex items-center justify-center shadow-2xs shrink-0">
                <Image
                  src="/brand/needelectro-icon.png"
                  alt="NEED ELECTRO"
                  width={24}
                  height={24}
                  className="w-5 h-5 object-contain"
                  priority
                />
              </div>
              <div className="flex flex-col">
                <span className="font-black text-[13px] text-[#002B5B] tracking-tight leading-none group-hover:text-[#008CFF] transition-colors">
                  NEED ELECTRO
                </span>
                <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#008CFF] leading-tight mt-0.5">
                  ERP Console
                </span>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="flex items-center justify-center w-7 h-7 rounded-lg text-slate-500 hover:text-[#002B5B] hover:bg-slate-100 border border-transparent hover:border-slate-200 transition ml-1"
              title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
              aria-label={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
              aria-expanded={!sidebarCollapsed}
            >
              {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          </div>

          {/* Center: Compact Global Search Bar with Live Overlay */}
          <div className="flex flex-1 max-w-[260px] xl:max-w-[340px] 2xl:max-w-md mx-2 relative">
            <form onSubmit={handleGlobalSearch} className="w-full relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onFocus={() => {
                  if (searchResults.length > 0) setShowSearchResults(true);
                }}
                placeholder="Quick search orders, SKUs, customers..."
                className="w-full h-8 pl-8 pr-7 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-hidden focus:bg-white focus:ring-2 focus:ring-[#008CFF]/20 focus:border-[#008CFF] transition"
              />
              {isSearching && (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
              )}
            </form>

            {showSearchResults && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden z-50 max-h-80 overflow-y-auto">
                <div className="px-3 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-500">
                  <span>Search Matches ({searchResults.length})</span>
                  <button onClick={() => setShowSearchResults(false)} className="text-slate-400 hover:text-slate-700">
                    Close
                  </button>
                </div>
                {searchResults.length === 0 ? (
                  <div className="p-5 text-center text-xs text-slate-400">No matching records found.</div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {searchResults.map((item, idx) => (
                      <Link
                        key={idx}
                        href={item.link}
                        onClick={() => {
                          setShowSearchResults(false);
                          setGlobalSearch('');
                        }}
                        className="p-2.5 flex items-start justify-between gap-2.5 hover:bg-slate-50 transition block"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${item.badgeColor || 'bg-slate-100 text-slate-700'}`}>
                              {item.type}
                            </span>
                            <span className="text-xs font-bold text-slate-900 truncate">{item.title}</span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5 truncate">{item.subtitle}</p>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0 self-center" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: POS Button, Branch Selector, Quick Actions, Notifications, Profile */}
          <div className="flex items-center gap-1.5 xl:gap-2 shrink-0">
            {hasPermission(user, 'pos:access') && (
              <Link
                href="/admin/pos"
                className={`h-8 flex items-center gap-1.5 px-2.5 rounded-lg text-[11px] font-bold transition shadow-2xs ${
                  isPosPage
                    ? 'bg-[#002B5B] text-white'
                    : 'bg-[#008CFF] hover:bg-[#0267C1] text-white'
                }`}
              >
                <ScanBarcode className="w-3.5 h-3.5" />
                <span>POS</span>
              </Link>
            )}

            {/* Branch Selector — accessible across laptop & desktop screens */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setBranchDropdownOpen(!branchDropdownOpen)}
                className="h-8 flex items-center gap-1.5 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 transition"
                title={`Active Branch: ${selectedBranch}`}
              >
                <Building2 className="w-3.5 h-3.5 text-[#008CFF] shrink-0" />
                <span className="max-w-[115px] xl:max-w-[145px] truncate">{selectedBranch}</span>
                <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
              </button>

              {branchDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setBranchDropdownOpen(false)} />
                  <div className="absolute right-0 mt-1.5 w-60 bg-white rounded-xl border border-slate-200 shadow-xl py-1.5 z-50">
                    <div className="px-3 py-1 text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                      Select Active Branch
                    </div>
                    {BRANCHES.map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => {
                          setSelectedBranch(b);
                          setBranchDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3 py-1.5 text-xs font-medium transition flex items-center justify-between ${
                          selectedBranch === b ? 'bg-[#EFF7FF] text-[#008CFF] font-bold' : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span className="truncate">{b}</span>
                        {selectedBranch === b && <span className="w-1.5 h-1.5 rounded-full bg-[#008CFF]" />}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Quick Actions Dropdown */}
            {quickActions.length > 0 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setQuickActionOpen(!quickActionOpen)}
                  className="h-8 flex items-center gap-1 px-2.5 rounded-lg bg-[#008CFF] hover:bg-[#0267C1] text-white text-[11px] font-bold shadow-2xs active:scale-95 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">Quick Action</span>
                  <span className="xl:hidden">Quick</span>
                </button>

                {quickActionOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setQuickActionOpen(false)} />
                    <div className="absolute right-0 mt-1.5 w-48 bg-white rounded-xl border border-slate-200 shadow-xl py-1.5 z-50">
                      {quickActions.map((act) => {
                        const Icon = act.icon;
                        return (
                          <Link
                            key={act.href}
                            href={act.href}
                            onClick={() => setQuickActionOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 font-medium"
                          >
                            <Icon className={`w-3.5 h-3.5 ${act.color}`} />
                            <span>{act.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Notifications Bell */}
            {hasPermission(user, 'notifications:read') && (
              <Link
                href="/admin/notifications"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 transition relative"
                title={unreadNotifications > 0 ? `${unreadNotifications} Unread Notifications` : 'Notifications'}
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifications > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-red-600 text-white text-[9px] font-black rounded-full px-1 min-w-[16px] h-[16px] flex items-center justify-center shadow-2xs">
                    {unreadNotifications > 99 ? '99+' : unreadNotifications}
                  </span>
                )}
              </Link>
            )}

            {/* Profile & Logout */}
            <div className="flex items-center gap-1.5 pl-1.5 border-l border-slate-200">
              <div
                className="w-7 h-7 rounded-lg bg-[#002B5B] flex items-center justify-center font-black text-[11px] text-white shadow-2xs shrink-0"
                title={`${user.name} (${user.role.replace(/_/g, ' ')})`}
              >
                {user.name.charAt(0).toUpperCase()}
              </div>
              <div className="hidden xl:flex flex-col text-left">
                <span className="text-[11px] font-bold text-slate-900 leading-tight truncate max-w-[100px]">{user.name}</span>
                <span className="text-[9px] font-extrabold text-[#008CFF] uppercase leading-none">{user.role.replace(/_/g, ' ')}</span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* 2. BODY LAYOUT: SIDEBAR + CONTENT */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* DESKTOP SIDEBAR (Compact 216px Laptop-Optimized + Collapsible 60px with Tooltips) */}
        <aside
          aria-label="ERP Sidebar Navigation"
          className={`hidden lg:flex flex-col shrink-0 bg-white border-r border-slate-200/90 transition-[width] duration-200 ease-out min-h-0 ${
            sidebarCollapsed ? 'w-[60px]' : 'w-[216px]'
          }`}
        >
          <div
            className="flex-1 overflow-y-auto py-2.5 px-2 space-y-3.5 scrollbar-thin"
            onScroll={() => setHoveredNavTooltip(null)}
          >
            {Array.from(new Set(authorizedItems.map((item) => item.category))).map((category) => {
              const allowedItems = authorizedItems.filter((item) => item.category === category);
              if (!allowedItems.length) return null;

              return (
                <div key={category} className="space-y-0.5">
                  {!sidebarCollapsed ? (
                    <div className="px-2.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1 truncate">
                      {category}
                    </div>
                  ) : (
                    <div className="mx-2 my-1.5 border-t border-slate-100 first:hidden" />
                  )}

                  {allowedItems.map(({ href, label, icon: Icon, badge }) => {
                    const isActive = pathname === href || pathname?.startsWith(href + '/');

                    return (
                      <Link
                        key={href}
                        href={href}
                        prefetch={false}
                        title={sidebarCollapsed ? label : undefined}
                        aria-label={label}
                        onMouseEnter={(e) => {
                          if (!sidebarCollapsed) return;
                          const rect = e.currentTarget.getBoundingClientRect();
                          setHoveredNavTooltip({ label, top: rect.top + rect.height / 2 });
                        }}
                        onMouseLeave={() => {
                          if (sidebarCollapsed) setHoveredNavTooltip(null);
                        }}
                        className={`group flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[12px] font-semibold transition-all ${
                          isActive
                            ? 'bg-[#008CFF] text-white shadow-xs shadow-[#008CFF]/20 font-bold'
                            : 'text-slate-600 hover:text-[#002B5B] hover:bg-slate-100/90'
                        } ${sidebarCollapsed ? 'justify-center px-0 w-10 h-9 mx-auto' : ''}`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 transition-transform ${
                            isActive ? 'text-white' : 'text-slate-400 group-hover:text-[#002B5B]'
                          }`}
                        />
                        {!sidebarCollapsed && <span className="truncate">{label}</span>}
                        {!sidebarCollapsed && badge && (
                          <span
                            className={`ml-auto px-1.5 py-0.5 rounded-full text-[9px] font-extrabold ${
                              isActive ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {badge}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {/* Sidebar Compact Footer with Collapse/Expand Button */}
          <div className="p-2 border-t border-slate-100 bg-slate-50/70 shrink-0">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-slate-600 hover:text-[#002B5B] hover:bg-slate-200/60 transition ${
                sidebarCollapsed ? 'justify-center px-0' : 'justify-between'
              }`}
              title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            >
              {!sidebarCollapsed && (
                <span className="flex items-center gap-1.5 truncate">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#008CFF] shrink-0" />
                  <span className="truncate">Collapse Menu</span>
                </span>
              )}
              {sidebarCollapsed ? (
                <ChevronRight className="w-4 h-4 text-[#002B5B]" />
              ) : (
                <ChevronLeft className="w-3.5 h-3.5 text-slate-400" />
              )}
            </button>
          </div>
        </aside>

        {/* Floating Tooltip for Collapsed Sidebar Icons (unclipped, zero overflow) */}
        {sidebarCollapsed && hoveredNavTooltip && (
          <div
            role="tooltip"
            style={{ top: hoveredNavTooltip.top }}
            className="hidden lg:flex fixed left-[66px] -translate-y-1/2 z-50 pointer-events-none items-center px-2.5 py-1 rounded-lg bg-[#002B5B] text-white text-[11px] font-bold shadow-lg whitespace-nowrap"
          >
            {hoveredNavTooltip.label}
          </div>
        )}

        {/* MOBILE APP-STYLE SIDE DRAWER / MORE MODULES SHEET (<1024px) */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex justify-end" role="dialog" aria-label="ERP Modules Menu">
            <div
              className="fixed inset-0 bg-slate-950/55 backdrop-blur-[2px]"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative w-[86vw] max-w-xs bg-white flex flex-col h-full shadow-2xl z-10">
              {/* Drawer User Profile Header */}
              <div className="px-4 py-3.5 bg-slate-950 text-white flex items-center justify-between gap-2 pt-safe">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center font-black text-sm shrink-0">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{user.name}</p>
                    <p className="text-[10px] font-extrabold text-brand-400 uppercase tracking-wider truncate">
                      {user.role.replace(/_/g, ' ')}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
                  aria-label="Close Menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Active Branch Quick Selector */}
              <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
                <Building2 className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                <select
                  aria-label="Active Branch"
                  value={selectedBranch}
                  onChange={(e) => setSelectedBranch(e.target.value)}
                  className="flex-1 bg-transparent text-[11px] font-bold text-slate-700 focus:outline-hidden !min-h-[30px]"
                >
                  {BRANCHES.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              {/* Logically Grouped Authorized Modules ONLY */}
              <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
                {MOBILE_DRAWER_GROUPS.map((group) => {
                  const groupItems = authorizedItems.filter((item) => item.mobileGroup === group);
                  if (groupItems.length === 0) return null;

                  return (
                    <div key={group} className="space-y-1">
                      <div className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        {group}
                      </div>
                      <div className="grid grid-cols-1 gap-0.5">
                        {groupItems.map(({ href, label, icon: Icon, badge }) => {
                          const isActive = pathname === href || pathname?.startsWith(href + '/');
                          return (
                            <Link
                              key={href}
                              href={href}
                              prefetch={false}
                              onClick={() => setMobileMenuOpen(false)}
                              className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] font-semibold transition app-tap ${
                                isActive
                                  ? 'bg-brand-600 text-white shadow-2xs'
                                  : 'text-slate-700 hover:bg-slate-100 active:bg-slate-200'
                              }`}
                            >
                              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                              <span className="truncate">{label}</span>
                              {badge && (
                                <span
                                  className={`ml-auto px-1.5 py-0.5 rounded text-[9px] font-black ${
                                    isActive ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-700'
                                  }`}
                                >
                                  {badge}
                                </span>
                              )}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Drawer Sign Out Footer */}
              <div className="p-3 border-t border-slate-200 bg-slate-50 pb-safe">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs transition app-tap"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out of ERP</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MAIN ADMIN WORKSPACE — Strict Route-Level Permission Guard & Bottom Nav Clearance */}
        <main className={`flex-1 min-w-0 bg-[#F4F6F8] ${isPosPage ? 'overflow-y-auto lg:overflow-hidden pb-4 lg:pb-0' : 'overflow-y-auto pb-20 lg:pb-0'}`}>
          {(() => {
            const matchedRoute = SIDEBAR_ITEMS.find(
              (item) => pathname === item.href || pathname?.startsWith(item.href + '/')
            );
            if (matchedRoute?.permission && !hasPermission(user, matchedRoute.permission)) {
              return (
                <div className="min-h-[60vh] flex items-center justify-center p-4">
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-md w-full text-center space-y-3 shadow-sm">
                    <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
                      <ShieldAlert className="w-6 h-6" />
                    </div>
                    <h2 className="text-base font-black text-slate-900">Access Denied</h2>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Your account does not have permission to access this module. Contact your administrator if you require access.
                    </p>
                    <Link
                      href="/admin/dashboard"
                      className="btn-primary text-xs py-2 px-4 inline-flex"
                    >
                      Return to Authorized Dashboard
                    </Link>
                  </div>
                </div>
              );
            }
            return children;
          })()}
        </main>
      </div>

      {/* 3. FIXED MOBILE ERP BOTTOM NAVIGATION BAR (<1024px) */}
      <nav
        aria-label="Mobile ERP Bottom Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-lg border-t border-slate-200/90 shadow-[0_-3px_16px_rgba(15,23,42,0.06)] px-1 pt-1"
        style={{ paddingBottom: 'calc(0.35rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="flex items-center justify-around max-w-xl mx-auto">
          {mobileBottomTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = pathname === tab.href || pathname?.startsWith(tab.href + '/');
            return (
              <Link
                key={tab.href}
                href={tab.href}
                prefetch={false}
                className={`flex-1 flex flex-col items-center justify-center py-1 px-1 rounded-xl min-h-[46px] transition-colors app-tap ${
                  isActive
                    ? 'text-brand-600 font-bold'
                    : tab.highlight
                    ? 'text-emerald-700 font-semibold'
                    : 'text-slate-500 hover:text-slate-900 font-medium'
                }`}
              >
                <div
                  className={`relative flex items-center justify-center w-8 h-6 rounded-lg transition-colors ${
                    isActive
                      ? 'bg-brand-50 text-brand-600'
                      : tab.highlight
                      ? 'bg-emerald-50 text-emerald-600'
                      : ''
                  }`}
                >
                  <Icon className={`w-[18px] h-[18px] ${isActive ? 'stroke-[2.4px]' : 'stroke-[1.9px]'}`} />
                </div>
                <span className="text-[10px] leading-tight mt-0.5 tracking-tight truncate max-w-[64px]">
                  {tab.label}
                </span>
              </Link>
            );
          })}

          {/* 5th Tab: More (opens Mobile ERP Side Drawer with all authorized modules) */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`flex-1 flex flex-col items-center justify-center py-1 px-1 rounded-xl min-h-[46px] transition-colors app-tap ${
              mobileMenuOpen ? 'text-brand-600 font-bold' : 'text-slate-500 hover:text-slate-900 font-medium'
            }`}
            aria-label="More ERP Modules"
          >
            <div className={`flex items-center justify-center w-8 h-6 rounded-lg ${mobileMenuOpen ? 'bg-brand-50 text-brand-600' : ''}`}>
              <LayoutGrid className="w-[18px] h-[18px] stroke-[1.9px]" />
            </div>
            <span className="text-[10px] leading-tight mt-0.5 tracking-tight">More</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
