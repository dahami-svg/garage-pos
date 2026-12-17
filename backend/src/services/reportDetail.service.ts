import { prisma } from "../config/prisma";
import { displayDate, money, titleCase } from "../utils/http";
import { getDailyProfitReport, toColomboDateKey } from "./dailyProfit.service";
import {
  describePeriod,
  normalisePeriod,
  previousWindow,
  changePct,
  inWindow,
  round1,
  round2,
  sum,
  STATUS_META,
  type ReportPeriod,
  type ReportRange,
} from "./report.service";

export type ReportKind =
  | "profit"
  | "daily-profit"
  | "direct-sales"
  | "repair-jobs"
  | "payments"
  | "expenses"
  | "sales-repairs"
  | "attendance";

export const REPORT_KINDS: ReportKind[] = [
  "profit",
  "daily-profit",
  "direct-sales",
  "repair-jobs",
  "payments",
  "expenses",
  "sales-repairs",
  "attendance",
];

export function normaliseKind(value: unknown): ReportKind | null {
  return REPORT_KINDS.includes(value as ReportKind) ? (value as ReportKind) : null;
}

type MetricCard = { label: string; value: number; kind: "money" | "number" | "percent"; note: string };

export type ReportSection = { title: string; headers: string[]; rows: (string | number)[][] };

export type ReportDetailPayload = {
  kind: ReportKind;
  title: string;
  description: string;
  period: ReportPeriod;
  range: ReportRange;
  cards: MetricCard[];
  trend: { labels: string[]; primary: number[]; secondary: number[]; primaryLabel: string; secondaryLabel: string };
  table: { headers: string[]; rows: (string | number)[][] };
  sections?: ReportSection[];
};

function methodLabel(method: string | null | undefined): string {
  return method ? titleCase(method) : "Cash";
}
function shortText(value: string | null | undefined, fallback: string, max = 70): string {
  const text = (value ?? "").toString().replace(/\s+/g, " ").trim();
  if (!text) return fallback;
  return text.length > max ? `${text.slice(0, max - 1)}...` : text;
}
/** Convert a Colombo-instant boundary to a UTC-midnight Date for @db.Date column filters. */
const COLOMBO_OFFSET_MS_LOCAL = 5.5 * 60 * 60 * 1000;
function utcDateOnlyFromColomboInstant(value: Date): Date {
  const shifted = new Date(value.getTime() + COLOMBO_OFFSET_MS_LOCAL);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()));
}

function invoiceStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case "PAID": return "Paid";
    case "PARTIAL": return "Partial";
    case "CANCELLED": return "Cancelled";
    case "UNPAID":
    default: return "Pending";
  }
}

const META: Record<ReportKind, { title: string; description: string }> = {
  "profit": { title: "Profit Report", description: "Revenue, expenses and net profit for the selected period." },
  "daily-profit": {
    title: "Daily Profit Report",
    description: "Spare-parts profit plus repair charges minus expenses, using Sri Lanka business dates.",
  },
  "direct-sales": { title: "Direct Sales Report", description: "Over-the-counter part sales (direct sale invoices) for the selected period." },
  "repair-jobs": { title: "Repair Job Report", description: "Repair jobs created in the selected period and their billing status." },
  "payments": { title: "Payment Report", description: "Customer payments collected in the selected period." },
  "expenses": { title: "Expenses Report", description: "Business expenses recorded in the selected period." },
  "sales-repairs": { title: "Direct Sales + Repair Job Sales Report", description: "Combined sales report: direct sales plus repair job sales for the selected period." },
  "attendance": { title: "Monthly Attendance Report", description: "Employee attendance records, working hours and status for the selected period." },
};

export async function getReportDetail(kind: ReportKind, periodInput: unknown): Promise<ReportDetailPayload> {
  const period = normalisePeriod(periodInput);
  const { range, window, buckets } = describePeriod(period);
  const previous = previousWindow(window);

  if (kind === "daily-profit") {
    const from = toColomboDateKey(window.from);
    const to = toColomboDateKey(new Date(window.to.getTime() - 1));
    const daily = await getDailyProfitReport({ from, to });
    return {
      kind, ...META[kind], period, range,
      cards: [
        { label: "Total Part Profit", value: daily.summary.totalPartProfit, kind: "money", note: "Parts sold − historical part cost" },
        { label: "Total Repair Charges", value: daily.summary.totalRepairCharges, kind: "money", note: "Labour, service and other charges" },
        { label: "Total Expenses", value: daily.summary.totalExpenses, kind: "money", note: "Expenses module only" },
        { label: "Net Daily Profit", value: daily.summary.netDailyProfit, kind: "money", note: "Part profit + charges − expenses" },
      ],
      trend: {
        labels: daily.dailyRows.map((row) => row.date),
        primary: daily.dailyRows.map((row) => row.netDailyProfit),
        secondary: daily.dailyRows.map((row) => row.partProfit),
        primaryLabel: "Net Daily Profit",
        secondaryLabel: "Part Profit",
      },
      table: {
        headers: ["Date", "Part Profit", "Repair Charges", "Expenses", "Net Profit", "Result"],
        rows: daily.dailyRows.map((row) => [
          row.date,
          row.partProfit,
          row.repairCharges,
          row.expenses,
          row.netDailyProfit,
          row.netDailyProfit >= 0 ? "Profit" : "Loss",
        ]),
      },
    };
  }

  if (kind === "profit") {
    const [invoices, expenses, prevInv, prevExp] = await Promise.all([
      prisma.invoices.findMany({ where: { invoice_date: { gte: window.from, lt: window.to }, invoice_status: { not: "CANCELLED" } }, select: { invoice_date: true, total_amount: true } }),
      prisma.expenses.findMany({ where: { expense_date: { gte: utcDateOnlyFromColomboInstant(window.from), lt: utcDateOnlyFromColomboInstant(window.to) } }, select: { expense_date: true, amount: true } }),
      prisma.invoices.aggregate({ where: { invoice_date: { gte: previous.from, lt: previous.to }, invoice_status: { not: "CANCELLED" } }, _sum: { total_amount: true } }),
      prisma.expenses.aggregate({ where: { expense_date: { gte: utcDateOnlyFromColomboInstant(previous.from), lt: utcDateOnlyFromColomboInstant(previous.to) } }, _sum: { amount: true } }),
    ]);
    const revenue = round2(sum(invoices.map((i) => money(i.total_amount))));
    const expenseTotal = round2(sum(expenses.map((e) => money(e.amount))));
    const profit = round2(revenue - expenseTotal);
    const margin = revenue > 0 ? round1((profit / revenue) * 100) : 0;
    const prevRevenue = round2(money(prevInv._sum.total_amount));
    const prevProfit = round2(prevRevenue - money(prevExp._sum.amount));
    const labels = buckets.map((b) => b.label);
    const revenueTrend = buckets.map((b) => round2(sum(invoices.filter((i) => inWindow(i.invoice_date, b.start, b.end)).map((i) => money(i.total_amount)))));
    const expenseTrend = buckets.map((b) => round2(sum(expenses.filter((e) => inWindow(e.expense_date, b.start, b.end)).map((e) => money(e.amount)))));
    const rows = buckets.map((b, i) => {
      const rev = revenueTrend[i]; const exp = expenseTrend[i]; const p = round2(rev - exp);
      return [b.label, rev, exp, p, rev > 0 ? `${round1((p / rev) * 100)}%` : "0%", p >= 0 ? "Profit" : "Loss"] as (string|number)[];
    }).filter((r) => (r[1] as number) !== 0 || (r[2] as number) !== 0);
    return {
      kind, ...META[kind], period, range,
      cards: [
        { label: "Total Revenue", value: revenue, kind: "money", note: pctNote(changePct(revenue, prevRevenue)) },
        { label: "Total Expenses", value: expenseTotal, kind: "money", note: pctNote(changePct(expenseTotal, round2(money(prevExp._sum.amount)))) },
        { label: "Net Profit", value: profit, kind: "money", note: pctNote(changePct(profit, prevProfit)) },
        { label: "Profit Margin", value: margin, kind: "percent", note: revenue > 0 ? "Of total revenue" : "No revenue in period" },
      ],
      trend: { labels, primary: revenueTrend, secondary: expenseTrend, primaryLabel: "Revenue", secondaryLabel: "Expenses" },
      table: { headers: ["Period", "Revenue", "Expenses", "Net Profit", "Margin", "Result"], rows },
    };
  }

  if (kind === "direct-sales") {
    const [rows, prev] = await Promise.all([
      prisma.invoices.findMany({
        where: { invoice_type: "Direct Sale", invoice_date: { gte: window.from, lt: window.to }, invoice_status: { not: "CANCELLED" } },
        select: { invoice_code: true, invoice_date: true, total_amount: true, paid_amount: true, balance_amount: true, invoice_status: true, customers: { select: { full_name: true } }, invoice_items: { select: { quantity: true } } },
        orderBy: { invoice_date: "desc" },
      }),
      prisma.invoices.aggregate({ where: { invoice_type: "Direct Sale", invoice_date: { gte: previous.from, lt: previous.to }, invoice_status: { not: "CANCELLED" } }, _sum: { total_amount: true }, _count: { _all: true } }),
    ]);
    const total = round2(sum(rows.map((r) => money(r.total_amount))));
    const itemsSold = sum(rows.flatMap((r) => (r.invoice_items ?? []).map((i) => Number(i.quantity ?? 0))));
    const prevTotal = round2(money(prev._sum.total_amount));
    const labels = buckets.map((b) => b.label);
    const trend = buckets.map((b) => round2(sum(rows.filter((r) => inWindow(r.invoice_date, b.start, b.end)).map((r) => money(r.total_amount)))));
    return {
      kind, ...META[kind], period, range,
      cards: [
        { label: "Direct Sales Total", value: total, kind: "money", note: pctNote(changePct(total, prevTotal)) },
        { label: "Sales Count", value: rows.length, kind: "number", note: `${prev._count._all ?? 0} in previous period` },
        { label: "Items Sold", value: itemsSold, kind: "number", note: "Units across direct sales" },
        { label: "Average Sale", value: rows.length ? round2(total / rows.length) : 0, kind: "money", note: "Per direct sale" },
      ],
      trend: { labels, primary: trend, secondary: labels.map(() => 0), primaryLabel: "Sales", secondaryLabel: "" },
      table: {
        headers: ["Date", "Invoice ID", "Customer", "Description", "Amount", "Status"],
        rows: rows.map((r) => [displayDate(r.invoice_date), r.invoice_code, r.customers?.full_name ?? "Walk-in Customer", "Direct Sale", money(r.total_amount), invoiceStatusLabel(r.invoice_status)]),
      },
    };
  }

  if (kind === "repair-jobs") {
    const [rows, prev] = await Promise.all([
      prisma.repair_jobs.findMany({
        where: { created_at: { gte: window.from, lt: window.to } },
        select: { job_code: true, job_status: true, complaint: true, description: true, vehicle_number: true, estimated_cost: true, created_at: true, customers: { select: { full_name: true } }, invoices: { select: { total_amount: true } }, repair_job_parts: { select: { subtotal: true, stock_status: true } }, repair_job_labour: { select: { subtotal: true } } },
        orderBy: { created_at: "desc" },
      }),
      prisma.repair_jobs.count({ where: { created_at: { gte: previous.from, lt: previous.to } } }),
    ]);
    const totalValue = round2(sum(rows.map((job) => jobAmount(job))));
    const completed = rows.filter((j) => ["COMPLETED", "DELIVERED"].includes(String(j.job_status))).length;
    const labels = buckets.map((b) => b.label);
    const trend = buckets.map((b) => rows.filter((r) => inWindow(r.created_at, b.start, b.end)).length);
    return {
      kind, ...META[kind], period, range,
      cards: [
        { label: "Total Jobs", value: rows.length, kind: "number", note: pctNote(changePct(rows.length, prev)) },
        { label: "Completed / Delivered", value: completed, kind: "number", note: `Of ${rows.length} jobs in period` },
        { label: "Job Value", value: totalValue, kind: "money", note: "Invoiced or estimated value" },
        { label: "Average Job Value", value: rows.length ? round2(totalValue / rows.length) : 0, kind: "money", note: "Per job" },
      ],
      trend: { labels, primary: trend, secondary: labels.map(() => 0), primaryLabel: "Jobs", secondaryLabel: "" },
      table: {
        headers: ["Date", "Job ID", "Customer", "Description", "Amount", "Status"],
        rows: rows.map((job) => [displayDate(job.created_at), job.job_code, job.customers?.full_name ?? "Walk-in Customer", shortText(job.complaint ?? job.description, `Repair job for ${job.vehicle_number}`), round2(jobAmount(job)), STATUS_META[String(job.job_status)]?.label ?? titleCase(job.job_status)]),
      },
    };
  }

  if (kind === "payments") {
    const [rows, prev] = await Promise.all([
      prisma.payments.findMany({
        where: { payment_date: { gte: window.from, lt: window.to } },
        select: { payment_code: true, payment_date: true, amount: true, payment_method: true, payment_status: true, customers: { select: { full_name: true } }, payment_allocations: { select: { invoices: { select: { invoice_code: true } } } } },
        orderBy: { payment_date: "desc" },
      }),
      prisma.payments.aggregate({ where: { payment_date: { gte: previous.from, lt: previous.to } }, _sum: { amount: true } }),
    ]);
    const total = round2(sum(rows.map((r) => money(r.amount))));
    const prevTotal = round2(money(prev._sum.amount));
    const labels = buckets.map((b) => b.label);
    const trend = buckets.map((b) => round2(sum(rows.filter((r) => inWindow(r.payment_date, b.start, b.end)).map((r) => money(r.amount)))));
    return {
      kind, ...META[kind], period, range,
      cards: [
        { label: "Payments Received", value: total, kind: "money", note: pctNote(changePct(total, prevTotal)) },
        { label: "Payment Count", value: rows.length, kind: "number", note: "Transactions in period" },
        { label: "Average Payment", value: rows.length ? round2(total / rows.length) : 0, kind: "money", note: "Per transaction" },
        { label: "Cash Payments", value: rows.filter((r) => String(r.payment_method) === "CASH").length, kind: "number", note: mixNote(rows) },
      ],
      trend: { labels, primary: trend, secondary: labels.map(() => 0), primaryLabel: "Payments", secondaryLabel: "" },
      table: {
        headers: ["Date", "Payment ID", "Customer", "Description", "Amount", "Status"],
        rows: rows.map((p) => { const invCodes = (p.payment_allocations ?? []).map((a) => a.invoices?.invoice_code).filter(Boolean) as string[]; return [displayDate(p.payment_date), p.payment_code, p.customers?.full_name ?? "Walk-in Customer", `${methodLabel(p.payment_method)} - ${invCodes.join(", ") || "Unallocated"}`, money(p.amount), titleCase(p.payment_status) || "Completed"]; }),
      },
    };
  }

  if (kind === "sales-repairs") {
    const [directSales, repairSales, prevDirect, prevRepair] = await Promise.all([
      prisma.invoices.findMany({
        where: { invoice_type: "Direct Sale", invoice_date: { gte: window.from, lt: window.to }, invoice_status: { not: "CANCELLED" } },
        select: { invoice_code: true, invoice_date: true, total_amount: true, invoice_status: true, customers: { select: { full_name: true } } },
        orderBy: { invoice_date: "desc" },
      }),
      prisma.invoices.findMany({
        where: { invoice_type: "Repair Invoice", invoice_date: { gte: window.from, lt: window.to }, invoice_status: { not: "CANCELLED" } },
        select: { invoice_code: true, invoice_date: true, total_amount: true, invoice_status: true, customers: { select: { full_name: true } }, repair_jobs: { select: { job_code: true } } },
        orderBy: { invoice_date: "desc" },
      }),
      prisma.invoices.aggregate({ where: { invoice_type: "Direct Sale", invoice_date: { gte: previous.from, lt: previous.to }, invoice_status: { not: "CANCELLED" } }, _sum: { total_amount: true } }),
      prisma.invoices.aggregate({ where: { invoice_type: "Repair Invoice", invoice_date: { gte: previous.from, lt: previous.to }, invoice_status: { not: "CANCELLED" } }, _sum: { total_amount: true } }),
    ]);

    const directTotal = round2(sum(directSales.map((r) => money(r.total_amount))));
    const repairTotal = round2(sum(repairSales.map((r) => money(r.total_amount))));
    const grandTotal = round2(directTotal + repairTotal);

    const labels = buckets.map((b) => b.label);
    const directTrend = buckets.map((b) => round2(sum(directSales.filter((r) => inWindow(r.invoice_date, b.start, b.end)).map((r) => money(r.total_amount)))));
    const repairTrend = buckets.map((b) => round2(sum(repairSales.filter((r) => inWindow(r.invoice_date, b.start, b.end)).map((r) => money(r.total_amount)))));

    const directRows = directSales.map((r) => [displayDate(r.invoice_date), r.invoice_code, r.customers?.full_name ?? "Walk-in Customer", "Direct Sale", money(r.total_amount), invoiceStatusLabel(r.invoice_status)] as (string|number)[]);
    const repairRows = repairSales.map((r) => [displayDate(r.invoice_date), r.invoice_code, r.customers?.full_name ?? "Walk-in Customer", `Repair Job Sale${r.repair_jobs?.job_code ? ` (${r.repair_jobs.job_code})` : ""}`, money(r.total_amount), invoiceStatusLabel(r.invoice_status)] as (string|number)[]);

    return {
      kind, ...META[kind], period, range,
      cards: [
        { label: "Direct Sales", value: directTotal, kind: "money", note: `${directSales.length} direct sale(s)` },
        { label: "Repair Job Sales", value: repairTotal, kind: "money", note: `${repairSales.length} repair job sale(s)` },
        { label: "Total Sales (Direct + Repair)", value: grandTotal, kind: "money", note: `Direct sales + repair job sales = ${grandTotal.toLocaleString("en-LK")}` },
        { label: "Total Records", value: directSales.length + repairSales.length, kind: "number", note: pctNote(changePct(grandTotal, round2(money(prevDirect._sum.total_amount) + money(prevRepair._sum.total_amount)))) },
      ],
      trend: { labels, primary: directTrend, secondary: repairTrend, primaryLabel: "Direct Sales", secondaryLabel: "Repair Job Sales" },
      table: { headers: ["Date", "Invoice ID", "Customer", "Description", "Amount", "Status"], rows: [...directRows, ...repairRows] },
      sections: [
        { title: "Direct Sales", headers: ["Date", "Invoice ID", "Customer", "Description", "Amount", "Status"], rows: directRows },
        { title: "Repair Job Sales", headers: ["Date", "Invoice ID", "Customer", "Description", "Amount", "Status"], rows: repairRows },
      ],
    };
  }

  if (kind === "attendance") {
    const [rows, prevRows] = await Promise.all([
      prisma.attendances.findMany({
        where: { attendance_date: { gte: window.from, lt: window.to } },
        select: {
          attendance_code: true,
          employee_name: true,
          attendance_date: true,
          time_in: true,
          time_out: true,
          remarks: true,
        },
        orderBy: [{ attendance_date: "desc" }, { time_in: "desc" }],
      }),
      prisma.attendances.findMany({
        where: { attendance_date: { gte: previous.from, lt: previous.to } },
        select: { time_in: true, time_out: true },
      }),
    ]);

    const toHours = (tin: Date | null, tout: Date | null) => {
      if (!tin || !tout) return 0;
      const diff = (new Date(tout).getTime() - new Date(tin).getTime()) / 36e5;
      return diff > 0 ? round2(diff) : 0;
    };
    const statusOf = (tin: Date | null, tout: Date | null) => (tin && tout ? "Present" : tin ? "Incomplete" : "Absent");

    const present = rows.filter((r) => r.time_in && r.time_out).length;
    const incomplete = rows.filter((r) => r.time_in && !r.time_out).length;
    const totalHours = round2(sum(rows.map((r) => toHours(r.time_in, r.time_out))));
    const prevPresent = prevRows.filter((r) => r.time_in && r.time_out).length;

    const labels = buckets.map((b) => b.label);
    const presentTrend = buckets.map((b) => rows.filter((r) => inWindow(r.attendance_date, b.start, b.end) && r.time_in && r.time_out).length);
    const hoursTrend = buckets.map((b) => round2(sum(rows.filter((r) => inWindow(r.attendance_date, b.start, b.end)).map((r) => toHours(r.time_in, r.time_out)))));

    return {
      kind, ...META[kind], period, range,
      cards: [
        { label: "Present Records", value: present, kind: "number", note: pctNote(changePct(present, prevPresent)) },
        { label: "Incomplete Records", value: incomplete, kind: "number", note: "Time in without time out" },
        { label: "Total Working Hours", value: totalHours, kind: "number", note: "Hours (present records)" },
        { label: "Attendance Records", value: rows.length, kind: "number", note: "Total records in period" },
      ],
      trend: { labels, primary: presentTrend, secondary: hoursTrend, primaryLabel: "Present", secondaryLabel: "Hours" },
      table: {
        headers: ["Date", "Attendance ID", "Employee", "Time In / Out", "Hours", "Status"],
        rows: rows.map((r) => {
          const tin = r.time_in ? new Date(r.time_in).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Colombo" }) : "-";
          const tout = r.time_out ? new Date(r.time_out).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Colombo" }) : "-";
          const hrs = toHours(r.time_in, r.time_out);
          return [displayDate(r.attendance_date), r.attendance_code, r.employee_name, `${tin} - ${tout}`, hrs, statusOf(r.time_in, r.time_out)] as (string|number)[];
        }),
      },
    };
  }

  // expenses
  const [rows, prev] = await Promise.all([
    prisma.expenses.findMany({ where: { expense_date: { gte: window.from, lt: window.to } }, select: { expense_code: true, expense_date: true, description: true, amount: true, paid_to: true, expense_status: true }, orderBy: { expense_date: "desc" } }),
    prisma.expenses.aggregate({ where: { expense_date: { gte: previous.from, lt: previous.to } }, _sum: { amount: true } }),
  ]);
  const total = round2(sum(rows.map((r) => money(r.amount))));
  const prevTotal = round2(money(prev._sum.amount));
  const labels = buckets.map((b) => b.label);
  const trend = buckets.map((b) => round2(sum(rows.filter((r) => inWindow(r.expense_date, b.start, b.end)).map((r) => money(r.amount)))));
  return {
    kind, ...META[kind], period, range,
    cards: [
      { label: "Total Expenses", value: total, kind: "money", note: pctNote(changePct(total, prevTotal)) },
      { label: "Expense Count", value: rows.length, kind: "number", note: "Records in period" },
      { label: "Average Expense", value: rows.length ? round2(total / rows.length) : 0, kind: "money", note: "Per record" },
      { label: "Largest Expense", value: rows.length ? Math.max(...rows.map((r) => money(r.amount))) : 0, kind: "money", note: "Single highest record" },
    ],
    trend: { labels, primary: trend, secondary: labels.map(() => 0), primaryLabel: "Expenses", secondaryLabel: "" },
    table: {
      headers: ["Date", "Expense ID", "Paid To", "Description", "Amount", "Status"],
      rows: rows.map((e) => [displayDate(e.expense_date), e.expense_code, e.paid_to || "-", shortText(e.description, "Expense"), money(e.amount), titleCase(e.expense_status) || "Paid"]),
    },
  };
}

function pctNote(pct: number | null): string {
  if (pct === null) return "No previous-period data";
  const dir = pct >= 0 ? "above" : "below";
  return `${Math.abs(pct)}% ${dir} previous period`;
}

function jobAmount(job: any): number {
  const invoiceTotal = sum((job.invoices ?? []).map((invoice: any) => money(invoice.total_amount)));
  const partsTotal = sum((job.repair_job_parts ?? []).filter((p: any) => p.stock_status !== "RETURNED").map((p: any) => money(p.subtotal)));
  const labourTotal = sum((job.repair_job_labour ?? []).map((l: any) => money(l.subtotal)));
  const estimated = money(job.estimated_cost);
  return invoiceTotal > 0 ? invoiceTotal : estimated > 0 ? estimated : partsTotal + labourTotal;
}

function mixNote(rows: any[]): string {
  const cash = rows.filter((r) => String(r.payment_method) === "CASH").length;
  return `${cash} cash, ${rows.length - cash} non-cash`;
}

export type ReportHubCard = {
  kind: ReportKind;
  title: string;
  description: string;
  primary: { label: string; value: number; kind: "money" | "number" | "percent" };
  secondary: { label: string; value: number; kind: "money" | "number" | "percent" };
};

export async function getReportHub(periodInput: unknown): Promise<{ period: ReportPeriod; range: ReportRange; cards: ReportHubCard[] }> {
  const period = normalisePeriod(periodInput);
  const { range } = describePeriod(period);
  const kinds: ReportKind[] = ["profit", "daily-profit", "direct-sales", "repair-jobs", "sales-repairs", "payments", "expenses", "attendance"];
  const details = await Promise.all(kinds.map((k) => getReportDetail(k, period)));
  const cards: ReportHubCard[] = details.map((d) => ({
    kind: d.kind,
    title: d.title,
    description: d.description,
    primary: { label: d.cards[0].label, value: d.cards[0].value, kind: d.cards[0].kind },
    secondary: { label: d.cards[1].label, value: d.cards[1].value, kind: d.cards[1].kind },
  }));
  return { period, range, cards };
}
