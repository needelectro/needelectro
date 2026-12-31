'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/context/AuthContext';
import { useBranch } from '@/lib/context/BranchContext';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  Wrench,
  Package,
  ShoppingBag,
  LifeBuoy,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Clock,
  DollarSign,
  RefreshCw,
  Building2,
  MessageSquare,
  Send,
  X,
  Lock,
  ScanBarcode,
  Plus,
  Boxes,
  CreditCard,
  BarChart3,
  ChevronRight,
  PackagePlus,
  CalendarCheck,
  ShieldCheck,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Wallet,
  Receipt,
  Activity,
  Eye,
  EyeOff,
} from 'lucide-react';
import { fastFetch, invalidateFastCache } from '@/lib/fastFetch';
import { isStaffOrAdmin, hasPermission, AdminPermission } from '@/lib/permissions';
import {
  SalesPurchaseTrendChart,
  InventoryDistributionChart,
  ReceivablesPayablesPanel,
  BranchOverviewList,
  formatCompactBDT,
} from '@/components/admin/dashboard/DashboardCharts';

type AdminTab = 'overview' | 'bookings' | 'orders' | 'technicians' | 'customers' | 'support';
type OverviewChartTab = 'sales' | 'inventory' | 'finance' | 'branches';
type ActivityFilter = 'ALL' | 'SALE' | 'PURCHASE' | 'STOCK' | 'SERVICE' | 'CUSTOMER';
type WidgetId = 'quickActions' | 'businessOverview' | 'operationsSnapshot' | 'recentActivities';

interface DashboardLayoutPrefs {
  order: WidgetId[];
  hidden: WidgetId[];
}

const DEFAULT_WIDGET_ORDER: WidgetId[] = [
  'quickActions',
  'businessOverview',
  'operationsSnapshot',
  'recentActivities',
];

const WIDGET_LABELS: Record<WidgetId, string> = {
  quickActions: 'Quick Actions',
  businessOverview: 'Business Overview & Analytics',
  operationsSnapshot: 'Operational Command Center',
  recentActivities: 'Recent Activities Feed',
};

const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  PLACED: 'bg-blue-50 text-blue-700 border-blue-200',
  CONFIRMED: 'bg-[#EFF7FF] text-[#008CFF] border-blue-200',
  ACCEPTED: 'bg-blue-50 text-blue-700 border-blue-200',
  IN_PROGRESS: 'bg-purple-50 text-purple-700 border-purple-200',
  WORK_COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CLOSED: 'bg-slate-100 text-slate-600 border-slate-200',
  CANCELLED: 'bg-red-50 text-red-600 border-red-200',
  DELIVERED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PROCESSING: 'bg-[#EFF7FF] text-[#008CFF] border-blue-200',
  VERIFIED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  UNDER_REVIEW: 'bg-blue-50 text-blue-700 border-blue-200',
  OPEN: 'bg-amber-50 text-amber-700 border-amber-200',
  RESOLVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  NEW: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const ACTIVITY_BADGES: Record<string, { label: string; style: string }> = {
  SALE: { label: 'Sale', style: 'bg-[#EFF7FF] text-[#008CFF]' },
  PURCHASE: { label: 'Purchase', style: 'bg-teal-50 text-teal-700' },
  STOCK: { label: 'Stock', style: 'bg-amber-50 text-amber-700' },
  SERVICE: { label: 'Service', style: 'bg-purple-50 text-purple-700' },
  CUSTOMER: { label: 'Customer', style: 'bg-emerald-50 text-emerald-700' },
};

const DEFAULT_STATS = {
  totalCustomers: 0,
  totalTechnicians: 0,
  verifiedTechnicians: 0,
  activeTechnicians: 0,
  pendingTechnicians: 0,
  availableTechnicians: 0,
  activeJobs: 0,
  completedJobs: 0,
  requestedBookings: 0,
  totalBookings: 0,
  totalOrders: 0,
  todayOrders: 0,
  todaySales: 0,
  todaySalesDeltaPercent: null as number | null,
  pendingOrders: 0,
  unpaidOrdersCount: 0,
  deliveredOrders: 0,
  totalProducts: 0,
  availableStock: 0,
  lowStockProducts: 0,
  outOfStockProducts: 0,
  stockValuation: 0,
  stockRetailValuation: 0,
  pendingPurchases: 0,
  totalPurchasesAmount: 0,
  warrantyClaims: 0,
  disputes: 0,
  openTickets: 0,
  overdueEmiCount: 0,
  dueEmiCount: 0,
  emiOutstanding: 0,
  customerOutstanding: 0,
  supplierPayables: 0,
  cashPosition: 0,
  monthlyRevenue: 0,
  monthlyExpenses: 0,
  monthlyPurchaseCost: 0,
  monthlyNetProfit: 0,
  serviceRevenue: 0,
  productRevenue: 0,
  totalRevenue: 0,
  totalExpenses: 0,
  technicianCommissions: 0,
  platformCommissions: 0,
  pendingPayoutLiabilities: 0,
};

function formatRelativeTime(iso?: string): string {
  if (!iso) return 'Recent';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export default function AdminDashboard() {
  const { user, isLoading: authLoading } = useAuth();
  const { selectedBranchId, selectedBranchName } = useBranch();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [selectedRange, setSelectedRange] = useState<string>('all');
  const [overviewChartTab, setOverviewChartTab] = useState<OverviewChartTab>('sales');
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('ALL');

  // Warm-cache initialization for 0ms first paint
  const [stats, setStats] = useState<any>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = sessionStorage.getItem('_ne_fast_/api/v1/admin/stats?range=all');
        if (raw) return JSON.parse(raw).data?.stats || JSON.parse(raw).data || null;
      } catch {}
    }
    return null;
  });
  const [salesTrend, setSalesTrend] = useState<any[]>([]);
  const [categoryDistribution, setCategoryDistribution] = useState<any[]>([]);
  const [branchPerformance, setBranchPerformance] = useState<any[]>([]);
  const [recentActivities, setRecentActivities] = useState<any[]>([]);

  // Lazy-loaded tab collections (only fetched when user clicks that operational tab)
  const [bookings, setBookings] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [technicians, setTechnicians] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [loadedTabs, setLoadedTabs] = useState<Record<string, boolean>>({});
  const [tabLoading, setTabLoading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Dashboard Customization State (Phase 2H)
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [layoutPrefs, setLayoutPrefs] = useState<DashboardLayoutPrefs>({
    order: DEFAULT_WIDGET_ORDER,
    hidden: [],
  });

  // Support Ticket Response System State
  const [selectedTicket, setSelectedTicket] = useState<any | null>(null);
  const [replyMessage, setReplyMessage] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [replyStatus, setReplyStatus] = useState('IN_PROGRESS');
  const [replyPriority, setReplyPriority] = useState('NORMAL');
  const [sendingReply, setSendingReply] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Restore per-user dashboard layout preferences
  useEffect(() => {
    if (!user?.id || typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem(`ne_erp_dash_layout_${user.id}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed?.order)) {
          const validOrder = parsed.order.filter((id: string): id is WidgetId =>
            DEFAULT_WIDGET_ORDER.includes(id as WidgetId)
          );
          const missing = DEFAULT_WIDGET_ORDER.filter((id) => !validOrder.includes(id));
          setLayoutPrefs({
            order: [...validOrder, ...missing],
            hidden: Array.isArray(parsed.hidden) ? parsed.hidden : [],
          });
        }
      }
    } catch {}
  }, [user?.id]);

  const saveLayoutPrefs = useCallback(
    (next: DashboardLayoutPrefs) => {
      setLayoutPrefs(next);
      if (user?.id && typeof window !== 'undefined') {
        try {
          localStorage.setItem(`ne_erp_dash_layout_${user.id}`, JSON.stringify(next));
        } catch {}
      }
    },
    [user?.id]
  );

  const toggleWidgetVisibility = (id: WidgetId) => {
    const isHidden = layoutPrefs.hidden.includes(id);
    const nextHidden = isHidden
      ? layoutPrefs.hidden.filter((w) => w !== id)
      : [...layoutPrefs.hidden, id];
    saveLayoutPrefs({ ...layoutPrefs, hidden: nextHidden });
  };

  const moveWidget = (id: WidgetId, direction: -1 | 1) => {
    const idx = layoutPrefs.order.indexOf(id);
    const nextIdx = idx + direction;
    if (idx < 0 || nextIdx < 0 || nextIdx >= layoutPrefs.order.length) return;
    const nextOrder = [...layoutPrefs.order];
    [nextOrder[idx], nextOrder[nextIdx]] = [nextOrder[nextIdx], nextOrder[idx]];
    saveLayoutPrefs({ ...layoutPrefs, order: nextOrder });
  };

  const restoreDefaultLayout = () => {
    saveLayoutPrefs({ order: DEFAULT_WIDGET_ORDER, hidden: [] });
  };

  const loadData = useCallback(
    async (forceRefresh = false, rangeOverride?: string, branchOverride?: string) => {
      setIsRefreshing(true);
      if (!stats) setLoading(true);

      const rangeToUse = rangeOverride ?? selectedRange;
      const branchToUse = branchOverride ?? selectedBranchId;
      const branchQuery = branchToUse && branchToUse !== 'all' ? `&branchId=${encodeURIComponent(branchToUse)}` : '';
      const url = `/api/v1/admin/stats?range=${rangeToUse}${branchQuery}`;

      try {
        const sData = await fastFetch(url, { forceRefresh, ttlMs: 15000, timeoutMs: 8000 });
        if (sData) {
          setStats(sData.stats || sData);
          setSalesTrend(Array.isArray(sData.salesTrend) ? sData.salesTrend : []);
          setCategoryDistribution(Array.isArray(sData.categoryDistribution) ? sData.categoryDistribution : []);
          setBranchPerformance(Array.isArray(sData.branchPerformance) ? sData.branchPerformance : []);
          setRecentActivities(Array.isArray(sData.recentActivities) ? sData.recentActivities : []);
          if (Array.isArray(sData.recentBookings)) setBookings((prev) => (prev.length > 6 ? prev : sData.recentBookings));
          if (Array.isArray(sData.recentOrders)) setOrders((prev) => (prev.length > 6 ? prev : sData.recentOrders));
        } else {
          setStats((prev: any) => prev || DEFAULT_STATS);
        }
      } catch (err) {
        console.error('Dashboard loadData error:', err);
        setStats((prev: any) => prev || DEFAULT_STATS);
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [selectedRange, selectedBranchId, stats]
  );

  // Lazy-load secondary operational tab data only when opened (Phase 9 performance)
  const loadTabCollection = useCallback(
    async (tab: AdminTab, force = false) => {
      if (tab === 'overview') return;
      if (!force && loadedTabs[tab]) return;
      setTabLoading(true);
      try {
        if (tab === 'bookings') {
          const res = await fastFetch('/api/v1/bookings?limit=25', { forceRefresh: force, ttlMs: 30000 });
          if (res?.bookings) setBookings(Array.isArray(res.bookings) ? res.bookings : []);
        } else if (tab === 'orders') {
          const res = await fastFetch('/api/v1/orders?limit=25', { forceRefresh: force, ttlMs: 30000 });
          if (res?.orders) setOrders(Array.isArray(res.orders) ? res.orders : []);
        } else if (tab === 'technicians') {
          const res = await fastFetch('/api/v1/admin/technicians?limit=25', { forceRefresh: force, ttlMs: 30000 });
          if (res?.technicians) setTechnicians(Array.isArray(res.technicians) ? res.technicians : []);
        } else if (tab === 'customers') {
          const res = await fastFetch('/api/v1/admin/customers?limit=25', { forceRefresh: force, ttlMs: 30000 });
          if (res?.customers) setCustomers(Array.isArray(res.customers) ? res.customers : []);
        } else if (tab === 'support') {
          const res = await fastFetch('/api/v1/admin/support?limit=25', { forceRefresh: force, ttlMs: 30000 });
          if (res?.tickets) setTickets(Array.isArray(res.tickets) ? res.tickets : []);
        }
        setLoadedTabs((prev) => ({ ...prev, [tab]: true }));
      } catch (err) {
        console.error(`Tab ${tab} load error:`, err);
      } finally {
        setTabLoading(false);
      }
    },
    [loadedTabs]
  );

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push('/admin/login');
      return;
    }
    if (!isStaffOrAdmin(user)) {
      router.push('/admin/login?error=unauthorized');
      return;
    }
    loadData(false, selectedRange, selectedBranchId);
  }, [user?.id, authLoading, selectedBranchId]);

  useEffect(() => {
    if (activeTab !== 'overview' && user) {
      loadTabCollection(activeTab);
    }
  }, [activeTab, user?.id, loadTabCollection]);

  // Ensure default chart tab is authorized for the current user
  const availableChartTabs = useMemo(() => {
    if (!user) return [];
    const tabs: Array<{ id: OverviewChartTab; label: string }> = [];
    if (hasPermission(user, 'orders:read') || hasPermission(user, 'finance:read') || hasPermission(user, 'purchases:read')) {
      tabs.push({ id: 'sales', label: 'Sales & Purchases' });
    }
    if (hasPermission(user, 'inventory:read') || hasPermission(user, 'products:read')) {
      tabs.push({ id: 'inventory', label: 'Inventory & Valuation' });
    }
    if (hasPermission(user, 'finance:read')) {
      tabs.push({ id: 'finance', label: 'Receivables & Payables' });
    }
    if (hasPermission(user, 'settings:write') || hasPermission(user, 'purchases:read') || hasPermission(user, 'jobs:read')) {
      tabs.push({ id: 'branches', label: 'Branches' });
    }
    return tabs;
  }, [user]);

  useEffect(() => {
    if (availableChartTabs.length > 0 && !availableChartTabs.some((t) => t.id === overviewChartTab)) {
      setOverviewChartTab(availableChartTabs[0].id);
    }
  }, [availableChartTabs, overviewChartTab]);

  // Support ticket handlers (preserved)
  const handleOpenTicketModal = async (t: any) => {
    setSelectedTicket(t);
    setReplyStatus(t.status === 'OPEN' ? 'IN_PROGRESS' : t.status || 'IN_PROGRESS');
    setReplyPriority(t.priority || 'NORMAL');
    setReplyMessage('');
    setIsInternalNote(false);
    setActionSuccess(null);

    if (t.status === 'OPEN') {
      try {
        await fetch('/api/v1/admin/support', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ticketId: t.id, markAsRead: true }),
        });
        setTickets((prev) => prev.map((item) => (item.id === t.id ? { ...item, status: 'IN_PROGRESS' } : item)));
      } catch {}
    }
  };

  const handleMarkAllTicketsRead = async () => {
    setActionLoading('all-tickets-read');
    try {
      const res = await fetch('/api/v1/admin/support', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAllAsRead: true }),
      });
      const data = await res.json();
      if (data.success) {
        setTickets((prev) => prev.map((t) => (t.status === 'OPEN' ? { ...t, status: 'IN_PROGRESS' } : t)));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleTicketRead = async (t: any) => {
    const isCurrentlyOpen = t.status === 'OPEN';
    setActionLoading(`toggle-${t.id}`);
    try {
      const res = await fetch('/api/v1/admin/support', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId: t.id,
          markAsRead: isCurrentlyOpen,
          markAsUnread: !isCurrentlyOpen,
        }),
      });
      const data = await res.json();
      if (data.success && data.ticket) {
        setTickets((prev) => prev.map((item) => (item.id === t.id ? data.ticket : item)));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleSendTicketReply = async () => {
    if (!selectedTicket || !replyMessage.trim()) return;
    setSendingReply(true);
    try {
      const res = await fetch('/api/v1/admin/support', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId: selectedTicket.id,
          adminReply: replyMessage.trim(),
          status: replyStatus,
          priority: replyPriority,
          isInternalNote,
          authorName: user?.name || 'NEED ELECTRO Support Team',
        }),
      });
      const data = await res.json();
      if (data.success && data.ticket) {
        setTickets((prev) => prev.map((t) => (t.id === data.ticket.id ? data.ticket : t)));
        setSelectedTicket(data.ticket);
        setReplyMessage('');
        setActionSuccess(isInternalNote ? 'Internal note added to ticket.' : 'Official reply dispatched to customer.');
        setTimeout(() => setActionSuccess(null), 3000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSendingReply(false);
    }
  };

  const handleUpdateTicketStatusQuick = async (ticketId: string, newStatus: string) => {
    setActionLoading(ticketId);
    try {
      const res = await fetch('/api/v1/admin/support', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId, status: newStatus }),
      });
      const data = await res.json();
      if (data.success && data.ticket) {
        setTickets((prev) => prev.map((t) => (t.id === data.ticket.id ? data.ticket : t)));
        if (selectedTicket?.id === ticketId) setSelectedTicket(data.ticket);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  const verifyTechnician = async (techId: string) => {
    setActionLoading(techId);
    try {
      const res = await fetch(`/api/v1/technicians/${techId}/verify`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'VERIFIED' }),
      });
      if (res.ok) {
        setTechnicians((prev) =>
          prev.map((t) => (t.id === techId ? { ...t, verificationStatus: 'VERIFIED', isVerified: true } : t))
        );
      }
    } catch {} finally {
      setActionLoading(null);
    }
  };

  const updateOrderStatus = async (orderId: string, status: string) => {
    setActionLoading(orderId);
    try {
      const res = await fetch(`/api/v1/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
      }
    } catch {} finally {
      setActionLoading(null);
    }
  };

  if (!user) return null;

  const s = stats || DEFAULT_STATS;
  const openTicketsCount = loadedTabs.support
    ? tickets.filter((t) => t.status === 'OPEN').length
    : s.openTickets || 0;

  // Navigation Tabs (compact workspace quick switcher)
  interface NavTabItem {
    key: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    permission?: AdminPermission;
  }

  const NAV: NavTabItem[] = (
    [
      { key: 'overview', label: 'Overview', icon: LayoutDashboard, permission: 'dashboard:view' },
      { key: 'orders', label: 'Orders', icon: ShoppingBag, badge: s.pendingOrders || 0, permission: 'orders:read' },
      { key: 'bookings', label: 'Service Jobs', icon: Wrench, badge: s.requestedBookings || 0, permission: 'jobs:read' },
      { key: 'technicians', label: 'Technicians', icon: Users, badge: s.pendingTechnicians || 0, permission: 'technicians:read' },
      { key: 'customers', label: 'Customers', icon: Users, permission: 'customers:read' },
      { key: 'support', label: 'Support', icon: LifeBuoy, badge: openTicketsCount, permission: 'support:read' },
    ] as NavTabItem[]
  ).filter((item) => !item.permission || hasPermission(user, item.permission));

  // Priority Business Summary KPI Cards (8 core business KPIs + role-tailored fallbacks, strictly RBAC-filtered)
  interface KpiCard {
    id: string;
    label: string;
    value: string | number;
    subtext?: string;
    delta?: number | null;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    permission?: AdminPermission;
    altPermission?: AdminPermission;
    alert?: boolean;
  }

  const candidateKpiCards: KpiCard[] = [
    {
      id: 'todaySales',
      label: "Today's Sales",
      value: `৳${Math.round(s.todaySales || 0).toLocaleString()}`,
      subtext: s.totalRevenue > 0 ? `Range Rev: ${formatCompactBDT(s.totalRevenue)}` : 'POS + Online + Services',
      delta: s.todaySalesDeltaPercent,
      href: '/admin/orders',
      icon: TrendingUp,
      permission: 'orders:read',
      altPermission: 'finance:read',
    },
    {
      id: 'todayOrders',
      label: "Today's Orders",
      value: s.todayOrders || 0,
      subtext: `Pending Orders: ${s.pendingOrders || 0}`,
      href: '/admin/orders',
      icon: ShoppingBag,
      permission: 'orders:read',
    },
    {
      id: 'totalProducts',
      label: 'Total Products',
      value: (s.totalProducts || 0).toLocaleString(),
      subtext: 'Active catalog SKUs',
      href: '/admin/products',
      icon: Package,
      permission: 'products:read',
    },
    {
      id: 'availableStock',
      label: 'Available Stock',
      value: (s.availableStock || 0).toLocaleString(),
      subtext: s.stockValuation > 0 ? `Value: ${formatCompactBDT(s.stockValuation)}` : 'Units ready to sell',
      href: '/admin/inventory',
      icon: Boxes,
      permission: 'inventory:read',
    },
    {
      id: 'lowStock',
      label: 'Low Stock',
      value: s.lowStockProducts || 0,
      subtext: (s.outOfStockProducts || 0) > 0 ? `${s.outOfStockProducts} out of stock` : 'Threshold ≤ 5 units',
      href: '/admin/inventory?filter=low',
      icon: AlertTriangle,
      permission: 'inventory:read',
      alert: (s.lowStockProducts || 0) > 0 || (s.outOfStockProducts || 0) > 0,
    },
    {
      id: 'customerOutstanding',
      label: 'Customer Outstanding',
      value: `৳${Math.round(s.customerOutstanding || 0).toLocaleString()}`,
      subtext: (s.emiOutstanding || 0) > 0 ? `EMI Due: ${formatCompactBDT(s.emiOutstanding)}` : 'Unpaid receivables',
      href: '/admin/payments',
      icon: Receipt,
      permission: 'finance:read',
    },
    {
      id: 'cashPosition',
      label: 'Cash Position',
      value: `৳${Math.round(s.cashPosition || 0).toLocaleString()}`,
      subtext: `Expenses: ${formatCompactBDT(s.totalExpenses || 0)}`,
      href: '/admin/payments',
      icon: Wallet,
      permission: 'finance:read',
    },
    {
      id: 'monthlyNetProfit',
      label: 'Monthly Net Profit',
      value: `৳${Math.round(s.monthlyNetProfit || 0).toLocaleString()}`,
      subtext: `Month Rev: ${formatCompactBDT(s.monthlyRevenue || 0)}`,
      href: '/admin/reports',
      icon: DollarSign,
      permission: 'finance:read',
    },
    // Role-specific fallback cards when a specialized staff member does not have full finance/inventory access
    {
      id: 'pendingOrdersCard',
      label: 'Pending Orders',
      value: s.pendingOrders || 0,
      subtext: 'Awaiting fulfillment',
      href: '/admin/orders?status=PLACED',
      icon: Clock,
      permission: 'orders:read',
    },
    {
      id: 'totalCustomersCard',
      label: 'Total Customers',
      value: (s.totalCustomers || 0).toLocaleString(),
      subtext: `${s.activeCustomers || 0} active accounts`,
      href: '/admin/customers',
      icon: Users,
      permission: 'customers:read',
    },
    {
      id: 'activeJobsCard',
      label: 'Active Service Jobs',
      value: s.activeJobs || 0,
      subtext: `${s.requestedBookings || 0} awaiting dispatch`,
      href: '/admin/jobs?status=IN_PROGRESS',
      icon: Wrench,
      permission: 'jobs:read',
    },
    {
      id: 'verifiedTechsCard',
      label: 'Verified Technicians',
      value: s.verifiedTechnicians || 0,
      subtext: `${s.availableTechnicians || 0} available now`,
      href: '/admin/technicians?status=VERIFIED',
      icon: ShieldCheck,
      permission: 'technicians:read',
    },
    {
      id: 'openTicketsCard',
      label: 'Open Support Tickets',
      value: openTicketsCount,
      subtext: 'Customer helpdesk queue',
      href: '/admin/support',
      icon: LifeBuoy,
      permission: 'support:read',
    },
  ];

  const kpiCards = candidateKpiCards
    .filter((c) => {
      if (!c.permission) return true;
      if (hasPermission(user, c.permission)) return true;
      if (c.altPermission && hasPermission(user, c.altPermission)) return true;
      return false;
    })
    .slice(0, 8);

  // Attention Required Alerts — ONLY real non-zero alerts, strictly RBAC-filtered
  const attentionAlerts: Array<{
    id: string;
    label: string;
    count: number;
    severity: 'high' | 'medium';
    href?: string;
    onClick?: () => void;
  }> = [];

  if (hasPermission(user, 'inventory:read') && (s.outOfStockProducts || 0) > 0) {
    attentionAlerts.push({
      id: 'out-of-stock',
      label: 'Out-of-Stock Products',
      count: s.outOfStockProducts,
      severity: 'high',
      href: '/admin/inventory?filter=out',
    });
  }
  if (hasPermission(user, 'inventory:read') && (s.lowStockProducts || 0) > 0) {
    attentionAlerts.push({
      id: 'low-stock',
      label: 'Low Stock Products',
      count: s.lowStockProducts,
      severity: 'medium',
      href: '/admin/inventory?filter=low',
    });
  }
  if (hasPermission(user, 'orders:read') && (s.pendingOrders || 0) > 0) {
    attentionAlerts.push({
      id: 'pending-orders',
      label: 'Pending Orders',
      count: s.pendingOrders,
      severity: 'medium',
      href: '/admin/orders?status=PLACED',
    });
  }
  if ((hasPermission(user, 'orders:read') || hasPermission(user, 'finance:read')) && (s.unpaidOrdersCount || 0) > 0) {
    attentionAlerts.push({
      id: 'unpaid-invoices',
      label: 'Customer Invoices Due',
      count: s.unpaidOrdersCount,
      severity: 'medium',
      href: '/admin/orders?status=PENDING',
    });
  }
  if (hasPermission(user, 'finance:emi') && (s.overdueEmiCount || 0) > 0) {
    attentionAlerts.push({
      id: 'overdue-emi',
      label: 'Overdue EMI Payments',
      count: s.overdueEmiCount,
      severity: 'high',
      href: '/admin/emi',
    });
  } else if (hasPermission(user, 'finance:emi') && (s.dueEmiCount || 0) > 0) {
    attentionAlerts.push({
      id: 'due-emi',
      label: 'EMI Collection Due (7d)',
      count: s.dueEmiCount,
      severity: 'medium',
      href: '/admin/emi',
    });
  }
  if (hasPermission(user, 'purchases:read') && (s.pendingPurchases || 0) > 0) {
    attentionAlerts.push({
      id: 'pending-purchases',
      label: 'Pending Purchase Inflow',
      count: s.pendingPurchases,
      severity: 'medium',
      href: '/admin/purchases?tab=history',
    });
  }
  if (hasPermission(user, 'jobs:read') && (s.requestedBookings || 0) > 0) {
    attentionAlerts.push({
      id: 'pending-services',
      label: 'Pending Service Requests',
      count: s.requestedBookings,
      severity: 'medium',
      href: '/admin/jobs?status=REQUESTED',
    });
  }
  if (hasPermission(user, 'orders:read') && (s.warrantyClaims || 0) > 0) {
    attentionAlerts.push({
      id: 'warranty-claims',
      label: 'Pending Warranty Claims',
      count: s.warrantyClaims,
      severity: 'medium',
      href: '/admin/warranties',
    });
  }
  if (hasPermission(user, 'technicians:read') && (s.pendingTechnicians || 0) > 0) {
    attentionAlerts.push({
      id: 'pending-techs',
      label: 'Technician Verification',
      count: s.pendingTechnicians,
      severity: 'medium',
      href: '/admin/technicians?status=PENDING',
    });
  }
  if (hasPermission(user, 'support:read') && openTicketsCount > 0) {
    attentionAlerts.push({
      id: 'open-tickets',
      label: 'Open Support Tickets',
      count: openTicketsCount,
      severity: 'high',
      onClick: () => setActiveTab('support'),
    });
  }

  // Quick Actions (Phase 2D — compact, corporate styling, strictly RBAC-filtered)
  const allQuickShortcuts: Array<{
    label: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    primary?: boolean;
    permission: AdminPermission;
  }> = [
    { label: 'Create Sale', href: '/admin/pos', icon: ScanBarcode, primary: true, permission: 'pos:access' },
    { label: 'Add Customer', href: '/admin/customers?action=new', icon: Users, permission: 'customers:write' },
    { label: 'Add Product', href: '/admin/products?action=new', icon: Plus, permission: 'products:write' },
    { label: 'Purchase Inflow', href: '/admin/purchases?tab=inflow', icon: PackagePlus, permission: 'purchases:create' },
    { label: 'Collect EMI', href: '/admin/emi', icon: CalendarCheck, permission: 'finance:emi' },
    { label: 'Add Expense', href: '/admin/payments?action=new', icon: CreditCard, permission: 'finance:read' },
    { label: 'Service Request', href: '/admin/jobs', icon: Wrench, permission: 'jobs:read' },
    { label: 'Stock Entry', href: '/admin/inventory?action=adjust', icon: Boxes, permission: 'inventory:adjust' },
  ];
  const quickShortcuts = allQuickShortcuts.filter((a) => hasPermission(user, a.permission));

  const filteredActivities =
    activityFilter === 'ALL'
      ? recentActivities
      : recentActivities.filter((a) => a.type === activityFilter);

  const visibleWidgets = layoutPrefs.order.filter((id) => !layoutPrefs.hidden.includes(id));

  const renderWidget = (widgetId: WidgetId) => {
    if (widgetId === 'quickActions') {
      if (quickShortcuts.length === 0) return null;
      return (
        <section
          key="quickActions"
          aria-label="Quick Actions"
          className="bg-white rounded-xl border border-slate-200/80 p-3 shadow-2xs"
        >
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Quick Actions
            </h2>
            <span className="text-[10px] font-semibold text-slate-400">
              Daily operations for your role
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
            {quickShortcuts.map(({ label, href, icon: Icon, primary }) => (
              <Link
                key={label}
                href={href}
                className={`flex items-center lg:flex-col lg:justify-center gap-2 lg:gap-1.5 px-2.5 py-2 rounded-lg border text-left lg:text-center transition active:scale-[0.98] app-tap ${
                  primary
                    ? 'bg-[#008CFF] hover:bg-[#0267C1] border-[#008CFF] text-white shadow-2xs'
                    : 'bg-[#F4F6F8]/70 hover:bg-[#EFF7FF] border-slate-200/80 hover:border-[#008CFF]/40 text-slate-800'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                    primary ? 'bg-white/20 text-white' : 'bg-white text-[#002B5B] border border-slate-200/80'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <span className="text-[11px] font-bold leading-tight truncate">{label}</span>
              </Link>
            ))}
          </div>
        </section>
      );
    }

    if (widgetId === 'businessOverview') {
      if (availableChartTabs.length === 0) return null;
      return (
        <section
          key="businessOverview"
          aria-label="Business Overview"
          className="bg-white rounded-xl border border-slate-200/80 p-3.5 sm:p-4 shadow-2xs space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2 border-b border-slate-100">
            <div>
              <h2 className="text-xs sm:text-sm font-black text-[#002B5B] flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-[#008CFF]" />
                Business Overview
              </h2>
              <p className="text-[11px] text-slate-500">
                Real-time trends, valuation, receivables &amp; branch activity
              </p>
            </div>
            <div className="flex items-center gap-1 bg-[#F4F6F8] p-0.5 rounded-lg overflow-x-auto no-scrollbar">
              {availableChartTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setOverviewChartTab(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition whitespace-nowrap app-tap ${
                    overviewChartTab === tab.id
                      ? 'bg-white text-[#002B5B] shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {overviewChartTab === 'sales' && (
            <SalesPurchaseTrendChart
              data={salesTrend}
              showPurchases={hasPermission(user, 'purchases:read') || hasPermission(user, 'finance:read')}
            />
          )}
          {overviewChartTab === 'inventory' && (
            <InventoryDistributionChart
              categories={categoryDistribution}
              stockValuation={s.stockValuation || 0}
              stockRetailValuation={s.stockRetailValuation || 0}
              availableStock={s.availableStock || 0}
              lowStock={s.lowStockProducts || 0}
              outOfStock={s.outOfStockProducts || 0}
            />
          )}
          {overviewChartTab === 'finance' && (
            <ReceivablesPayablesPanel
              customerOutstanding={s.customerOutstanding || 0}
              emiOutstanding={s.emiOutstanding || 0}
              supplierPayables={s.supplierPayables || 0}
              pendingPayoutLiabilities={s.pendingPayoutLiabilities || 0}
              technicianCommissions={s.technicianCommissions || 0}
              platformCommissions={s.platformCommissions || 0}
              monthlyRevenue={s.monthlyRevenue || 0}
              monthlyExpenses={s.monthlyExpenses || 0}
            />
          )}
          {overviewChartTab === 'branches' && <BranchOverviewList branches={branchPerformance} />}
        </section>
      );
    }

    if (widgetId === 'operationsSnapshot') {
      const canAny =
        hasPermission(user, 'jobs:read') ||
        hasPermission(user, 'technicians:read') ||
        hasPermission(user, 'orders:read') ||
        hasPermission(user, 'inventory:read') ||
        hasPermission(user, 'finance:read');
      if (!canAny) return null;

      return (
        <section
          key="operationsSnapshot"
          aria-label="Operational Command Center"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3"
        >
          {/* Orders & Inventory */}
          {(hasPermission(user, 'orders:read') || hasPermission(user, 'inventory:read')) && (
            <div className="bg-white rounded-xl p-3.5 border border-slate-200/80 shadow-2xs space-y-2">
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                <span className="text-xs font-black text-[#002B5B] flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-[#008CFF]" /> Orders &amp; Inventory
                </span>
                <Link href="/admin/orders" className="text-[11px] font-bold text-[#008CFF] hover:underline">
                  Orders &rarr;
                </Link>
              </div>
              <div className="space-y-1 text-xs">
                <Link
                  href="/admin/orders?status=PENDING"
                  className="flex items-center justify-between py-1 px-1.5 rounded-lg hover:bg-slate-50 transition"
                >
                  <span className="text-slate-600">Pending Fulfillment</span>
                  <span className="font-mono font-bold text-[#002B5B] bg-slate-100 px-2 py-0.5 rounded-md text-[11px]">
                    {s.pendingOrders ?? 0}
                  </span>
                </Link>
                <Link
                  href="/admin/inventory?filter=low"
                  className="flex items-center justify-between py-1 px-1.5 rounded-lg hover:bg-slate-50 transition"
                >
                  <span className="text-slate-600">Low Stock Alerts</span>
                  <span
                    className={`font-mono font-bold px-2 py-0.5 rounded-md text-[11px] ${
                      (s.lowStockProducts ?? 0) > 0
                        ? 'text-red-700 bg-red-50'
                        : 'text-slate-700 bg-slate-100'
                    }`}
                  >
                    {s.lowStockProducts ?? 0}
                  </span>
                </Link>
                <Link
                  href="/admin/orders?status=DELIVERED"
                  className="flex items-center justify-between py-1 px-1.5 rounded-lg hover:bg-slate-50 transition"
                >
                  <span className="text-slate-600">Delivered Orders</span>
                  <span className="font-mono font-bold text-emerald-700">{s.deliveredOrders ?? 0}</span>
                </Link>
              </div>
            </div>
          )}

          {/* Finance & Ledger */}
          {hasPermission(user, 'finance:read') && (
            <div className="bg-white rounded-xl p-3.5 border border-slate-200/80 shadow-2xs space-y-2">
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                <span className="text-xs font-black text-[#002B5B] flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-[#008CFF]" /> Finance &amp; Payables
                </span>
                <Link href="/admin/payments" className="text-[11px] font-bold text-[#008CFF] hover:underline">
                  Ledger &rarr;
                </Link>
              </div>
              <div className="space-y-1 text-xs">
                <Link
                  href="/admin/purchases?tab=suppliers"
                  className="flex items-center justify-between py-1 px-1.5 rounded-lg hover:bg-slate-50 transition"
                >
                  <span className="text-slate-600">Supplier Payables</span>
                  <span className="font-mono font-bold text-[#002B5B]">
                    ৳{Math.round(s.supplierPayables ?? 0).toLocaleString()}
                  </span>
                </Link>
                <div className="flex items-center justify-between py-1 px-1.5 rounded-lg">
                  <span className="text-slate-600">Service Split (85% / 15%)</span>
                  <span className="font-mono font-bold text-[#008CFF] text-[11px]">
                    {formatCompactBDT(s.technicianCommissions ?? 0)} / {formatCompactBDT(s.platformCommissions ?? 0)}
                  </span>
                </div>
                <Link
                  href="/admin/payments"
                  className="flex items-center justify-between py-1 px-1.5 rounded-lg hover:bg-slate-50 transition"
                >
                  <span className="text-slate-600">Pending Payouts</span>
                  <span className="font-mono font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md text-[11px]">
                    ৳{Math.round(s.pendingPayoutLiabilities ?? 0).toLocaleString()}
                  </span>
                </Link>
              </div>
            </div>
          )}

          {/* Service Dispatch */}
          {hasPermission(user, 'jobs:read') && (
            <div className="bg-white rounded-xl p-3.5 border border-slate-200/80 shadow-2xs space-y-2">
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                <span className="text-xs font-black text-[#002B5B] flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-[#008CFF]" /> Service Dispatch
                </span>
                <Link href="/admin/jobs" className="text-[11px] font-bold text-[#008CFF] hover:underline">
                  Inbox &rarr;
                </Link>
              </div>
              <div className="space-y-1 text-xs">
                <Link
                  href="/admin/jobs?status=REQUESTED"
                  className="flex items-center justify-between py-1 px-1.5 rounded-lg hover:bg-slate-50 transition"
                >
                  <span className="text-slate-600">Awaiting Assignment</span>
                  <span className="font-mono font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md text-[11px]">
                    {s.requestedBookings ?? 0}
                  </span>
                </Link>
                <Link
                  href="/admin/jobs?status=IN_PROGRESS"
                  className="flex items-center justify-between py-1 px-1.5 rounded-lg hover:bg-slate-50 transition"
                >
                  <span className="text-slate-600">Active in Field</span>
                  <span className="font-mono font-bold text-[#008CFF] bg-[#EFF7FF] px-2 py-0.5 rounded-md text-[11px]">
                    {s.activeJobs ?? 0}
                  </span>
                </Link>
                <Link
                  href="/admin/jobs?status=COMPLETED"
                  className="flex items-center justify-between py-1 px-1.5 rounded-lg hover:bg-slate-50 transition"
                >
                  <span className="text-slate-600">Completed Services</span>
                  <span className="font-mono font-bold text-emerald-700">{s.completedJobs ?? 0}</span>
                </Link>
              </div>
            </div>
          )}

          {/* Workforce Readiness */}
          {hasPermission(user, 'technicians:read') && (
            <div className="bg-white rounded-xl p-3.5 border border-slate-200/80 shadow-2xs space-y-2">
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                <span className="text-xs font-black text-[#002B5B] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#008CFF]" /> Technician Force
                </span>
                <Link href="/admin/technicians" className="text-[11px] font-bold text-[#008CFF] hover:underline">
                  Manage &rarr;
                </Link>
              </div>
              <div className="space-y-1 text-xs">
                <Link
                  href="/admin/technicians?status=VERIFIED"
                  className="flex items-center justify-between py-1 px-1.5 rounded-lg hover:bg-slate-50 transition"
                >
                  <span className="text-slate-600">Verified Electricians</span>
                  <span className="font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md text-[11px]">
                    {s.verifiedTechnicians ?? 0}
                  </span>
                </Link>
                <Link
                  href="/admin/technicians?status=PENDING"
                  className="flex items-center justify-between py-1 px-1.5 rounded-lg hover:bg-slate-50 transition"
                >
                  <span className="text-slate-600">Pending Review</span>
                  <span className="font-mono font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md text-[11px]">
                    {s.pendingTechnicians ?? 0}
                  </span>
                </Link>
                <div className="flex items-center justify-between py-1 px-1.5 rounded-lg">
                  <span className="text-slate-600">Available on Call</span>
                  <span className="font-mono font-bold text-slate-900">{s.availableTechnicians ?? 0}</span>
                </div>
              </div>
            </div>
          )}
        </section>
      );
    }

    if (widgetId === 'recentActivities') {
      return (
        <section
          key="recentActivities"
          aria-label="Recent Activities"
          className="bg-white rounded-xl border border-slate-200/80 shadow-2xs overflow-hidden"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-100">
            <div className="flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-[#008CFF]" />
              <h2 className="font-black text-[#002B5B] text-xs sm:text-sm">Recent Activities</h2>
            </div>
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  ...(hasPermission(user, 'orders:read') ? [{ id: 'SALE', label: 'Sales' }] : []),
                  ...(hasPermission(user, 'purchases:read') ? [{ id: 'PURCHASE', label: 'Purchases' }] : []),
                  ...(hasPermission(user, 'inventory:read') ? [{ id: 'STOCK', label: 'Stock' }] : []),
                  ...(hasPermission(user, 'jobs:read') ? [{ id: 'SERVICE', label: 'Services' }] : []),
                  ...(hasPermission(user, 'customers:read') ? [{ id: 'CUSTOMER', label: 'Customers' }] : []),
                ] as Array<{ id: ActivityFilter; label: string }>
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActivityFilter(f.id)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition whitespace-nowrap ${
                    activityFilter === f.id
                      ? 'bg-[#002B5B] text-white'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredActivities.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              No recent activities recorded for this filter.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredActivities.slice(0, 8).map((act: any) => {
                const badge = ACTIVITY_BADGES[act.type] || { label: act.type, style: 'bg-slate-100 text-slate-600' };
                return (
                  <Link
                    key={act.id}
                    href={act.href}
                    className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 hover:bg-slate-50/80 transition"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold uppercase shrink-0 ${badge.style}`}>
                          {badge.label}
                        </span>
                        <p className="text-xs font-bold text-slate-900 truncate">{act.title}</p>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{act.subtitle}</p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {act.amount != null && act.amount > 0 && (
                        <span className="text-xs font-mono font-extrabold text-[#002B5B]">
                          ৳{Math.round(act.amount).toLocaleString()}
                        </span>
                      )}
                      <span className="text-[10px] font-medium text-slate-400 w-12 text-right">
                        {formatRelativeTime(act.timestamp)}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      );
    }

    return null;
  };

  return (
    <div className="p-3 sm:p-4 lg:p-5 space-y-3.5 max-w-[1480px] mx-auto">
      {/* A. COMPACT WELCOME SECTION & CONTROLS */}
      <section className="bg-white rounded-xl border border-slate-200/80 px-3.5 py-3 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base sm:text-lg font-black text-[#002B5B] tracking-tight leading-tight">
              Welcome to NEED ELECTRO ERP
            </h1>
            <span className="px-2 py-0.5 rounded-md bg-[#EFF7FF] text-[#008CFF] text-[10px] font-extrabold uppercase tracking-wider">
              {user.role.replace(/_/g, ' ')}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>Executive Operations Dashboard</span>
            <span className="text-slate-300">•</span>
            <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
              <Building2 className="w-3 h-3 text-[#008CFF]" />
              {selectedBranchName}
            </span>
          </p>
        </div>

        {/* Date Filter, Refresh & Customize */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <div className="flex items-center bg-[#F4F6F8] p-0.5 rounded-lg text-[11px] font-semibold border border-slate-200/70">
            {[
              { id: 'today', label: 'Today' },
              { id: '7d', label: '7D' },
              { id: 'this_month', label: 'Month' },
              { id: 'all', label: 'All' },
            ].map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setSelectedRange(r.id);
                  invalidateFastCache('/api/v1/admin/stats');
                  loadData(true, r.id, selectedBranchId);
                }}
                className={`px-2.5 py-1 rounded-md transition app-tap ${
                  selectedRange === r.id
                    ? 'bg-white text-[#002B5B] shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              invalidateFastCache('/api/v1/admin/stats');
              loadData(true, selectedRange, selectedBranchId);
            }}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-50 shadow-2xs app-tap"
            title="Refresh Dashboard Metrics"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#008CFF]' : ''}`} />
            <span className="hidden sm:inline">{isRefreshing ? 'Syncing' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={() => setCustomizeOpen(!customizeOpen)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold shadow-2xs transition app-tap ${
              customizeOpen
                ? 'bg-[#002B5B] text-white border-[#002B5B]'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
            title="Customize Dashboard Widgets"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Customize</span>
          </button>
        </div>
      </section>

      {/* DASHBOARD CUSTOMIZATION DRAWER (Phase 2H) */}
      {customizeOpen && (
        <section
          aria-label="Customize Dashboard"
          className="bg-white rounded-xl border border-[#008CFF]/30 p-3.5 shadow-sm space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-black text-[#002B5B]">Customize Dashboard Layout</h2>
              <p className="text-[11px] text-slate-500">
                Show, hide, or reorder optional sections. Operational alerts always stay visible.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={restoreDefaultLayout}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700 transition"
              >
                <RotateCcw className="w-3 h-3" />
                Restore Default
              </button>
              <button
                type="button"
                onClick={() => setCustomizeOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close Customization"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {layoutPrefs.order.map((widgetId, idx) => {
              const isHidden = layoutPrefs.hidden.includes(widgetId);
              return (
                <div
                  key={widgetId}
                  className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-xs ${
                    isHidden ? 'bg-slate-50 border-slate-200 opacity-65' : 'bg-[#EFF7FF]/40 border-[#008CFF]/25'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleWidgetVisibility(widgetId)}
                    className="flex items-center gap-1.5 min-w-0 text-left font-bold text-slate-800"
                  >
                    {isHidden ? (
                      <EyeOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    ) : (
                      <Eye className="w-3.5 h-3.5 text-[#008CFF] shrink-0" />
                    )}
                    <span className="truncate">{WIDGET_LABELS[widgetId]}</span>
                  </button>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => moveWidget(widgetId, -1)}
                      disabled={idx === 0}
                      className="p-1 rounded hover:bg-white disabled:opacity-30 text-slate-600"
                      title="Move Up"
                      aria-label={`Move ${WIDGET_LABELS[widgetId]} up`}
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveWidget(widgetId, 1)}
                      disabled={idx === layoutPrefs.order.length - 1}
                      className="p-1 rounded hover:bg-white disabled:opacity-30 text-slate-600"
                      title="Move Down"
                      aria-label={`Move ${WIDGET_LABELS[widgetId]} down`}
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* WORKSPACE VIEW SWITCHER (Overview + Quick Operational Desks) */}
      {NAV.length > 1 && (
        <div className="flex border border-slate-200/80 bg-white rounded-xl p-1 shadow-2xs overflow-x-auto no-scrollbar gap-1">
          {NAV.map(({ key, label, icon: Icon, badge }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap app-tap ${
                activeTab === key
                  ? 'bg-[#008CFF] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-[#002B5B] hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
              {badge != null && badge > 0 && (
                <span
                  className={`text-[10px] font-black rounded-full px-1.5 py-0.2 ${
                    activeTab === key ? 'bg-white text-[#008CFF]' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* MAIN CONTENT */}
      <div className="space-y-3.5 min-w-0">
        {activeTab === 'overview' && (
          <div className="space-y-3.5">
            {/* B. PRIORITY BUSINESS SUMMARY (8 Clickable KPI Cards) */}
            {loading && !stats ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 animate-pulse">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                  <div
                    key={i}
                    className="bg-white rounded-xl p-3.5 border border-slate-200/80 h-[88px] flex flex-col justify-between"
                  >
                    <div className="h-3 w-20 bg-slate-100 rounded" />
                    <div className="h-5 w-24 bg-slate-100 rounded" />
                  </div>
                ))}
              </div>
            ) : (
              <section aria-label="Priority Business Summary" className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                {kpiCards.map(({ id, label, value, subtext, delta, href, icon: Icon, alert }) => (
                  <Link
                    key={id}
                    href={href}
                    className={`group bg-white rounded-xl p-3 sm:p-3.5 border transition hover:border-[#008CFF]/60 active:scale-[0.99] shadow-2xs flex flex-col justify-between gap-1.5 app-tap ${
                      alert ? 'border-red-200 bg-red-50/15' : 'border-slate-200/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-500 truncate">{label}</span>
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          alert
                            ? 'bg-red-50 text-red-600'
                            : 'bg-[#EFF7FF] text-[#008CFF]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between gap-1.5">
                      <p className="text-base sm:text-lg font-black text-[#002B5B] leading-tight truncate">
                        {value}
                      </p>
                      {delta != null && (
                        <span
                          className={`inline-flex items-center gap-0.5 text-[10px] font-extrabold px-1.5 py-0.2 rounded shrink-0 ${
                            delta >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'
                          }`}
                        >
                          {delta >= 0 ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                          {delta >= 0 ? `+${delta}%` : `${delta}%`}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-1 pt-0.5">
                      <span className="text-[10px] font-medium text-slate-400 truncate">
                        {subtext || 'View module'}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#008CFF] shrink-0 transition-colors" />
                    </div>
                  </Link>
                ))}
              </section>
            )}

            {/* C. ATTENTION REQUIRED (Always visible when real alerts exist) */}
            {attentionAlerts.length > 0 && (
              <section
                aria-label="Attention Required"
                className="bg-white rounded-xl border border-amber-200/90 px-3.5 py-2.5 shadow-2xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5 shrink-0">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <span className="text-xs font-black text-[#002B5B]">Attention Required</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {attentionAlerts.map((alert) => {
                      const pillClass =
                        alert.severity === 'high'
                          ? 'bg-red-50 hover:bg-red-100 text-red-700 border border-red-200'
                          : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200';

                      if (alert.onClick) {
                        return (
                          <button
                            key={alert.id}
                            type="button"
                            onClick={alert.onClick}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition app-tap ${pillClass}`}
                          >
                            <span>{alert.label}</span>
                            <span className="font-mono font-black px-1.5 py-0.2 rounded bg-white/80 text-[10px]">
                              {alert.count}
                            </span>
                          </button>
                        );
                      }

                      return (
                        <Link
                          key={alert.id}
                          href={alert.href || '/admin/dashboard'}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition app-tap ${pillClass}`}
                        >
                          <span>{alert.label}</span>
                          <span className="font-mono font-black px-1.5 py-0.2 rounded bg-white/80 text-[10px]">
                            {alert.count}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* D. CUSTOMIZABLE DASHBOARD WIDGETS */}
            {visibleWidgets.map((widgetId) => renderWidget(widgetId))}
          </div>
        )}

        {/* BOOKINGS TAB */}
        {activeTab === 'bookings' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black text-[#002B5B]">Recent Service Bookings</h2>
              <Link href="/admin/jobs" className="text-xs font-bold text-[#008CFF] hover:underline">
                Open Service Dispatch &rarr;
              </Link>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-2xs overflow-hidden">
              {tabLoading && bookings.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">Loading service bookings...</div>
              ) : bookings.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">No service bookings found.</div>
              ) : (
                bookings.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center gap-3 px-4 py-3 border-b border-slate-100 last:border-0 hover:bg-slate-50/60"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-slate-900 line-clamp-1">
                        {b.service?.name || 'Service Booking'}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {b.customer?.user?.name || b.customer?.name || 'Customer'} ·{' '}
                        {b.address?.area || b.location?.area || 'Moulvibazar'} · {b.preferredDate}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full border shrink-0 ${
                        STATUS_COLORS[b.status] || 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {b.status?.replace(/_/g, ' ')}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ORDERS TAB */}
        {activeTab === 'orders' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black text-[#002B5B]">Recent Sales &amp; Orders</h2>
              <Link href="/admin/orders" className="text-xs font-bold text-[#008CFF] hover:underline">
                Open Sales &amp; Invoices &rarr;
              </Link>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-2xs overflow-hidden">
              {tabLoading && orders.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">Loading orders...</div>
              ) : orders.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">No orders yet.</div>
              ) : (
                orders.map((o) => (
                  <div
                    key={o.id}
                    className="flex items-center gap-3 px-4 py-3 border-b border-slate-100 last:border-0 hover:bg-slate-50/60"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-mono font-black text-[#008CFF]">{o.orderNumber}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {o.customer?.user?.name || o.customer?.name || 'Customer'} · ৳
                        {(o.totalAmount || 0).toLocaleString()} ·{' '}
                        {new Date(o.createdAt).toLocaleDateString('en-BD')}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full border shrink-0 ${
                        STATUS_COLORS[o.status] || 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {o.status?.replace(/_/g, ' ')}
                    </span>
                    {['PLACED', 'PAYMENT_CONFIRMED'].includes(o.status) && hasPermission(user, 'orders:write') && (
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(o.id, 'PROCESSING')}
                        disabled={actionLoading === o.id}
                        className="text-[10px] font-black text-[#008CFF] border border-[#008CFF]/40 rounded-lg px-2 py-1 hover:bg-[#EFF7FF] transition shrink-0"
                      >
                        {actionLoading === o.id ? '...' : 'Process'}
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TECHNICIANS TAB */}
        {activeTab === 'technicians' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black text-[#002B5B]">Technician Force</h2>
              <Link href="/admin/technicians" className="text-xs font-bold text-[#008CFF] hover:underline">
                Open Technician Directory &rarr;
              </Link>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-2xs overflow-hidden">
              {tabLoading && technicians.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">Loading technicians...</div>
              ) : technicians.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">No technicians registered.</div>
              ) : (
                technicians.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center gap-3 px-4 py-3 border-b border-slate-100 last:border-0 hover:bg-slate-50/60"
                  >
                    <div className="w-8 h-8 rounded-lg bg-[#EFF7FF] text-[#002B5B] flex items-center justify-center text-xs font-black shrink-0">
                      {(t.name || t.user?.name)?.[0] || 'T'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-black text-slate-900 truncate">{t.name || t.user?.name}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        ★ {(t.ratingOverall ?? t.rating ?? 5.0).toFixed(1)} ·{' '}
                        {t.totalCompletedJobs ?? t.totalJobsCompleted ?? 0} jobs
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full border shrink-0 ${
                        STATUS_COLORS[t.verificationStatus] || 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {t.verificationStatus?.replace(/_/g, ' ')}
                    </span>
                    {(t.verificationStatus === 'UNDER_REVIEW' || t.verificationStatus === 'PENDING') &&
                      hasPermission(user, 'technicians:verify') && (
                        <button
                          type="button"
                          onClick={() => verifyTechnician(t.id)}
                          disabled={actionLoading === t.id}
                          className="shrink-0 text-[10px] font-black text-emerald-700 border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 rounded-lg px-2.5 py-1 transition"
                        >
                          {actionLoading === t.id ? '...' : 'Verify'}
                        </button>
                      )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* CUSTOMERS TAB */}
        {activeTab === 'customers' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black text-[#002B5B]">Customer Directory</h2>
              <Link href="/admin/customers" className="text-xs font-bold text-[#008CFF] hover:underline">
                Open Customer CRM &rarr;
              </Link>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-2xs overflow-hidden">
              {tabLoading && customers.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">Loading customers...</div>
              ) : customers.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">No customers yet.</div>
              ) : (
                customers
                  .filter((c) => c.role === 'CUSTOMER' || !c.role)
                  .map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center gap-3 px-4 py-3 border-b border-slate-100 last:border-0 hover:bg-slate-50/60"
                    >
                      <div className="w-8 h-8 rounded-lg bg-[#EFF7FF] text-[#002B5B] flex items-center justify-center text-xs font-black shrink-0">
                        {c.name?.[0] || 'C'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{c.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {c.email} · {c.phone}
                        </p>
                      </div>
                      <p className="text-[10px] text-slate-400 shrink-0">
                        {c.createdAt ? new Date(c.createdAt).toLocaleDateString('en-BD') : 'Recent'}
                      </p>
                    </div>
                  ))
              )}
            </div>
          </div>
        )}

        {/* SUPPORT TAB */}
        {activeTab === 'support' && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <h2 className="text-base font-black text-[#002B5B] flex items-center gap-2">
                  <LifeBuoy className="w-4 h-4 text-[#008CFF]" />
                  Support Tickets &amp; Incident Desk
                </h2>
                <p className="text-xs text-slate-500">
                  Real-time inquiries, warranty claims, service complaints, and disputes.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                  {openTicketsCount} Open
                </span>
                {openTicketsCount > 0 && hasPermission(user, 'support:reply') && (
                  <button
                    type="button"
                    onClick={handleMarkAllTicketsRead}
                    disabled={actionLoading === 'all-tickets-read'}
                    className="text-xs font-bold px-3 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Mark All Read
                  </button>
                )}
                <Link href="/admin/support" className="text-xs font-bold text-[#008CFF] hover:underline">
                  Open Support Portal &rarr;
                </Link>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 shadow-2xs overflow-hidden">
              {tabLoading && tickets.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-400">Loading support tickets...</div>
              ) : tickets.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">
                  <CheckCircle2 className="w-7 h-7 mx-auto text-emerald-500 mb-2" />
                  No support tickets pending.
                </div>
              ) : (
                tickets.map((t) => {
                  const submitterName = t.user?.name || t.submitter?.name || 'Customer';
                  const submitterContact = t.user?.email || t.user?.phone || 'Account User';
                  const conversationCount = t.conversation?.length || (t.adminReply ? 1 : 0);

                  return (
                    <div
                      key={t.id}
                      className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-4 py-3.5 border-b border-slate-100 last:border-0 hover:bg-slate-50/60 transition"
                    >
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[11px] font-bold text-slate-400">#{t.ticketNumber}</span>
                          <span className="text-xs font-black text-slate-900">{t.subject}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#EFF7FF] text-[#008CFF]">
                            {t.category || 'GENERAL'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 line-clamp-2">{t.message}</p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                          <span className="font-semibold text-slate-700">{submitterName}</span>
                          <span>•</span>
                          <span>{submitterContact}</span>
                          <span>•</span>
                          <span>
                            {new Date(t.createdAt).toLocaleDateString('en-GB', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                          {conversationCount > 0 && (
                            <>
                              <span>•</span>
                              <span className="text-[#008CFF] font-semibold flex items-center gap-1">
                                <MessageSquare className="w-3 h-3" />
                                {conversationCount} {conversationCount === 1 ? 'Response' : 'Responses'}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                            t.status === 'RESOLVED'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : t.status === 'OPEN'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {t.status?.replace(/_/g, ' ')}
                        </span>

                        {hasPermission(user, 'support:reply') && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleToggleTicketRead(t)}
                              disabled={actionLoading === `toggle-${t.id}`}
                              className={`px-2 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 border ${
                                t.status === 'OPEN'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                  : 'border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">{t.status === 'OPEN' ? 'Read' : 'Unread'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenTicketModal(t)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#008CFF] hover:bg-[#0267C1] text-white rounded-lg text-xs font-bold transition shadow-2xs"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              Respond
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* SUPPORT TICKET RESPONSE MODAL */}
        {selectedTicket && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-slate-50/70">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-700">
                      #{selectedTicket.ticketNumber}
                    </span>
                    <h3 className="text-sm sm:text-base font-bold text-[#002B5B] truncate">
                      {selectedTicket.subject}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    Submitted by{' '}
                    <strong>{selectedTicket.user?.name || selectedTicket.submitter?.name || 'Customer'}</strong>
                    {selectedTicket.user?.phone ? ` • ${selectedTicket.user.phone}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-4 overflow-y-auto flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 font-medium">Priority:</span>
                    <select
                      value={replyPriority}
                      onChange={(e) => setReplyPriority(e.target.value)}
                      className="font-bold text-slate-800 bg-white border border-slate-200 rounded px-2 py-0.5"
                    >
                      <option value="NORMAL">Normal</option>
                      <option value="HIGH">High</option>
                      <option value="URGENT">Urgent</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 font-medium">Status:</span>
                    <select
                      value={replyStatus}
                      onChange={(e) => setReplyStatus(e.target.value)}
                      className="font-bold text-[#002B5B] bg-white border border-slate-200 rounded px-2 py-0.5"
                    >
                      <option value="OPEN">Open</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="WAITING_CUSTOMER">Waiting Customer</option>
                      <option value="RESOLVED">Resolved</option>
                      <option value="CLOSED">Closed</option>
                    </select>
                  </div>
                </div>

                <div className="p-3.5 bg-slate-100 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-800 whitespace-pre-wrap">
                  {selectedTicket.message}
                </div>

                {selectedTicket.conversation && selectedTicket.conversation.length > 0 && (
                  <div className="space-y-2.5">
                    {selectedTicket.conversation.map((msg: any, idx: number) => {
                      const isNote = msg.sender === 'INTERNAL_NOTE';
                      return (
                        <div
                          key={msg.id || idx}
                          className={`p-3.5 rounded-xl border space-y-1 ${
                            isNote
                              ? 'bg-amber-50/80 border-amber-200 text-amber-950'
                              : 'bg-[#EFF7FF]/70 border-blue-200 text-slate-900'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold flex items-center gap-1.5">
                              {isNote && <Lock className="w-3 h-3 text-amber-700" />}
                              {msg.senderName || 'Staff Member'}
                            </span>
                            <span className="text-[11px] opacity-70">
                              {new Date(msg.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                                day: 'numeric',
                                month: 'short',
                              })}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm whitespace-pre-wrap">{msg.message}</p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {actionSuccess && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    {actionSuccess}
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 uppercase">Compose Response</span>
                    <div className="flex items-center bg-slate-100 p-0.5 rounded-lg text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => setIsInternalNote(false)}
                        className={`px-2.5 py-1 rounded-md transition ${
                          !isInternalNote ? 'bg-[#008CFF] text-white' : 'text-slate-600'
                        }`}
                      >
                        Customer Reply
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsInternalNote(true)}
                        className={`px-2.5 py-1 rounded-md transition flex items-center gap-1 ${
                          isInternalNote ? 'bg-amber-600 text-white' : 'text-slate-600'
                        }`}
                      >
                        <Lock className="w-3 h-3" />
                        Internal Note
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                    placeholder={
                      isInternalNote ? 'Private staff note...' : 'Official customer response...'
                    }
                    className="w-full p-3 border border-slate-300 rounded-xl text-sm focus:outline-hidden focus:ring-2 focus:ring-[#008CFF]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleUpdateTicketStatusQuick(selectedTicket.id, 'RESOLVED')}
                      disabled={actionLoading === selectedTicket.id}
                      className="px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                    >
                      Quick Resolve
                    </button>
                    <button
                      type="button"
                      onClick={handleSendTicketReply}
                      disabled={sendingReply || !replyMessage.trim()}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white transition disabled:opacity-50 ${
                        isInternalNote ? 'bg-amber-600 hover:bg-amber-700' : 'bg-[#008CFF] hover:bg-[#0267C1]'
                      }`}
                    >
                      <Send className="w-3.5 h-3.5" />
                      {sendingReply ? 'Sending...' : isInternalNote ? 'Save Note' : 'Send Response'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
