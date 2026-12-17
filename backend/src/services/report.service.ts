import { prisma } from "../config/prisma";
import { dateInput, displayDate, money, paletteColor, titleCase } from "../utils/http";

/**
 * Reports aggregation service.
 *
 * Everything the Reports screen shows is derived from the same tables the
 * module screens write to (invoices, repair jobs, stock movements, purchases,
 * payments, expenses), so any change made on another screen is reflected the
 * next time a report is loaded for the selected period.
 *
 * A "period" is always a half-open window `[from, to)` in Colombo time. The
 * previous period of equal length is used for the comparison percentages.
 */

const COLOMBO_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** Job stages shown in the "Repair Jobs by Status" donut. */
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

/** Human labels for stock movement types used by the inventory report. */
const MOVEMENT_LABELS: Record<string, string> = {
  PURCHASE: "Purchased",
  SALE: "Sold",
  REPAIR_ISSUE: "Issued to job",
  REPAIR_RETURN: "Returned from job",
  ADJUSTMENT_IN: "Adjusted in",
  ADJUSTMENT_OUT: "Adjusted out",
  PURCHASE_RETURN: "Purchase return",
  SALE_RETURN: "Sale return",
};

/** Invoice item type -> readable revenue stream. */
const ITEM_TYPE_LABELS: Record<string, string> = {
  PART: "Spare Parts",
  LABOUR: "Labour",
  SERVICE: "Services",
  OTHER: "Other",
};

const ITEM_TYPE_ORDER = ["PART", "LABOUR", "SERVICE", "OTHER"];

export type ReportRangeKey = "Today" | "This Week" | "This Month" | "This Year" | "Custom";

export type ReportRange = {
  key: ReportRangeKey;
  label: string;
  from: string;
  to: string;
  fromInput: string;
  toInput: string;
  bucket: string;
};

export type ReportSummary = {
  revenue: number;
  expenses: number;
  netProfit: number;
  marginPct: number;
  repairs: number;
  partsSold: number;
  outstanding: number;
  paymentsReceived: number;
  purchasesValue: number;
  invoiceCount: number;
  revenueChangePct: number | null;
  expensesChangePct: number | null;
};

export type ReportTrend = {
  labels: string[];
  revenue: number[];
  expenses: number[];
};

export type ReportStatusItem = { label: string; count: number; color: string };

export type ReportTopPart = { name: string; code: string; quantity: number; percent: number };

export type ReportRevenueSlice = {
  name: string;
  amount: number;
  percent: number;
  color: string;
};

export type ReportTable = { headers: string[]; rows: (string | number)[][] };

export type ReportTableKey = "sales" | "repairs" | "inventory" | "purchases" | "payments" | "expenses";

export type ReportTables = Record<ReportTableKey, ReportTable>;

export type ReportVisibility = Record<
  "revenue" | "sales" | "repairs" | "inventory" | "purchases" | "payments" | "expenses",
  boolean
>;

export type ReportPayload = {
  generatedAt: string;
  range: ReportRange;
  summary: ReportSummary;
  trend: ReportTrend;
  jobStatus: { total: number; items: ReportStatusItem[] };
  topParts: ReportTopPart[];
  serviceRevenue: ReportRevenueSlice[];
  tables: ReportTables;
  visibility: ReportVisibility;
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

function addMilliseconds(value: Date, ms: number): Date {
  return new Date(value.getTime() + ms);
}

/** First instant of the Colombo month that contains `value`. */
function monthAnchor(value: Date): Date {
  const shifted = new Date(value.getTime() + COLOMBO_OFFSET_MS);
  return new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), 1) - COLOMBO_OFFSET_MS,
  );
}

function shiftMonths(anchor: Date, months: number): Date {
  const shifted = new Date(anchor.getTime() + COLOMBO_OFFSET_MS);
  return new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth() + months, 1) - COLOMBO_OFFSET_MS,
  );
}

function dayMonthLabel(value: Date): string {
  const shifted = new Date(value.getTime() + COLOMBO_OFFSET_MS);
  return `${shifted.getUTCDate()} ${MONTHS[shifted.getUTCMonth()]}`;
}

function monthLabel(value: Date): string {
  const shifted = new Date(value.getTime() + COLOMBO_OFFSET_MS);
  return MONTHS[shifted.getUTCMonth()];
}

function hourLabel(value: Date): string {
  const shifted = new Date(value.getTime() + COLOMBO_OFFSET_MS);
  const hour = shifted.getUTCHours();
  const suffix = hour < 12 ? "AM" : "PM";
  return `${hour % 12 === 0 ? 12 : hour % 12} ${suffix}`;
}

function inWindow(value: Date | string | null | undefined, start: Date, end: Date): boolean {
  if (!value) return false;
  const time = new Date(value).getTime();
  return time >= start.getTime() && time < end.getTime();
}

/**
 * Convert a Colombo-instant window boundary to a UTC-midnight Date for
 * filtering @db.Date columns (expenses, purchases.purchase_date, etc.).
 * DATE columns store calendar dates with no time; using Colombo-offset
 * timestamps binds the wrong calendar day.
 */
function utcDateOnlyFromColomboInstant(value: Date): Date {
  const shifted = new Date(value.getTime() + COLOMBO_OFFSET_MS);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()));
}

/* --------------------------------- helpers -------------------------------- */

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function round1(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function changePct(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return round1(((current - previous) / previous) * 100);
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

function paymentStatusLabel(status: string | null | undefined): string {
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

function methodLabel(method: string | null | undefined): string {
  return method ? titleCase(method) : "Cash";
}

function shortText(value: string | null | undefined, fallback: string, max = 70): string {
  const text = (value ?? "").toString().replace(/\s+/g, " ").trim();
  if (!text) return fallback;
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/* ---------------------------------- ranges -------------------------------- */

type Window = { from: Date; to: Date };

const RANGE_KEYS: ReportRangeKey[] = ["Today", "This Week", "This Month", "This Year", "Custom"];

function normaliseRangeKey(value: unknown): ReportRangeKey {
  return RANGE_KEYS.includes(value as ReportRangeKey) ? (value as ReportRangeKey) : "This Month";
}

function parseDayInput(value: unknown): Date | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return null;
  const [year, month, day] = value.trim().split("-").map(Number);
  // Treat the input day as a Colombo calendar day.
  return new Date(Date.UTC(year, month - 1, day) - COLOMBO_OFFSET_MS);
}

function resolveWindow(key: ReportRangeKey, fromInput?: unknown, toInput?: unknown): Window {
  const today = startOfColomboDay();

  switch (key) {
    case "Today":
      return { from: today, to: addDays(today, 1) };

    case "This Week": {
      const shifted = new Date(today.getTime() + COLOMBO_OFFSET_MS);
      const dow = shifted.getUTCDay();
      const monday = addDays(today, -((dow + 6) % 7));
      return { from: monday, to: addDays(monday, 7) };
    }

    case "This Year": {
      const anchor = monthAnchor(colomboNow());
      const shifted = new Date(anchor.getTime() + COLOMBO_OFFSET_MS);
      const yearStart = shiftMonths(anchor, -shifted.getUTCMonth());
      return { from: yearStart, to: shiftMonths(yearStart, 12) };
    }

    case "Custom": {
      const from = parseDayInput(fromInput);
      const to = parseDayInput(toInput);
      if (!from || !to) return resolveWindow("This Month");
      const start = from.getTime() <= to.getTime() ? from : to;
      const endDay = from.getTime() <= to.getTime() ? to : from;
      return { from: start, to: addDays(endDay, 1) };
    }

    case "This Month":
    default: {
      const anchor = monthAnchor(colomboNow());
      return { from: anchor, to: shiftMonths(anchor, 1) };
    }
  }
}

function previousWindow(window: Window): Window {
  const length = window.to.getTime() - window.from.getTime();
  const to = window.from;
  return { from: addMilliseconds(to, -length), to };
}

type Bucket = { label: string; start: Date; end: Date };

function buildBuckets(key: ReportRangeKey, window: Window): Bucket[] {
  const spanMs = window.to.getTime() - window.from.getTime();
  const days = spanMs / (24 * 60 * 60 * 1000);

  if (key === "Today" || (key === "Custom" && days <= 2)) {
    const count = 6;
    const step = spanMs / count;
    return Array.from({ length: count }, (_, index) => {
      const start = addMilliseconds(window.from, step * index);
      return { label: hourLabel(start), start, end: addMilliseconds(start, step) };
    });
  }

  if (key === "This Week" || (key === "Custom" && days <= 14)) {
    const count = Math.max(1, Math.round(days));
    return Array.from({ length: count }, (_, index) => {
      const start = addDays(window.from, index);
      return { label: dayMonthLabel(start), start, end: addDays(start, 1) };
    });
  }

  if (key === "This Month") {
    const count = Math.ceil(days / 7);
    return Array.from({ length: count }, (_, index) => {
      const start = addDays(window.from, index * 7);
      const end = index === count - 1 ? window.to : addDays(start, 7);
      return { label: `W${index + 1}`, start, end };
    });
  }

  if (key === "Custom" && days <= 92) {
    const count = Math.max(1, Math.ceil(days / 7));
    return Array.from({ length: count }, (_, index) => {
      const start = addDays(window.from, index * 7);
      const end = index === count - 1 ? window.to : addDays(start, 7);
      return { label: dayMonthLabel(start), start, end };
    });
  }

  // Calendar year, or any long custom window: one bucket per calendar month.
  const first = monthAnchor(window.from);
  const buckets: Bucket[] = [];
  let cursor = first;
  while (cursor.getTime() < window.to.getTime()) {
    const end = shiftMonths(cursor, 1);
    buckets.push({
      label: monthLabel(cursor),
      start: cursor.getTime() < window.from.getTime() ? window.from : cursor,
      end: end.getTime() > window.to.getTime() ? window.to : end,
    });
    cursor = end;
  }
  return buckets.length ? buckets : [{ label: monthLabel(first), start: window.from, end: window.to }];
}

function rangeLabel(key: ReportRangeKey, window: Window): string {
  const lastDay = addDays(window.to, -1);
  switch (key) {
    case "Today":
      return displayDate(window.from);
    case "This Week":
      return `${displayDate(window.from)} – ${displayDate(lastDay)}`;
    case "This Month":
      return monthLabel(window.from) + " " + new Date(window.from.getTime() + COLOMBO_OFFSET_MS).getUTCFullYear();
    case "This Year":
      return String(new Date(window.from.getTime() + COLOMBO_OFFSET_MS).getUTCFullYear());
    case "Custom":
    default:
      return `${displayDate(window.from)} – ${displayDate(lastDay)}`;
  }
}

function bucketName(key: ReportRangeKey, window: Window): string {
  if (key === "Today") return "by 4-hour block";
  if (key === "This Week") return "per day";
  if (key === "This Month") return "per week";
  if (key === "This Year") return "per month";
  const days = (window.to.getTime() - window.from.getTime()) / (24 * 60 * 60 * 1000);
  if (days <= 2) return "by 4-hour block";
  if (days <= 14) return "per day";
  if (days <= 92) return "per week";
  return "per month";
}

/* --------------------------------- reports -------------------------------- */

const TABLE_HEADERS: Record<ReportTableKey, string[]> = {
  sales: ["Date", "Invoice ID", "Customer", "Description", "Amount", "Status"],
  repairs: ["Date", "Job ID", "Customer", "Description", "Amount", "Status"],
  inventory: ["Date", "Part Code", "Item", "Description", "Amount", "Status"],
  purchases: ["Date", "Purchase ID", "Supplier", "Description", "Amount", "Status"],
  payments: ["Date", "Payment ID", "Customer", "Description", "Amount", "Status"],
  expenses: ["Date", "Expense ID", "Paid To", "Description", "Amount", "Status"],
};

function emptyTables(): ReportTables {
  return {
    sales: { headers: TABLE_HEADERS.sales, rows: [] },
    repairs: { headers: TABLE_HEADERS.repairs, rows: [] },
    inventory: { headers: TABLE_HEADERS.inventory, rows: [] },
    purchases: { headers: TABLE_HEADERS.purchases, rows: [] },
    payments: { headers: TABLE_HEADERS.payments, rows: [] },
    expenses: { headers: TABLE_HEADERS.expenses, rows: [] },
  };
}

export async function getReport(
  rangeKeyInput: unknown,
  fromInput?: unknown,
  toInput?: unknown,
): Promise<Omit<ReportPayload, "visibility">> {
  const requestedKey = normaliseRangeKey(rangeKeyInput);
  // An incomplete custom range falls back to the current month, and reports
  // itself as such instead of echoing an unusable "Custom" window.
  const key: ReportRangeKey =
    requestedKey === "Custom" && (!parseDayInput(fromInput) || !parseDayInput(toInput))
      ? "This Month"
      : requestedKey;
  const window = resolveWindow(key, fromInput, toInput);
  const previous = previousWindow(window);
  const buckets = buildBuckets(key, window);

  const [
    invoiceRows,
    expenseRows,
    repairJobRows,
    jobStatusGroups,
    purchaseRows,
    paymentRows,
    movementRows,
    saleItemRows,
    issuedPartRows,
    outstandingAggregate,
    previousRevenueAggregate,
    previousExpenseAggregate,
  ] = await Promise.all([
    // Invoices in the period (repair invoices + direct sales).
    prisma.invoices.findMany({
      where: {
        invoice_date: { gte: window.from, lt: window.to },
        invoice_status: { not: "CANCELLED" },
      },
      select: {
        id: true,
        invoice_code: true,
        invoice_type: true,
        invoice_date: true,
        total_amount: true,
        paid_amount: true,
        balance_amount: true,
        invoice_status: true,
        customers: { select: { full_name: true } },
        invoice_items: { select: { item_type: true, subtotal: true } },
      },
      orderBy: { invoice_date: "desc" },
    }),

    prisma.expenses.findMany({
      where: { expense_date: { gte: utcDateOnlyFromColomboInstant(window.from), lt: utcDateOnlyFromColomboInstant(window.to) } },
      select: {
        expense_code: true,
        expense_date: true,
        description: true,
        amount: true,
        paid_to: true,
        expense_status: true,
      },
      orderBy: { expense_date: "desc" },
    }),

    prisma.repair_jobs.findMany({
      where: { created_at: { gte: window.from, lt: window.to } },
      select: {
        job_code: true,
        job_status: true,
        complaint: true,
        description: true,
        vehicle_number: true,
        estimated_cost: true,
        created_at: true,
        customers: { select: { full_name: true } },
        invoices: { select: { total_amount: true } },
        repair_job_parts: { select: { subtotal: true, stock_status: true } },
        repair_job_labour: { select: { subtotal: true } },
      },
      orderBy: { created_at: "desc" },
    }),

    prisma.repair_jobs.groupBy({ by: ["job_status"], _count: { _all: true } }),

    prisma.purchases.findMany({
      where: { purchase_date: { gte: utcDateOnlyFromColomboInstant(window.from), lt: utcDateOnlyFromColomboInstant(window.to) } },
      select: {
        purchase_code: true,
        purchase_date: true,
        total_amount: true,
        payment_status: true,
        purchase_status: true,
        suppliers: { select: { supplier_name: true } },
        purchase_items: { select: { quantity: true } },
      },
      orderBy: { purchase_date: "desc" },
    }),

    prisma.payments.findMany({
      where: { payment_date: { gte: window.from, lt: window.to } },
      select: {
        payment_code: true,
        payment_date: true,
        amount: true,
        payment_method: true,
        payment_status: true,
        customers: { select: { full_name: true } },
        payment_allocations: {
          select: { invoices: { select: { invoice_code: true } } },
        },
      },
      orderBy: { payment_date: "desc" },
    }),

    prisma.stock_movements.findMany({
      where: { created_at: { gte: window.from, lt: window.to } },
      select: {
        movement_type: true,
        quantity_change: true,
        created_at: true,
        parts: { select: { part_code: true, part_name: true, selling_price: true } },
      },
      orderBy: { created_at: "desc" },
      take: 300,
    }),

    // Direct parts sales in the period.
    prisma.sale_items.findMany({
      where: {
        sales: {
          is: { sale_date: { gte: window.from, lt: window.to }, sale_status: { not: "CANCELLED" } },
        },
      },
      select: {
        quantity: true,
        parts: { select: { part_code: true, part_name: true } },
      },
    }),

    // Parts issued to repair jobs in the period.
    prisma.repair_job_parts.findMany({
      where: { created_at: { gte: window.from, lt: window.to }, stock_status: "ISSUED" },
      select: {
        quantity: true,
        parts: { select: { part_code: true, part_name: true } },
      },
    }),

    // Outstanding money across all customer invoices (as of now).
    prisma.invoices.aggregate({
      where: { invoice_status: { in: ["UNPAID", "PARTIAL"] } },
      _sum: { balance_amount: true },
    }),

    prisma.invoices.aggregate({
      where: {
        invoice_date: { gte: previous.from, lt: previous.to },
        invoice_status: { not: "CANCELLED" },
      },
      _sum: { total_amount: true },
    }),

    prisma.expenses.aggregate({
      where: { expense_date: { gte: utcDateOnlyFromColomboInstant(previous.from), lt: utcDateOnlyFromColomboInstant(previous.to) } },
      _sum: { amount: true },
    }),
  ]);

  /* -------------------------------- summary ------------------------------- */

  const revenue = round2(sum(invoiceRows.map((invoice) => money(invoice.total_amount))));
  const expensesTotal = round2(sum(expenseRows.map((expense) => money(expense.amount))));
  const netProfit = round2(revenue - expensesTotal);
  const marginPct = revenue > 0 ? round1((netProfit / revenue) * 100) : 0;

  const previousRevenue = round2(money(previousRevenueAggregate._sum.total_amount));
  const previousExpenses = round2(money(previousExpenseAggregate._sum.amount));

  const saleQuantity = sum(saleItemRows.map((item) => Number(item.quantity ?? 0)));
  const issuedQuantity = sum(issuedPartRows.map((item) => Number(item.quantity ?? 0)));

  const summary: ReportSummary = {
    revenue,
    expenses: expensesTotal,
    netProfit,
    marginPct,
    repairs: repairJobRows.length,
    partsSold: saleQuantity + issuedQuantity,
    outstanding: round2(money(outstandingAggregate._sum.balance_amount)),
    paymentsReceived: round2(sum(paymentRows.map((payment) => money(payment.amount)))),
    purchasesValue: round2(sum(purchaseRows.map((purchase) => money(purchase.total_amount)))),
    invoiceCount: invoiceRows.length,
    revenueChangePct: changePct(revenue, previousRevenue),
    expensesChangePct: changePct(expensesTotal, previousExpenses),
  };

  /* --------------------------------- trend -------------------------------- */

  const trend: ReportTrend = {
    labels: buckets.map((bucket) => bucket.label),
    revenue: buckets.map((bucket) =>
      round2(
        sum(
          invoiceRows
            .filter((invoice) => inWindow(invoice.invoice_date, bucket.start, bucket.end))
            .map((invoice) => money(invoice.total_amount)),
        ),
      ),
    ),
    expenses: buckets.map((bucket) =>
      round2(
        sum(
          expenseRows
            .filter((expense) => inWindow(expense.expense_date, bucket.start, bucket.end))
            .map((expense) => money(expense.amount)),
        ),
      ),
    ),
  };

  /* ------------------------------- job status ------------------------------ */

  const statusCounts = new Map<string, number>();
  for (const group of jobStatusGroups) {
    statusCounts.set(String(group.job_status), Number(group._count._all ?? 0));
  }
  const jobStatusItems: ReportStatusItem[] = STATUS_ORDER.filter(
    (code) => (statusCounts.get(code) ?? 0) > 0,
  ).map((code) => ({
    label: STATUS_META[code].label,
    count: statusCounts.get(code) ?? 0,
    color: STATUS_META[code].color,
  }));

  /* -------------------------------- top parts ------------------------------ */

  const partTotals = new Map<string, { code: string; name: string; quantity: number }>();
  const addPart = (code: string, name: string, quantity: number) => {
    const key2 = code || name;
    const current = partTotals.get(key2) ?? { code, name, quantity: 0 };
    current.quantity += quantity;
    partTotals.set(key2, current);
  };
  for (const item of saleItemRows) {
    addPart(
      item.parts?.part_code ?? "",
      item.parts?.part_name ?? "Unknown part",
      Number(item.quantity ?? 0),
    );
  }
  for (const item of issuedPartRows) {
    addPart(
      item.parts?.part_code ?? "",
      item.parts?.part_name ?? "Unknown part",
      Number(item.quantity ?? 0),
    );
  }

  const rankedParts = Array.from(partTotals.values())
    .filter((part) => part.quantity > 0)
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);
  const highestQuantity = rankedParts[0]?.quantity ?? 0;
  const topParts: ReportTopPart[] = rankedParts.map((part) => ({
    name: part.name,
    code: part.code,
    quantity: part.quantity,
    percent: highestQuantity > 0 ? Math.round((part.quantity / highestQuantity) * 100) : 0,
  }));

  /* ----------------------------- service revenue --------------------------- */

  const itemTotals = new Map<string, number>();
  for (const invoice of invoiceRows) {
    for (const item of invoice.invoice_items ?? []) {
      const type = String(item.item_type ?? "OTHER");
      itemTotals.set(type, (itemTotals.get(type) ?? 0) + money(item.subtotal));
    }
  }
  const itemTotal = sum(Array.from(itemTotals.values()));
  const serviceRevenue: ReportRevenueSlice[] = ITEM_TYPE_ORDER.filter(
    (type) => (itemTotals.get(type) ?? 0) > 0,
  )
    .map((type) => {
      const amount = round2(itemTotals.get(type) ?? 0);
      return {
        name: ITEM_TYPE_LABELS[type] ?? titleCase(type),
        amount,
        percent: itemTotal > 0 ? round1((amount / itemTotal) * 100) : 0,
        color: paletteColor(type),
      };
    })
    .sort((a, b) => b.amount - a.amount);

  /* --------------------------------- tables -------------------------------- */

  const tables = emptyTables();

  tables.sales.rows = invoiceRows.slice(0, 200).map((invoice) => [
    displayDate(invoice.invoice_date),
    invoice.invoice_code,
    invoice.customers?.full_name ?? "Walk-in Customer",
    invoice.invoice_type || "Invoice",
    money(invoice.total_amount),
    invoiceStatusLabel(invoice.invoice_status),
  ]);

  tables.repairs.rows = repairJobRows.slice(0, 200).map((job) => {
    const invoiceTotal = sum((job.invoices ?? []).map((invoice) => money(invoice.total_amount)));
    const partsTotal = sum(
      (job.repair_job_parts ?? [])
        .filter((part) => part.stock_status !== "RETURNED")
        .map((part) => money(part.subtotal)),
    );
    const labourTotal = sum((job.repair_job_labour ?? []).map((labour) => money(labour.subtotal)));
    const estimated = money(job.estimated_cost);
    const amount = invoiceTotal > 0 ? invoiceTotal : estimated > 0 ? estimated : partsTotal + labourTotal;

    return [
      displayDate(job.created_at),
      job.job_code,
      job.customers?.full_name ?? "Walk-in Customer",
      shortText(job.complaint ?? job.description, `Repair job for ${job.vehicle_number}`),
      round2(amount),
      STATUS_META[String(job.job_status)]?.label ?? titleCase(job.job_status),
    ];
  });

  tables.inventory.rows = movementRows.slice(0, 200).map((movement) => {
    const type = String(movement.movement_type);
    const label = MOVEMENT_LABELS[type] ?? titleCase(type);
    const change = Number(movement.quantity_change ?? 0);
    const unitPrice = money(movement.parts?.selling_price);
    return [
      displayDate(movement.created_at),
      movement.parts?.part_code ?? "",
      movement.parts?.part_name ?? "Unknown part",
      `${label} ${change > 0 ? "+" : ""}${change} unit${Math.abs(change) === 1 ? "" : "s"}`,
      round2(Math.abs(change) * unitPrice),
      label,
    ];
  });

  tables.purchases.rows = purchaseRows.slice(0, 200).map((purchase) => {
    const itemCount = (purchase.purchase_items ?? []).length;
    return [
      displayDate(purchase.purchase_date),
      purchase.purchase_code,
      purchase.suppliers?.supplier_name ?? "Unknown supplier",
      `${itemCount} item${itemCount === 1 ? "" : "s"}`,
      money(purchase.total_amount),
      paymentStatusLabel(purchase.payment_status),
    ];
  });

  tables.payments.rows = paymentRows.slice(0, 200).map((payment) => {
    const invoiceCodes = (payment.payment_allocations ?? [])
      .map((allocation) => allocation.invoices?.invoice_code)
      .filter(Boolean) as string[];
    return [
      displayDate(payment.payment_date),
      payment.payment_code,
      payment.customers?.full_name ?? "Walk-in Customer",
      `${methodLabel(payment.payment_method)} — ${invoiceCodes.join(", ") || "Unallocated"}`,
      money(payment.amount),
      titleCase(payment.payment_status) || "Completed",
    ];
  });

  tables.expenses.rows = expenseRows.slice(0, 200).map((expense) => [
    displayDate(expense.expense_date),
    expense.expense_code,
    expense.paid_to || "—",
    shortText(expense.description, "Expense"),
    money(expense.amount),
    titleCase(expense.expense_status) || "Paid",
  ]);

  return {
    generatedAt: new Date().toISOString(),
    range: {
      key,
      label: rangeLabel(key, window),
      from: window.from.toISOString(),
      to: window.to.toISOString(),
      fromInput: dateInput(window.from),
      toInput: dateInput(addDays(window.to, -1)),
      bucket: bucketName(key, window),
    },
    summary,
    trend,
    jobStatus: {
      total: sum(Array.from(statusCounts.values())),
      items: jobStatusItems,
    },
    topParts,
    serviceRevenue,
    tables,
  };
}

/* ---------------------- per-report reporting periods ---------------------- */

/**
 * The Reports screen exposes a Daily / Weekly / Monthly selector for the
 * dedicated report boxes. Each period reuses the range machinery above:
 * Daily = today, Weekly = the current Monday–Sunday week, Monthly = this month.
 */
export type ReportPeriod = "Daily" | "Weekly" | "Monthly";

export const REPORT_PERIODS: ReportPeriod[] = ["Daily", "Weekly", "Monthly"];

const PERIOD_TO_RANGE: Record<ReportPeriod, ReportRangeKey> = {
  Daily: "Today",
  Weekly: "This Week",
  Monthly: "This Month",
};

export function normalisePeriod(value: unknown): ReportPeriod {
  return REPORT_PERIODS.includes(value as ReportPeriod) ? (value as ReportPeriod) : "Monthly";
}

export type PeriodWindow = { range: ReportRange; window: Window; buckets: Bucket[] };

/** Resolves a Daily/Weekly/Monthly period into its window, buckets and metadata. */
export function describePeriod(period: ReportPeriod): PeriodWindow {
  const key = PERIOD_TO_RANGE[period];
  const window = resolveWindow(key);
  return {
    window,
    buckets: buildBuckets(key, window),
    range: {
      key,
      label: rangeLabel(key, window),
      from: window.from.toISOString(),
      to: window.to.toISOString(),
      fromInput: dateInput(window.from),
      toInput: dateInput(addDays(window.to, -1)),
      bucket: bucketName(key, window),
    },
  };
}

export { emptyTables, TABLE_HEADERS };
export { STATUS_META, addDays, changePct, inWindow, previousWindow, round1, round2, sum };
export type { Bucket, Window };
