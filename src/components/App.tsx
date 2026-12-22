import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  Boxes,
  CalendarDays,
  Car,
  ChevronDown,
  ChevronRight,
  CircleDollarSign,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  FileChartColumn,
  FileText,
  Gauge,
  LayoutDashboard,
  LogOut,
  Menu,
  MoreHorizontal,
  PackagePlus,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShoppingCart,
  Store,
  Sun,
  Moon,
  Truck,
  User,
  UserCircle,
  UserPlus,
  Users,
  WalletCards,
  Wrench,
  X,
  Clock3,
} from "lucide-react";
const RepairJobs = lazy(() => import("./RepairJobs"));
const Inventory = lazy(() => import("./Inventory"));
const SalesInvoices = lazy(() => import("./SalesInvoices"));
const Customers = lazy(() => import("./Customers"));
const Vehicles = lazy(() => import("./Vehicles"));
const Suppliers = lazy(() => import("./Suppliers"));
const Purchases = lazy(() => import("./Purchases"));
const Payments = lazy(() => import("./Payments"));
const Expenses = lazy(() => import("./Expenses"));
const Reports = lazy(() => import("./Reports"));
const UserManagement = lazy(() => import("./UserManagement"));
const EmployeeManagement = lazy(() => import("./EmployeeManagement"));
const EmployeeAttendance = lazy(() => import("./EmployeeAttendance"));
const SettingsPage = lazy(() => import("./SettingsPage"));

import { NAV_PERMISSIONS, hasPermission } from "../lib/permissions";
import { API_URL } from "../lib/api";

type Icon = typeof LayoutDashboard;

const navItems: { label: string; icon: Icon; permission: string }[] = [
  { label: "Dashboard", icon: LayoutDashboard, permission: NAV_PERMISSIONS.Dashboard },
  { label: "Customers", icon: Users, permission: NAV_PERMISSIONS.Customers },
  { label: "Vehicles", icon: Car, permission: NAV_PERMISSIONS.Vehicles },
  { label: "Repair Jobs", icon: Wrench, permission: NAV_PERMISSIONS["Repair Jobs"] },
  { label: "Inventory", icon: Boxes, permission: NAV_PERMISSIONS.Inventory },
  { label: "Suppliers", icon: Truck, permission: NAV_PERMISSIONS.Suppliers },
  { label: "Purchases", icon: ShoppingCart, permission: NAV_PERMISSIONS.Purchases },
  {
    label: "Sales & Invoices",
    icon: ReceiptText,
    permission: NAV_PERMISSIONS["Sales & Invoices"],
  },
  { label: "Payments", icon: CreditCard, permission: NAV_PERMISSIONS.Payments },
  { label: "Expenses", icon: WalletCards, permission: NAV_PERMISSIONS.Expenses },
  { label: "Reports", icon: FileChartColumn, permission: NAV_PERMISSIONS.Reports },
  { label: "Users", icon: User, permission: NAV_PERMISSIONS.Users },
  {
    label: "Employee Management",
    icon: UserCircle,
    permission: NAV_PERMISSIONS["Employee Management"],
  },
  {
    label: "Employee Attendance",
    icon: Clock3,
    permission: NAV_PERMISSIONS["Employee Attendance"],
  },
  { label: "Settings", icon: Settings, permission: NAV_PERMISSIONS.Settings },
];

/* ----------------------------- dashboard types ---------------------------- */

type DashboardPeriod = "Daily" | "Weekly" | "Monthly";

type DashboardChart = { labels: string[]; values: number[]; total: number };

type DashboardSummary = {
  todayRevenue: number;
  yesterdayRevenue: number;
  revenueChangePct: number | null;
  pendingPayments: number;
  pendingInvoices: number;
  activeJobs: number;
  activeDueToday: number;
  completedJobs: number;
  completedAwaitingDelivery: number;
  vehiclesToday: number;
  vehiclesYesterday: number;
  lowStockItems: number;
  outOfStockItems: number;
  todayInvoices: number;
};

type DashboardStatusItem = { label: string; count: number; color: string };

type DashboardJob = {
  id: string;
  numericId: string;
  customer: string;
  phone: string;
  vehicle: string;
  type: string;
  mechanic: string;
  initials: string;
  status: string;
  statusCode: string;
  cost: number;
  createdAt: string;
};

type DashboardLowStockItem = {
  id: string;
  part: string;
  code: string;
  condition: string;
  quantity: number;
  minimum: number;
};

type DashboardTransaction = {
  id: string;
  numericId: string;
  invoice: string;
  customer: string;
  date: string;
  amount: number;
  paid: number;
  status: string;
};

type DashboardPayload = {
  generatedAt: string;
  summary: DashboardSummary;
  revenue: Record<DashboardPeriod, DashboardChart>;
  jobStatus: { total: number; active: number; items: DashboardStatusItem[] };
  recentJobs: DashboardJob[];
  lowStock: DashboardLowStockItem[];
  transactions: DashboardTransaction[];
};

type SummaryCard = {
  label: string;
  value: string;
  note: string;
  trend?: "up" | "down";
  icon: Icon;
  color: string;
};

const EMPTY_CHART: DashboardChart = { labels: [], values: [], total: 0 };

const EMPTY_DASHBOARD: DashboardPayload = {
  generatedAt: "",
  summary: {
    todayRevenue: 0,
    yesterdayRevenue: 0,
    revenueChangePct: null,
    pendingPayments: 0,
    pendingInvoices: 0,
    activeJobs: 0,
    activeDueToday: 0,
    completedJobs: 0,
    completedAwaitingDelivery: 0,
    vehiclesToday: 0,
    vehiclesYesterday: 0,
    lowStockItems: 0,
    outOfStockItems: 0,
    todayInvoices: 0,
  },
  revenue: { Daily: EMPTY_CHART, Weekly: EMPTY_CHART, Monthly: EMPTY_CHART },
  jobStatus: { total: 0, active: 0, items: [] },
  recentJobs: [],
  lowStock: [],
  transactions: [],
};

const lkr = (value: number) => `LKR ${Math.round(value).toLocaleString("en-LK")}`;
const count = (value: number) => Math.round(value).toLocaleString("en-LK");

const todayLabel = () =>
  new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });


const quickActions: { label: string; icon: Icon; primary?: boolean }[] = [
  { label: "New Repair Job", icon: Wrench, primary: true },
  { label: "Add Customer", icon: UserPlus },
  { label: "Add Vehicle", icon: Car },
  { label: "Create Estimate", icon: ClipboardList },
  { label: "Create Invoice", icon: ReceiptText },
  { label: "Record Payment", icon: CircleDollarSign },
  { label: "Add Part", icon: PackagePlus },
];

function StatusBadge({ status }: { status: string }) {
  const tone =
    status === "Completed" || status === "Paid"
      ? "success"
      : status === "In Progress" || status === "Inspection"
        ? "info"
        : status === "Waiting for Parts" || status === "Pending"
          ? "danger"
          : "warning";
  return (
    <span className={`status-badge ${tone}`}>
      <span />
      {status}
    </span>
  );
}

function RevenueChart({
  period,
  labels,
  values,
}: {
  period: DashboardPeriod;
  labels: string[];
  values: number[];
}) {
  // Chart geometry uses LKR thousands so the axis stays readable.
  const thousands = values.map((value) => value / 1000);
  const peak = Math.max(...thousands, 1);
  const max = peak * 1.15;
  const barWidth = 48;
  const chartWidth = 648;
  const startX = 52;
  const gap =
    values.length > 1 ? (chartWidth - values.length * barWidth) / (values.length - 1) : barWidth;

  const axisLabel = (thousandValue: number) => {
    if (thousandValue <= 0) return "0";
    if (thousandValue >= 1000) {
      const millions = thousandValue / 1000;
      return `${millions >= 10 ? Math.round(millions) : millions.toFixed(1)}M`;
    }
    return `${Math.round(thousandValue)}K`;
  };

  if (!values.length) {
    return (
      <div className="chart-wrap chart-empty">
        <p>No revenue recorded for this period yet.</p>
      </div>
    );
  }

  return (
    <div className="chart-wrap">
      <svg viewBox="0 0 720 260" role="img" aria-label={`${period} revenue bar chart`}>
        <defs>
          <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2563eb" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.75" />
          </linearGradient>
          <linearGradient id="barGradientHover" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1d4ed8" stopOpacity="1" />
            <stop offset="100%" stopColor="#2563eb" stopOpacity="0.9" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map((i) => {
          const y = 40 + i * 43.75;
          const value = (max * (4 - i)) / 4;
          return (
            <g key={i}>
              <line x1="42" x2="690" y1={y} y2={y} stroke="#e7ebf2" strokeDasharray="4 5" />
              <text x="32" y={y + 4} textAnchor="end" className="axis-label">
                {axisLabel(value)}
              </text>
            </g>
          );
        })}
        {values.map((value, i) => {
          const barHeight = value > 0 ? Math.max(3, (thousands[i] / max) * 175) : 0;
          const x = startX + i * (barWidth + gap);
          const y = 215 - barHeight;
          return (
            <g key={i} className="group cursor-pointer">
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx="6"
                fill="url(#barGradient)"
                className="transition-all duration-200 hover:fill-[url(#barGradientHover)]"
              >
                <title>{`${labels[i]}: ${lkr(value)}`}</title>
              </rect>
              <text x={x + barWidth / 2} y="244" textAnchor="middle" className="axis-label">
                {labels[i]}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

type AuthUser = {
  id: string;
  userCode: string;
  username: string;
  email: string | null;
  fullName: string;
  roles: string[];
  permissions?: string[];
};

function App({
  onLogout,
  onRefreshUser,
  user,
}: {
  onLogout: () => void;
  onRefreshUser?: () => void | Promise<void>;
  user: AuthUser;
}) {
  const [activePage, setActivePage] = useState("Dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [period, setPeriod] = useState<DashboardPeriod>("Daily");
  const [search, setSearch] = useState("");
  const [dateRange, setDateRange] = useState("Today");
  const [menu, setMenu] = useState<"notifications" | "profile" | null>(null);
  const [modal, setModal] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [systemLogo, setSystemLogo] = useState("");
  const [systemBusinessName, setSystemBusinessName] = useState("CHAMAL AUTO PARTS");
  const [repairJobsStartCreate, setRepairJobsStartCreate] = useState(false);

  // Live dashboard data loaded from the backend.
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState("");
  const [lastLoadedAt, setLastLoadedAt] = useState<string>("");

  useEffect(() => {
    async function loadSystemSettings() {
      try {
        const res = await fetch(`${API_URL}/settings`, { credentials: "include" });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success && data?.data) {
          setSystemLogo(typeof data.data.logo === "string" ? data.data.logo : "");
          if (data.data.business) setSystemBusinessName(data.data.business);
        }
      } catch (err) {
        console.error("Failed to load global settings in App:", err);
      }
    }
    void loadSystemSettings();
    const onUpdated = () => { void loadSystemSettings(); };
    window.addEventListener("system-settings-updated", onUpdated);
    return () => window.removeEventListener("system-settings-updated", onUpdated);
  }, []);

  const displayName = user.fullName?.trim() || user.username;

  const firstName = displayName.split(/\s+/)[0];

  const userInitials =
    displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "U";

  const primaryRole = user.roles?.[0] || "User";

  const permissions = Array.isArray(user.permissions) ? user.permissions : [];
  const isAdministrator =
    primaryRole === "Administrator" || (user.roles ?? []).includes("Administrator");
  const can = (permissionKey: string) =>
    isAdministrator ||
    hasPermission(permissions, permissionKey, user.roles ?? []);
  const canAny = (...permissionKeys: string[]) =>
    permissionKeys.some((permissionKey) => can(permissionKey));

  const navPermission = new Map(
    navItems.map((item) => [item.label, item.permission]),
  );
  const visibleNavItems = navItems.filter((item) => can(item.permission));
  const allowedSignature = visibleNavItems
    .map((item) => item.label)
    .join("|");
  const activePageAllowed =
    navPermission.has(activePage) &&
    can(navPermission.get(activePage) as string);
  const hasAnyAccess = visibleNavItems.length > 0;
  const currentPage = activePageAllowed
    ? activePage
    : (visibleNavItems[0]?.label ?? "No Access");

  useEffect(() => {
    if (activePageAllowed || !visibleNavItems.length) return;

    const firstAllowed = visibleNavItems[0].label;
    if (firstAllowed !== activePage) {
      setActivePage(firstAllowed);
    }
    // allowedSignature intentionally represents the visible navigation set.
  }, [activePage, activePageAllowed, allowedSignature]);

  useEffect(() => {
    if (!onRefreshUser) return;

    const handleFocus = () => {
      void onRefreshUser();
    };

    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [onRefreshUser]);

  const canSeeRevenue = canAny("sales.view", "reports.view");
  const canSeeJobs = can("repairs.view");
  const canSeeInventory = can("inventory.view");
  const canSeePayments = canAny("payments.view", "sales.view");

  const summaryCardAllowed = (label: string) => {
    switch (label) {
      case "Today's Revenue":
        return canSeeRevenue;
      case "Pending Payments":
        return canSeePayments;
      case "Active Jobs":
      case "Completed Jobs":
        return canSeeJobs;
      case "Vehicles Received Today":
        return can("vehicles.view");
      case "Low Stock Items":
        return canSeeInventory;
      default:
        return false;
    }
  };

  /* ----------------------------- live dashboard ---------------------------- */

  const summary = dashboard?.summary ?? EMPTY_DASHBOARD.summary;
  const revenue = dashboard?.revenue ?? EMPTY_DASHBOARD.revenue;
  const statusItems = dashboard?.jobStatus.items ?? [];
  const jobs = dashboard?.recentJobs ?? [];
  const lowStockRows = dashboard?.lowStock ?? [];
  const transactions = dashboard?.transactions ?? [];

  const dashboardRequestRef = useRef(0);
  const dashboardLoadedAtRef = useRef(0);
  const dashboardRef = useRef<DashboardPayload | null>(null);

  useEffect(() => {
    dashboardRef.current = dashboard;
  }, [dashboard]);

  async function loadDashboard(showToast = false, silent = false) {
    const requestId = ++dashboardRequestRef.current;
    if (!silent && !dashboardRef.current) setDashboardLoading(true);
    try {
      const res = await fetch(`${API_URL}/dashboard`, { credentials: "include" });
      const data = await res.json().catch(() => null);
      if (requestId !== dashboardRequestRef.current) return;
      if (!res.ok || !data?.success) {
        throw new Error(data?.message || "Unable to load dashboard data.");
      }
      setDashboard(data.data as DashboardPayload);
      dashboardLoadedAtRef.current = Date.now();
      setDashboardError("");
      setLastLoadedAt(
        new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
      );
      if (showToast) notify("Dashboard data refreshed");
    } catch (error) {
      if (requestId !== dashboardRequestRef.current) return;
      const message = error instanceof Error ? error.message : "Unable to load dashboard data.";
      setDashboardError(message);
      if (showToast) notify(message);
    } finally {
      if (requestId === dashboardRequestRef.current) {
        setDashboardLoading(false);
        setRefreshing(false);
      }
    }
  }

  // Fetch dashboard once, then refresh in background when stale.
  useEffect(() => {
    if (currentPage !== "Dashboard") return;
    const isFresh = Date.now() - dashboardLoadedAtRef.current < 30_000;
    if (!dashboardRef.current || !isFresh) {
      void loadDashboard(false, Boolean(dashboardRef.current));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage]);

  // Keep figures fresh while the dashboard stays open.
  useEffect(() => {
    if (currentPage !== "Dashboard") return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadDashboard(false, true);
    }, 60_000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage]);

  // Refresh when the window regains focus.
  useEffect(() => {
    const onFocus = () => {
      const isFresh = Date.now() - dashboardLoadedAtRef.current < 20_000;
      if (currentPage === "Dashboard" && !isFresh) void loadDashboard(false, true);
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage]);

  const summaryCards: SummaryCard[] = useMemo(
    () => [
      {
        label: "Today's Revenue",
        value: lkr(summary.todayRevenue),
        note:
          summary.revenueChangePct === null
            ? `${summary.todayInvoices} invoice${summary.todayInvoices === 1 ? "" : "s"} today`
            : `${Math.abs(summary.revenueChangePct)}% ${summary.revenueChangePct >= 0 ? "above" : "below"} yesterday`,
        trend: summary.revenueChangePct !== null && summary.revenueChangePct >= 0 ? "up" : undefined,
        icon: CircleDollarSign,
        color: "blue",
      },
      {
        label: "Pending Payments",
        value: lkr(summary.pendingPayments),
        note: `${summary.pendingInvoices} invoice${summary.pendingInvoices === 1 ? "" : "s"} pending`,
        icon: CreditCard,
        color: "orange",
      },
      {
        label: "Active Jobs",
        value: count(summary.activeJobs),
        note: `${summary.activeDueToday} due today`,
        icon: Wrench,
        color: "violet",
      },
      {
        label: "Vehicles Received Today",
        value: count(summary.vehiclesToday),
        note:
          summary.vehiclesYesterday === 0
            ? "No vehicles received yesterday"
            : summary.vehiclesToday === summary.vehiclesYesterday
              ? "Same as yesterday"
              : `${Math.abs(summary.vehiclesToday - summary.vehiclesYesterday)} ${
                  summary.vehiclesToday > summary.vehiclesYesterday ? "more" : "fewer"
                } than yesterday`,
        trend: summary.vehiclesToday > summary.vehiclesYesterday ? "up" : undefined,
        icon: Car,
        color: "cyan",
      },
      {
        label: "Low Stock Items",
        value: count(summary.lowStockItems + summary.outOfStockItems),
        note: summary.lowStockItems + summary.outOfStockItems > 0 ? "Requires attention" : "All stocked",
        icon: AlertTriangle,
        color: "red",
      },
      {
        label: "Completed Jobs",
        value: count(summary.completedJobs),
        note: `${summary.completedAwaitingDelivery} awaiting delivery`,
        icon: ClipboardCheck,
        color: "green",
      },
    ],
    [summary],
  );

  const activeRevenue = revenue[period] ?? EMPTY_CHART;

  const filteredJobs = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return jobs;
    return jobs.filter((job) =>
      [job.id, job.customer, job.phone, job.vehicle, job.type, job.mechanic, job.status]
        .join(" ")
        .toLowerCase()
        .includes(term),
    );
  }, [jobs, search]);

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  };

  const refresh = () => {
    setRefreshing(true);
    void loadDashboard(true);
  };

  const goTo = (label: string) => {
    const permissionKey = navPermission.get(label);

    if (!permissionKey || !can(permissionKey)) {
      notify(`You do not have permission to access ${label}.`);
      setSidebarOpen(false);
      setMenu(null);
      return;
    }

    setActivePage(label);
    setSidebarOpen(false);
    setMenu(null);
  };

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <button
          className="sidebar-overlay"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="brand">
          <div className={`brand-mark${systemLogo ? " brand-mark-logo" : ""}`}>
            {systemLogo ? (
              <img src={systemLogo} alt="Logo" className="brand-logo-img" />
            ) : (
              <Wrench size={22} strokeWidth={2.4} />
            )}
          </div>
          <div>
            <strong>{systemBusinessName}</strong>
            {/*<span>GARAGE</span>*/}
          </div>
        </div>
        <nav className="side-nav" aria-label="Main navigation">
          <p>WORKSPACE</p>
          {visibleNavItems.map(({ label, icon: NavIcon }) => (
            <button
              key={label}
              className={currentPage === label ? "active" : ""}
              onClick={() => goTo(label)}
            >
              <NavIcon size={18} />
              <span>{label}</span>
              {label === "Repair Jobs" && summary.activeJobs > 0 && <em>{summary.activeJobs}</em>}
              {currentPage === label && <ChevronRight className="nav-arrow" size={15} />}
            </button>
          ))}
        </nav>
        <div className="sidebar-user">
          <div className="avatar">{userInitials}</div>
          <div>
            <strong>{displayName}</strong>
            <span>{primaryRole}</span>
          </div>
          <button aria-label="Log out" onClick={() => onLogout()}>
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <div className="main-shell">
        <header className="topbar">
          <button
            className="menu-button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={22} />
          </button>
          <div className="page-heading">
            <h1>{currentPage}</h1>
            <div>
              <span>{systemBusinessName}</span>
              <ChevronRight size={13} />
              <b>{currentPage}</b>
            </div>
          </div>
          <div className="topbar-actions">
            {/*<div className="menu-anchor">
              <button
                className="icon-button notification-button"
                onClick={() => setMenu(menu === "notifications" ? null : "notifications")}
                aria-label="Notifications"
              >
                <Bell size={20} />
                <span />
              </button>
              {menu === "notifications" && (
                <div className="dropdown notifications">
                  <div className="dropdown-title">
                    <strong>Notifications</strong>
                    <button onClick={() => notify("All notifications marked as read")}>
                      Mark all read
                    </button>
                  </div>
                  <button>
                    <span className="notif-icon warning">
                      <AlertTriangle size={17} />
                    </span>
                    <span>
                      <b>Low stock alert</b>
                      <small>Toyota Oil Filter is almost out</small>
                    </span>
                  </button>
                  <button>
                    <span className="notif-icon success">
                      <ClipboardCheck size={17} />
                    </span>
                    <span>
                      <b>Repair completed</b>
                      <small>JOB-1044 is ready for delivery</small>
                    </span>
                  </button>
                  <button>
                    <span className="notif-icon info">
                      <CircleDollarSign size={17} />
                    </span>
                    <span>
                      <b>Payment received</b>
                      <small>LKR 54,900 from Fathima Rizna</small>
                    </span>
                  </button>
                </div>
              )}
            </div> */}
            <div className="menu-anchor">
              <button
                className="profile-button"
                onClick={() => setMenu(menu === "profile" ? null : "profile")}
              >
                <span className="avatar">{userInitials}</span>
                <span className="profile-copy">
                  <b>{displayName}</b>
                  <small>{primaryRole}</small>
                </span>
                <ChevronDown size={15} />
              </button>
              {menu === "profile" && (
                <div className="dropdown profile-menu">
                  {can("users.view") && (
                    <button onClick={() => goTo("Users")}>
                      <User size={16} /> My Profile
                    </button>
                  )}
                  {can("settings.view") && (
                    <button onClick={() => goTo("Settings")}>
                      <Settings size={16} /> Settings
                    </button>
                  )}
                  <button onClick={() => onLogout()}>
                    <LogOut size={16} /> Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {!hasAnyAccess ? (
          <main className="dashboard page-placeholder">
            <div className="placeholder-card">
              <span>
                <ShieldAlert size={28} />
              </span>
              <h2>No module access</h2>
              <p>
                Your account does not currently have permission to open any
                module. Contact an administrator to request access.
              </p>
            </div>
          </main>
        ) : currentPage === "Dashboard" ? (
          <main className="dashboard">
            <section className="welcome-row">
              <div>
                <h2>Hi, {firstName}</h2>
                {/*<p>Here’s what’s happening at your garage today.</p>*/}
              </div>
              <div className="welcome-actions">
                <span className="date-display">
                  <CalendarDays size={17} /> {todayLabel()}
                </span>
                <span className="sync-state">
                  <RefreshCw size={13} className={dashboardLoading ? "spin" : ""} />
                  {dashboardLoading
                    ? "Syncing live data…"
                    : lastLoadedAt
                      ? `Live · updated ${lastLoadedAt}`
                      : "Live data"}
                </span>
                {/* <label className="select-control">
                  <select
                    value={dateRange}
                    onChange={(e) => {
                      setDateRange(e.target.value);
                      notify(`Showing ${e.target.value.toLowerCase()} data`);
                    }}
                  > 
                    <option>Today</option>
                    <option>This Week</option>
                    <option>This Month</option>
                  </select>
                  <ChevronDown size={15} />
                </label> */}
                <button className="refresh-button" onClick={refresh}>
                  <RefreshCw size={17} className={refreshing ? "spin" : ""} /> Refresh
                </button>
              </div>
            </section>

            {dashboardError && (
              <div className="dashboard-alert" role="status">
                <AlertTriangle size={16} />
                <span>{dashboardError} Showing the last loaded figures.</span>
                <button onClick={() => void loadDashboard(true)}>Retry</button>
              </div>
            )}

            <section className="summary-grid">
              {summaryCards
                .filter(({ label }) => summaryCardAllowed(label))
                .map(({ label, value, note, icon: CardIcon, color, trend }) => (
                  <article className="summary-card" key={label}>
                    <div className={`summary-icon ${color}`}>
                      <CardIcon size={21} />
                    </div>
                    <span className="summary-label">{label}</span>
                    <strong>{value}</strong>
                    <p className={trend === "up" ? "positive" : ""}>
                      {trend === "up" && <ArrowUpRight size={14} />}
                      {note}
                    </p>
                  </article>
                ))}
            </section>

            {(canSeeRevenue || canSeeJobs) && (
              <section className="top-grid">
                {canSeeRevenue && (
                  <article className="panel revenue-panel">
                    <div className="panel-header">
                      <div>
                        <h3>Revenue Overview</h3>
                        <p>Invoiced revenue from repairs and direct sales</p>
                      </div>
                      <div className="segmented">
                        {(["Daily", "Weekly", "Monthly"] as DashboardPeriod[]).map((item) => (
                          <button
                            className={period === item ? "active" : ""}
                            key={item}
                            onClick={() => setPeriod(item)}
                          >
                            {item}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="chart-summary">
                      <div>
                        <span>Total Revenue</span>
                        <strong>{lkr(activeRevenue.total)}</strong>
                      </div>
                      {summary.revenueChangePct !== null && (
                        <span>
                          <ArrowUpRight size={14} /> {Math.abs(summary.revenueChangePct)}%
                        </span>
                      )}
                    </div>
                    <RevenueChart
                      period={period}
                      labels={activeRevenue.labels}
                      values={activeRevenue.values}
                    />
                  </article>
                )}

                {canSeeJobs && (
                  <article className="panel status-panel">
                    <div className="panel-header">
                      <div>
                        <h3>Repair Status Overview</h3>
                        <p>Current workflow distribution</p>
                      </div>
                      <button className="text-link" onClick={() => goTo("Repair Jobs")}>
                        View jobs <ChevronRight size={14} />
                      </button>
                    </div>
                    <div className="status-total">
                      <div className="donut">
                        <span>
                          <strong>{count(dashboard?.jobStatus.total ?? 0)}</strong>
                          <small>Total Jobs</small>
                        </span>
                      </div>
                      <div>
                        <b>
                          {count(summary.activeJobs)} active job
                          {summary.activeJobs === 1 ? "" : "s"}
                        </b>
                        <p>Currently being handled</p>
                      </div>
                    </div>
                    <div className="status-list">
                      {statusItems.map((item) => (
                        <div key={item.label}>
                          <span className="dot" style={{ background: item.color }} />
                          <span>{item.label}</span>
                          <strong>{item.count}</strong>
                        </div>
                      ))}
                      {!statusItems.length && <p className="panel-empty">No repair jobs yet.</p>}
                    </div>
                  </article>
                )}
              </section>
            )}

            {canSeeJobs && (
              <section className="panel jobs-panel">
                <div className="panel-header">
                  <div>
                    <h3>Recent Repair Jobs</h3>
                    <p>Latest vehicle service and repair activity</p>
                  </div>
                  <div className="table-tools">
                    <label>
                      <Search size={16} />
                      <input
                        placeholder="Search jobs..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </label>
                    <button
                      className="primary-small"
                      onClick={() => {
                        setRepairJobsStartCreate(true);
                        goTo("Repair Jobs");
                      }}
                    >
                      <Plus size={16} /> New Job
                    </button>
                  </div>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Job ID</th>
                        <th>Customer</th>
                        <th>Vehicle</th>
                        <th>Vehicle Type</th>
                        <th>Mechanic</th>
                        <th>Status</th>
                        <th>Estimated Cost</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {filteredJobs.map((job) => (
                        <tr key={job.id}>
                          <td>
                            <button className="job-id" onClick={() => notify(`Opening ${job.id}`)}>
                              {job.id}
                            </button>
                          </td>
                          <td>
                            <b>{job.customer}</b>
                            <small>{job.phone}</small>
                          </td>
                          <td>
                            <b>{job.vehicle}</b>
                          </td>
                          <td>{job.type}</td>
                          <td>
                            <span className="mechanic">
                              <i>{job.initials}</i>
                              {job.mechanic}
                            </span>
                          </td>
                          <td>
                            <StatusBadge status={job.status} />
                          </td>
                          <td>
                            <b>{lkr(job.cost)}</b>
                          </td>
                          <td>
                            <button
                              className="row-menu"
                              aria-label={`Actions for ${job.id}`}
                              onClick={() => notify(`Actions opened for ${job.id}`)}
                            >
                              <MoreHorizontal size={18} />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {!filteredJobs.length && (
                        <tr>
                          <td colSpan={8} className="empty-table">
                            {search
                              ? `No repair jobs match “${search}”`
                              : "No repair jobs recorded yet. Create your first job to see it here."}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <div className="table-footer">
                  <span>
                    Showing {filteredJobs.length} of {count(dashboard?.jobStatus.total ?? 0)} repair
                    jobs
                  </span>
                  <button onClick={() => goTo("Repair Jobs")}>
                    View all repair jobs <ChevronRight size={14} />
                  </button>
                </div>
              </section>
            )}

            {(canSeeInventory || canSeePayments) && (
              <section className="bottom-grid">
                {canSeeInventory && (
                  <article className="panel stock-panel">
                    <div className="panel-header">
                      <div>
                        <h3>Low Stock Alerts</h3>
                        <p>Parts that need restocking</p>
                      </div>
                      <button className="text-link" onClick={() => goTo("Inventory")}>
                        Inventory <ChevronRight size={14} />
                      </button>
                    </div>
                    <div className="compact-list">
                      {lowStockRows.map((item) => {
                        const capacity = Math.max(item.minimum, 1);
                        const percent = Math.min(100, Math.max(6, (item.quantity / capacity) * 100));
                        return (
                          <div className="stock-row" key={item.id}>
                            <span className="part-icon">
                              <Boxes size={17} />
                            </span>
                            <div className="part-copy">
                              <b>{item.part}</b>
                              <small>
                                {item.code} · <em>{item.condition}</em>
                              </small>
                            </div>
                            <div className="quantity">
                              <b>{item.quantity}</b>
                              <small>available</small>
                            </div>
                            <div className="stock-bar">
                              <span>
                                <i style={{ width: `${percent}%` }} />
                              </span>
                              <small>
                                {item.quantity <= 0 ? "Out of stock" : `Min ${item.minimum}`}
                              </small>
                            </div>
                          </div>
                        );
                      })}
                      {!lowStockRows.length && (
                        <p className="panel-empty">Every active part is above its minimum stock.</p>
                      )}
                    </div>
                  </article>
                )}

                {canSeePayments && (
                  <article className="panel transaction-panel">
                    <div className="panel-header">
                      <div>
                        <h3>Recent Transactions</h3>
                        <p>Latest invoice payments</p>
                      </div>
                      <button className="text-link" onClick={() => goTo("Payments")}>
                        View all <ChevronRight size={14} />
                      </button>
                    </div>
                    <div className="compact-list">
                      {transactions.map((item) => (
                        <div className="transaction-row" key={item.numericId}>
                          <span className={`transaction-icon ${item.status === "Paid" ? "paid" : ""}`}>
                            {item.status === "Paid" ? (
                              <ArrowDownLeft size={18} />
                            ) : (
                              <ArrowUpRight size={18} />
                            )}
                          </span>
                          <div>
                            <b>{item.customer}</b>
                            <small>
                              {item.invoice} · {item.date}
                            </small>
                          </div>
                          <div className="transaction-amount">
                            <b>{lkr(item.amount)}</b>
                            <StatusBadge status={item.status} />
                          </div>
                        </div>
                      ))}
                      {!transactions.length && (
                        <p className="panel-empty">No invoices raised yet.</p>
                      )}
                    </div>
                  </article>
                )}
              </section>
            )}

            <section className="quick-section">
              <div className="section-title">
                <div>
                  <h3>Quick Actions</h3>
                  <p>Common tasks and shortcuts</p>
                </div>
              </div>
              <div className="quick-grid">
                {quickActions.map(({ label, icon: ActionIcon, primary }) => (
                  <button
                    className={primary ? "primary" : ""}
                    key={label}
                    onClick={() => {
                      if (label === "Create Invoice") {
                        goTo("Sales & Invoices");
                      } else if (label === "New Repair Job") {
                        setRepairJobsStartCreate(true);
                        goTo("Repair Jobs");
                      } else if (label === "Add Customer") {
                        goTo("Customers");
                      } else if (label === "Add Vehicle") {
                        goTo("Vehicles");
                      } else if (label === "Add Part") {
                        goTo("Inventory");
                      } else if (label === "Record Payment") {
                        goTo("Payments");
                      } else if (label === "Create Estimate") {
                        goTo("Repair Jobs");
                      } else {
                        setModal(label);
                      }
                    }}
                  >
                    <span>
                      <ActionIcon size={20} />
                    </span>
                    {label}
                    <ChevronRight size={15} />
                  </button>
                ))}
              </div>
            </section>
            <footer>
              © 2026 Chamal Auto Parts · Colombo, Sri Lanka{" "}
              <span>
                System status: <b>All systems operational</b>
              </span>
            </footer>
          </main>
        ) : currentPage === "Repair Jobs" ? (
          <RepairJobs
            notify={notify}
            can={can}
            roles={user.roles ?? []}
            startCreate={repairJobsStartCreate}
            onStartCreateHandled={() => setRepairJobsStartCreate(false)}
          />
        ) : currentPage === "Customers" ? (
          <Customers notify={notify} can={can} roles={user.roles ?? []} />
        ) : currentPage === "Vehicles" ? (
          <Vehicles notify={notify} />
        ) : currentPage === "Inventory" ? (
          <Inventory notify={notify} />
        ) : currentPage === "Suppliers" ? (
          <Suppliers notify={notify} />
        ) : currentPage === "Purchases" ? (
          <Purchases notify={notify} />
        ) : currentPage === "Sales & Invoices" ? (
          <SalesInvoices notify={notify} systemLogo={systemLogo} businessName={systemBusinessName} />
        ) : currentPage === "Payments" ? (
          <Payments notify={notify} systemLogo={systemLogo} businessName={systemBusinessName} />
        ) : currentPage === "Expenses" ? (
          <Expenses notify={notify} />
        ) : currentPage === "Reports" ? (
          <Reports notify={notify} />
        ) : currentPage === "Users" ? (
          <UserManagement notify={notify} />
        ) : currentPage === "Employee Management" ? (
          <EmployeeManagement notify={notify} />
        ) : currentPage === "Employee Attendance" ? (
          <EmployeeAttendance roles={user.roles ?? []} permissions={permissions} />
        ) : currentPage === "Settings" ? (
          <SettingsPage notify={notify} />
        ) : (
          <main className="dashboard page-placeholder">
            <div className="placeholder-card">
              <span>
                <Store size={28} />
              </span>
              <h2>{currentPage}</h2>
              <p>
                Manage your garage’s {currentPage.toLowerCase()} from this workspace. This page uses
                the same AutoCare design system and navigation.
              </p>
              <button onClick={() => goTo("Dashboard")}>
                <LayoutDashboard size={17} /> Return to Dashboard
              </button>
            </div>
          </main>
        )}
      </div>

      {modal && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setModal(null)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button className="modal-close" onClick={() => setModal(null)} aria-label="Close">
              <X size={19} />
            </button>
            <span className="modal-icon">
              <Gauge size={23} />
            </span>
            <h3 id="modal-title">{modal}</h3>
            <p>
              Start a new {modal.toLowerCase()} workflow. The full form will open in the relevant
              workspace.
            </p>
            <div className="modal-actions">
              <button onClick={() => setModal(null)}>Cancel</button>
              <button
                onClick={() => {
                  const action = modal;
                  setModal(null);
                  if (action === "Create Invoice") {
                    goTo("Sales & Invoices");
                  } else if (action === "New Repair Job") {
                    setRepairJobsStartCreate(true);
                    goTo("Repair Jobs");
                  } else if (action === "Add Customer") {
                    goTo("Customers");
                  } else if (action === "Add Vehicle") {
                    goTo("Vehicles");
                  } else if (action === "Add Part") {
                    goTo("Inventory");
                  } else if (action === "Record Payment") {
                    goTo("Payments");
                  } else {
                    notify(`${action} workflow started`);
                  }
                }}
              >
                Continue <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}
      {toast && (
        <div className="toast">
          <ClipboardCheck size={18} />
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;