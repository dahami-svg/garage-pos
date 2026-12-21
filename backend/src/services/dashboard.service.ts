import { prisma } from "../config/prisma";
import { displayDate, money } from "../utils/http";

/**
 * Dashboard aggregation service.
 *
 * Every figure on the dashboard is derived from the same tables the module
 * screens write to (invoices, repair jobs, parts, payments), so creating or
 * editing a record anywhere in the app is reflected the next time the
 * dashboard loads.
 */

const COLOMBO_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** Job statuses that are still being worked on (not finished or cancelled). */
const ACTIVE_JOB_STATUSES = [
  "RECEIVED",
  "INSPECTION",
  "WAITING_FOR_APPROVAL",
  "IN_PROGRESS",
  "WAITING_FOR_PARTS",
  "QUALITY_CHECK",
];

const STATUS_META: Record<string, { label: string; color: string }> = {
  RECEIVED: { label: "Received", color: "#3b82f6" },
  INSPECTION: { label: "Inspection", color: "#8b5cf6" },
  WAITING_FOR_APPROVAL: { label: "Waiting for Approval", color: "#f59e0b" },
  IN_PROGRESS: { label: "In Progress", color: "#2563eb" },
  WAITING_FOR_PARTS: { label: "Waiting for Parts", color: "#ef4444" },
  QUALITY_CHECK: { label: "Quality Check", color: "#0ea5e9" },
  COMPLETED: { label: "Completed", color: "#10b981" },
  DELIVERED: { label: "Delivered", color: "#64748b" },
  CANCELLED: { label: "Cancelled", color: "#94a3b8" },
};

const STATUS_ORDER = Object.keys(STATUS_META);

export type DashboardPeriod = "Daily" | "Weekly" | "Monthly";

export type DashboardSummary = {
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

export type DashboardChart = {
  labels: string[];
  values: number[];
  total: number;
};

export type DashboardStatusItem = { label: string; count: number; color: string };

export type DashboardJob = {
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

export type DashboardLowStockItem = {
  id: string;
  part: string;
  code: string;
  condition: string;
  quantity: number;
  minimum: number;
};

export type DashboardTransaction = {
  id: string;
  numericId: string;
  invoice: string;
  customer: string;
  date: string;
  amount: number;
  paid: number;
  status: string;
};

export type DashboardPayload = {
  generatedAt: string;
  summary: DashboardSummary;
  revenue: Record<DashboardPeriod, DashboardChart>;
  jobStatus: {
    total: number;
    active: number;
    items: DashboardStatusItem[];
  };
  recentJobs: DashboardJob[];
  lowStock: DashboardLowStockItem[];
  transactions: DashboardTransaction[];
};

/* ------------------------------- date helpers ------------------------------ */

function colomboNow(): Date {
  return new Date(Date.now() + COLOMBO_OFFSET_MS);
}

/** Colombo midnight for the given instant, expressed as a UTC Date. */
function startOfColomboDay(from: Date = new Date()): Date {
  const shifted = new Date(from.getTime() + COLOMBO_OFFSET_MS);
  return new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) -
      COLOMBO_OFFSET_MS,
  );
}

function addDays(value: Date, days: number): Date {
  return new Date(value.getTime() + days * 24 * 60 * 60 * 1000);
}

function addMonths(value: Date, months: number): Date {
  const shifted = new Date(value.getTime() + COLOMBO_OFFSET_MS);
  return new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth() + months, 1) - COLOMBO_OFFSET_MS,
  );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function dayMonthLabel(value: Date): string {
  const shifted = new Date(value.getTime() + COLOMBO_OFFSET_MS);
  return `${shifted.getUTCDate()} ${MONTHS[shifted.getUTCMonth()]}`;
}

function monthLabel(value: Date): string {
  const shifted = new Date(value.getTime() + COLOMBO_OFFSET_MS);
  return MONTHS[shifted.getUTCMonth()];
}

function colomboDayOfWeek(value: Date): number {
  return new Date(value.getTime() + COLOMBO_OFFSET_MS).getUTCDay();
}

type Bucket = { label: string; start: Date; end: Date };

function buildBuckets(period: DashboardPeriod): Bucket[] {
  const today = startOfColomboDay();

  if (period === "Daily") {
    return Array.from({ length: 7 }, (_, index) => {
      const start = addDays(today, index - 6);
      return { label: dayMonthLabel(start), start, end: addDays(start, 1) };
    });
  }

  if (period === "Weekly") {
    // Week starts Monday (Colombo time).
    const todayDow = colomboDayOfWeek(today);
    const mondayThisWeek = addDays(today, -((todayDow + 6) % 7));
    return Array.from({ length: 7 }, (_, index) => {
      const start = addDays(mondayThisWeek, (index - 6) * 7);
      return { label: dayMonthLabel(start), start, end: addDays(start, 7) };
    });
  }

  const thisMonth = addMonths(colomboNow(), 0);
  return Array.from({ length: 6 }, (_, index) => {
    const start = addMonths(thisMonth, index - 5);
    return { label: monthLabel(start), start, end: addMonths(start, 1) };
  });
}

/* --------------------------------- helpers -------------------------------- */

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function initialsOf(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "??"
  );
}

function invoiceStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case "PAID":
      return "Paid";
    case "PARTIAL":
      return "Partial";
    case "CANCELLED":
      return "Cancelled";
    case "UNPAID":
    default:
      return "Pending";
  }
}

export async function getDashboard(): Promise<DashboardPayload> {
  const todayStart = startOfColomboDay();
  const tomorrowStart = addDays(todayStart, 1);
  const yesterdayStart = addDays(todayStart, -1);
  const earliestBucketStart = buildBuckets("Monthly")[0].start;

  const [
    revenueInvoices,
    pendingAggregate,
    pendingCount,
    jobStatusGroups,
    jobsCreatedToday,
    jobsCreatedYesterday,
    dueToday,
    recentJobRows,
    partRows,
    recentInvoiceRows,
  ] = await Promise.all([
    // Invoice totals over the widest chart window; also used for today's
    // revenue and the daily/weekly/monthly buckets.
    prisma.invoices.findMany({
      where: {
        invoice_date: { gte: earliestBucketStart },
        invoice_status: { not: "CANCELLED" },
      },
      select: { invoice_date: true, total_amount: true },
      orderBy: { invoice_date: "asc" },
    }),
    prisma.invoices.aggregate({
      where: { invoice_status: { in: ["UNPAID", "PARTIAL"] } },
      _sum: { balance_amount: true },
    }),
    prisma.invoices.count({ where: { invoice_status: { in: ["UNPAID", "PARTIAL"] } } }),
    prisma.repair_jobs.groupBy({
      by: ["job_status"],
      _count: { _all: true },
    }),
    prisma.repair_jobs.count({
      where: { created_at: { gte: todayStart, lt: tomorrowStart } },
    }),
    prisma.repair_jobs.count({
      where: { created_at: { gte: yesterdayStart, lt: todayStart } },
    }),
    prisma.repair_jobs.count({
      where: {
        job_status: { in: ACTIVE_JOB_STATUSES },
        estimated_completion: { gte: todayStart, lt: tomorrowStart },
      },
    }),
    prisma.repair_jobs.findMany({
      orderBy: { created_at: "desc" },
      take: 6,
      select: {
        id: true,
        job_code: true,
        vehicle_number: true,
        job_status: true,
        estimated_cost: true,
        created_at: true,
        customers: { select: { full_name: true, phone: true } },
        vehicles: { select: { make: true, model: true } },
        mechanic: { select: { full_name: true } },
        repair_job_parts: { select: { subtotal: true, stock_status: true } },
        repair_job_labour: { select: { subtotal: true } },
      },
    }),
    prisma.parts.findMany({
      where: { is_active: true },
      select: {
        id: true,
        part_code: true,
        part_name: true,
        minimum_stock: true,
        part_stock: { select: { condition_type: true, quantity: true } },
      },
      orderBy: { part_name: "asc" },
    }),
    // Do not include customers: imported invoices can reference deleted
    // customers and MongoDB Prisma throws on an inconsistent required relation.
    prisma.invoices.findMany({
      orderBy: { invoice_date: "desc" },
      take: 6,
      select: {
        id: true,
        invoice_code: true,
        customer_id: true,
        invoice_date: true,
        total_amount: true,
        paid_amount: true,
        invoice_status: true,
      },
    }),
  ]);

  const recentCustomerIds = Array.from(
    new Set(
      recentInvoiceRows
        .map((invoice) => invoice.customer_id?.toString())
        .filter((id): id is string => Boolean(id)),
    ),
  );
  const recentCustomers = recentCustomerIds.length
    ? await prisma.customers.findMany({
        where: { id: { in: recentCustomerIds.map((id) => BigInt(id)) } },
        select: { id: true, full_name: true },
      })
    : [];
  const dashboardCustomerNames = new Map(
    recentCustomers.map((c) => [c.id.toString(), c.full_name]),
  );

  /* -------------------------------- revenue ------------------------------- */

  const revenue: Record<DashboardPeriod, DashboardChart> = {
    Daily: { labels: [], values: [], total: 0 },
    Weekly: { labels: [], values: [], total: 0 },
    Monthly: { labels: [], values: [], total: 0 },
  };

  (["Daily", "Weekly", "Monthly"] as DashboardPeriod[]).forEach((period) => {
    const buckets = buildBuckets(period);
    const values = buckets.map(() => 0);
    for (const invoice of revenueInvoices) {
      const date = new Date(invoice.invoice_date).getTime();
      for (let index = 0; index < buckets.length; index += 1) {
        const bucket = buckets[index];
        if (date >= bucket.start.getTime() && date < bucket.end.getTime()) {
          values[index] += money(invoice.total_amount);
          break;
        }
      }
    }
    const rounded = values.map((value) => round2(value));
    revenue[period] = {
      labels: buckets.map((bucket) => bucket.label),
      values: rounded,
      total: round2(rounded.reduce((sum, value) => sum + value, 0)),
    };
  });

  const todayRevenue = round2(
    revenueInvoices
      .filter((invoice) => {
        const date = new Date(invoice.invoice_date).getTime();
        return date >= todayStart.getTime() && date < tomorrowStart.getTime();
      })
      .reduce((sum, invoice) => sum + money(invoice.total_amount), 0),
  );

  const yesterdayRevenue = round2(
    revenueInvoices
      .filter((invoice) => {
        const date = new Date(invoice.invoice_date).getTime();
        return date >= yesterdayStart.getTime() && date < todayStart.getTime();
      })
      .reduce((sum, invoice) => sum + money(invoice.total_amount), 0),
  );

  const todayInvoices = revenueInvoices.filter((invoice) => {
    const date = new Date(invoice.invoice_date).getTime();
    return date >= todayStart.getTime() && date < tomorrowStart.getTime();
  }).length;

  /* ------------------------------ repair jobs ----------------------------- */

  const statusCounts = new Map<string, number>();
  for (const group of jobStatusGroups) {
    statusCounts.set(String(group.job_status), Number(group._count._all ?? 0));
  }

  // Only show stages that actually have jobs, in workflow order.
  const statusItems: DashboardStatusItem[] = STATUS_ORDER.filter(
    (code) => (statusCounts.get(code) ?? 0) > 0,
  ).map((code) => ({
    label: STATUS_META[code].label,
    count: statusCounts.get(code) ?? 0,
    color: STATUS_META[code].color,
  }));

  const totalJobs = Array.from(statusCounts.values()).reduce((sum, value) => sum + value, 0);
  const activeJobs = ACTIVE_JOB_STATUSES.reduce(
    (sum, code) => sum + (statusCounts.get(code) ?? 0),
    0,
  );

  const recentJobs: DashboardJob[] = recentJobRows.map((job) => {
    const customer = (job as any).customers;
    const vehicle = (job as any).vehicles;
    const mechanic = (job as any).mechanic;
    const partsTotal = ((job as any).repair_job_parts ?? [])
      .filter((part: any) => part.stock_status !== "RETURNED")
      .reduce((sum: number, part: any) => sum + money(part.subtotal), 0);
    const labourTotal = ((job as any).repair_job_labour ?? []).reduce(
      (sum: number, labour: any) => sum + money(labour.subtotal),
      0,
    );
    const estimated = money(job.estimated_cost);
    const statusCode = String(job.job_status ?? "RECEIVED");
    const customerName = customer?.full_name ?? "Walk-in Customer";

    return {
      id: job.job_code,
      numericId: job.id.toString(),
      customer: customerName,
      phone: customer?.phone ?? "",
      vehicle: job.vehicle_number,
      type: vehicle
        ? [vehicle.make, vehicle.model].filter(Boolean).join(" ") || job.vehicle_number
        : job.vehicle_number,
      mechanic: mechanic?.full_name ?? "Unassigned",
      initials: initialsOf(mechanic?.full_name ?? "??"),
      status: STATUS_META[statusCode]?.label ?? statusCode,
      statusCode,
      cost: round2(estimated > 0 ? estimated : partsTotal + labourTotal),
      createdAt: new Date(job.created_at).toISOString(),
    };
  });

  /* ------------------------------- inventory ------------------------------ */

  const lowStockAll: DashboardLowStockItem[] = [];
  let lowStockItems = 0;
  let outOfStockItems = 0;

  for (const part of partRows) {
    const stocks = (part as any).part_stock ?? [];
    const minimum = Number(part.minimum_stock ?? 0);

    for (const stock of stocks) {
      const quantity = Number(stock.quantity ?? 0);
      if (quantity > minimum) continue;

      if (quantity <= 0) outOfStockItems += 1;
      else lowStockItems += 1;

      lowStockAll.push({
        id: `${part.id}-${stock.condition_type}`,
        part: part.part_name,
        code: part.part_code,
        condition: stock.condition_type === "RECONDITIONED" ? "Reconditioned" : "New",
        quantity,
        minimum,
      });
    }
  }

  lowStockAll.sort((a, b) => a.quantity - b.quantity);

  /* ------------------------------ transactions ---------------------------- */

  const transactions: DashboardTransaction[] = recentInvoiceRows.map((invoice) => ({
    id: invoice.invoice_code,
    numericId: invoice.id.toString(),
    invoice: invoice.invoice_code,
    customer: dashboardCustomerNames.get(invoice.customer_id?.toString()) ?? "Walk-in Customer",
    date: displayDate(invoice.invoice_date),
    amount: money(invoice.total_amount),
    paid: money(invoice.paid_amount),
    status: invoiceStatusLabel(invoice.invoice_status),
  }));

  const revenueChangePct =
    yesterdayRevenue > 0
      ? round2(((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 100)
      : null;

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      todayRevenue,
      yesterdayRevenue,
      revenueChangePct,
      pendingPayments: round2(money(pendingAggregate._sum.balance_amount)),
      pendingInvoices: pendingCount,
      activeJobs,
      activeDueToday: dueToday,
      // Finished work: completed jobs plus those already handed over.
      completedJobs: (statusCounts.get("COMPLETED") ?? 0) + (statusCounts.get("DELIVERED") ?? 0),
      // Completed but not yet delivered to the customer.
      completedAwaitingDelivery: statusCounts.get("COMPLETED") ?? 0,
      vehiclesToday: jobsCreatedToday,
      vehiclesYesterday: jobsCreatedYesterday,
      lowStockItems,
      outOfStockItems,
      todayInvoices,
    },
    revenue,
    jobStatus: {
      total: totalJobs,
      active: activeJobs,
      items: statusItems,
    },
    recentJobs,
    lowStock: lowStockAll.slice(0, 5),
    transactions,
  };
}
