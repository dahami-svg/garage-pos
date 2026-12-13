import { prisma } from "../config/prisma";
import { computeInvoiceStatus } from "./repairInvoice.service";
import { dateInput, displayDate, displayDateTime, isoString, money } from "../utils/http";

type Tx = any;

const PAYMENT_METHODS = ["CASH", "CARD", "BANK_TRANSFER", "CHEQUE", "OTHER"] as const;
type PaymentMethod = (typeof PAYMENT_METHODS)[number];

const paymentInclude = {
  customers: true,
  users: { select: { full_name: true } },
  payment_allocations: {
    include: { invoices: { include: { customers: true } } },
    orderBy: { id: "asc" as const },
  },
} as const;

const invoiceGapInclude = {
  customers: true,
  payment_allocations: { select: { allocated_amount: true } },
} as const;

const SRI_LANKA_TIME_ZONE = "Asia/Colombo";

function round2(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Sri Lanka calendar date (`YYYY-MM-DD`) for a stored timestamp. */
function sriLankaDateKey(value: Date | string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: SRI_LANKA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

function todayInSriLanka(): string {
  return sriLankaDateKey(new Date());
}

/** Parses a date-only value into a stable UTC midnight date (avoids UTC offsets). */
function parseDateOnly(value: unknown): Date | null {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (match) {
    return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  }
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function normalizePaymentMethod(value: unknown): PaymentMethod {
  const raw = String(value ?? "CASH")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
  if (raw === "BANK" || raw === "BANKTRANSFER") return "BANK_TRANSFER";
  return (PAYMENT_METHODS as readonly string[]).includes(raw) ? (raw as PaymentMethod) : "CASH";
}

function paymentMethodCode(value: unknown): PaymentMethod {
  const raw = String(value ?? "CASH")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
  if (raw === "BANK" || raw === "BANKTRANSFER") return "BANK_TRANSFER";
  if ((PAYMENT_METHODS as readonly string[]).includes(raw)) return raw as PaymentMethod;
  throw new Error("Payment method must be Cash, Card, Bank Transfer, Cheque or Other.");
}

export function paymentMethodLabel(value: string | null | undefined): string {
  switch (String(value ?? "").toUpperCase()) {
    case "CARD":
      return "Card";
    case "BANK_TRANSFER":
      return "Bank Transfer";
    case "CHEQUE":
      return "Cheque";
    case "OTHER":
      return "Other";
    case "CASH":
    default:
      return "Cash";
  }
}

export function paymentStatusLabel(value: string | null | undefined): string {
  switch (String(value ?? "").toUpperCase()) {
    case "PENDING":
      return "Pending";
    case "REVERSED":
      return "Reversed";
    case "COMPLETED":
    default:
      return "Completed";
  }
}

function invoiceStatusLabel(value: string | null | undefined): string {
  switch (String(value ?? "").toUpperCase()) {
    case "PAID":
      return "Paid";
    case "PARTIAL":
      return "Partially Paid";
    case "CANCELLED":
      return "Cancelled";
    case "UNPAID":
    default:
      return "Unpaid";
  }
}

/** Distinguishes counter/direct sales from repair billing in the register. */
function invoiceTypeLabel(row: any): string {
  if (!row) return "";
  if (row.sale_id || String(row.invoice_type ?? "").toLowerCase() === "direct sale") {
    return "Direct Sale";
  }
  if (row.repair_job_id || String(row.invoice_type ?? "").toLowerCase().includes("repair")) {
    return "Repair Invoice";
  }
  return row.invoice_type ? String(row.invoice_type) : "Invoice";
}

function paymentTypeLabel(code: string): string {
  return code === "FULL" ? "Full Payment" : "Partial Payment";
}

/**
 * A receipt is "full" when the amount received covers the whole invoice, and
 * "partial" when it only covers part of it. Good enough to surface cashier
 * installments alongside direct sales.
 */
function resolvePaymentType(
  invoice: any,
  allocations: any[],
): { prefix: "FULL" | "PARTIAL"; amount: number } {
  if (!invoice || !allocations.length) {
    return { prefix: "PARTIAL", amount: 0 };
  }
  const amount = money(allocations.reduce((sum, row) => sum + money(row.allocated_amount), 0));
  const total = money(invoice.total_amount);
  return { prefix: amount + 0.001 >= total ? "FULL" : "PARTIAL", amount };
}

function mapInvoice(row: any) {
  if (!row) return null;
  const total = money(row.total_amount);
  const paid = money(row.paid_amount);
  return {
    numericId: row.id.toString(),
    id: row.invoice_code,
    code: row.invoice_code,
    customerId: row.customer_id.toString(),
    customer: row.customers?.full_name ?? "Walk-in Customer",
    phone: row.customers?.phone ?? "",
    vehicle: row.vehicle_number ?? "",
    date: displayDate(row.invoice_date),
    dateInput: dateInput(row.invoice_date),
    dueDate: row.due_date ? dateInput(row.due_date) : "",
    total,
    paid,
    balance: money(row.balance_amount),
    status: row.invoice_status,
    statusLabel: invoiceStatusLabel(row.invoice_status),
    type: invoiceTypeLabel(row),
    typeLabel: invoiceTypeLabel(row),
  };
}

/**
 * Mapping for a payment row. The first allocation is treated as the primary
 * invoice; every allocation is still returned so multi-invoice receipts show
 * their full breakdown.
 */
function mapPayment(row: any) {
  const allocations = row.payment_allocations ?? [];
  const primary = allocations[0]?.invoices ?? null;
  const { prefix } = resolvePaymentType(primary, allocations);
  return {
    numericId: row.id.toString(),
    id: row.payment_code,
    date: displayDate(row.payment_date),
    dateInput: dateInput(row.payment_date),
    dateTime: displayDateTime(row.payment_date),
    createdAt: isoString(row.payment_date),
    customerId: row.customer_id.toString(),
    customer: row.customers?.full_name ?? "Walk-in Customer",
    phone: row.customers?.phone ?? "",
    method: row.payment_method,
    methodLabel: paymentMethodLabel(row.payment_method),
    amount: money(row.amount),
    reference: row.reference_number ?? "",
    status: row.payment_status,
    statusLabel: paymentStatusLabel(row.payment_status),
    notes: row.notes ?? "",
    receivedBy: row.users?.full_name ?? "",
    paymentType: prefix,
    paymentTypeLabel: paymentTypeLabel(prefix),
    invoiceId: primary ? primary.id.toString() : "",
    invoice: primary?.invoice_code ?? "",
    invoiceType: primary ? invoiceTypeLabel(primary) : "",
    invoiceTotal: money(primary?.total_amount),
    invoicePaid: money(primary?.paid_amount),
    invoiceBalance: money(primary?.balance_amount),
    invoiceStatus: primary?.invoice_status ?? "",
    invoiceStatusLabel: primary ? invoiceStatusLabel(primary.invoice_status) : "",
    invoices: allocations
      .map((allocation: any) => {
        const invoice = mapInvoice(allocation.invoices);
        return invoice ? { ...invoice, allocatedAmount: money(allocation.allocated_amount) } : null;
      })
      .filter(Boolean),
  };
}

/**
 * Builds a payment-shaped row for paid amounts stored directly on an invoice
 * (for example a direct sale settled at the counter) that have no matching
 * `payments` row. This keeps legacy/counter receipts visible in the register
 * without double counting anything already present in payment_allocations.
 */
function mapInvoiceGapPayment(invoice: any, amount: number) {
  const total = money(invoice.total_amount);
  const paid = money(invoice.paid_amount);
  const balance = money(invoice.balance_amount);
  const method = normalizePaymentMethod(invoice.payment_method ?? "CASH");
  const type = invoiceTypeLabel(invoice);
  const prefix: "FULL" | "PARTIAL" = amount + 0.001 >= total ? "FULL" : "PARTIAL";
  const receivedAt = invoice.invoice_date ?? new Date();

  return {
    numericId: `invoice-${invoice.id}`,
    id: invoice.invoice_code,
    date: displayDate(receivedAt),
    dateInput: dateInput(receivedAt),
    dateTime: displayDateTime(receivedAt),
    createdAt: isoString(receivedAt),
    customerId: invoice.customer_id.toString(),
    customer: invoice.customers?.full_name ?? "Walk-in Customer",
    phone: invoice.customers?.phone ?? "",
    method,
    methodLabel: paymentMethodLabel(method),
    amount: round2(amount),
    reference: invoice.invoice_code,
    status: "COMPLETED",
    statusLabel: "Completed",
    notes:
      type === "Direct Sale"
        ? "Payment collected with the direct sale invoice."
        : "Payment recorded with the invoice.",
    receivedBy: "",
    paymentType: prefix,
    paymentTypeLabel: paymentTypeLabel(prefix),
    invoiceId: invoice.id.toString(),
    invoice: invoice.invoice_code,
    invoiceType: type,
    invoiceTotal: total,
    invoicePaid: paid,
    invoiceBalance: balance,
    invoiceStatus: invoice.invoice_status,
    invoiceStatusLabel: invoiceStatusLabel(invoice.invoice_status),
    invoices: [
      {
        ...mapInvoice(invoice),
        allocatedAmount: round2(amount),
      },
    ],
    isSynthetic: true,
    source: "INVOICE",
  };
}

/** Counter sales without a customer never get an invoice, so surface their paid amount too. */
function mapSaleGapPayment(sale: any) {
  const total = money(sale.total_amount);
  const paid = money(sale.paid_amount);
  const balance = money(sale.balance_amount);
  const method: PaymentMethod = "CASH";
  const prefix: "FULL" | "PARTIAL" = paid + 0.001 >= total ? "FULL" : "PARTIAL";
  const receivedAt = sale.sale_date ?? new Date();

  return {
    numericId: `sale-${sale.id}`,
    id: sale.sale_code,
    date: displayDate(receivedAt),
    dateInput: dateInput(receivedAt),
    dateTime: displayDateTime(receivedAt),
    createdAt: isoString(receivedAt),
    customerId: sale.customer_id ? sale.customer_id.toString() : "",
    customer: sale.customers?.full_name ?? "Walk-in Customer",
    phone: sale.customers?.phone ?? "",
    method,
    methodLabel: paymentMethodLabel(method),
    amount: round2(paid),
    reference: sale.sale_code,
    status: "COMPLETED",
    statusLabel: "Completed",
    notes: "Payment collected with a walk-in direct sale.",
    receivedBy: "",
    paymentType: prefix,
    paymentTypeLabel: paymentTypeLabel(prefix),
    invoiceId: "",
    invoice: "",
    invoiceType: "Direct Sale",
    invoiceTotal: total,
    invoicePaid: paid,
    invoiceBalance: balance,
    invoiceStatus: balance <= 0 ? "PAID" : paid > 0 ? "PARTIAL" : "UNPAID",
    invoiceStatusLabel: balance <= 0 ? "Paid" : paid > 0 ? "Partially Paid" : "Unpaid",
    invoices: [],
    isSynthetic: true,
    source: "SALE",
  };
}

function sortPayments(a: any, b: any) {
  const byDate = String(b.dateInput).localeCompare(String(a.dateInput));
  if (byDate !== 0) return byDate;
  return String(b.numericId).localeCompare(String(a.numericId), undefined, { numeric: true });
}

/**
 * Loads real payment rows plus paid amounts that only exist on invoices/sales.
 * This is the single source of truth for the register and its summary cards.
 */
async function loadEffectivePayments() {
  const [paymentRows, invoiceRows, saleRows] = await Promise.all([
    prisma.payments.findMany({
      include: paymentInclude,
      orderBy: [{ payment_date: "desc" }, { id: "desc" }],
    }),
    prisma.invoices.findMany({ include: invoiceGapInclude }),
    prisma.sales.findMany({
      where: { paid_amount: { gt: 0 }, customer_id: null, invoices: { none: {} } },
      include: { customers: true },
    }),
  ]);

  const invoiceGaps = invoiceRows
    .filter((invoice) => String(invoice.invoice_status ?? "").toUpperCase() !== "CANCELLED")
    .flatMap((invoice) => {
      const paid = money(invoice.paid_amount);
      if (paid <= 0) return [];
      const allocated = (invoice.payment_allocations ?? []).reduce(
        (sum, allocation) => sum + money(allocation.allocated_amount),
        0,
      );
      const gap = round2(paid - allocated);
      return gap > 0.009 ? [mapInvoiceGapPayment(invoice, gap)] : [];
    });

  const saleGaps = saleRows
    .filter((sale) => String(sale.sale_status ?? "").toUpperCase() !== "CANCELLED")
    .flatMap((sale) => {
      const paid = money(sale.paid_amount);
      return paid > 0 ? [mapSaleGapPayment(sale)] : [];
    });

  return [...paymentRows.map(mapPayment), ...invoiceGaps, ...saleGaps].sort(sortPayments);
}

export async function listPayments() {
  return loadEffectivePayments();
}

export async function getPaymentById(id: bigint) {
  const row = await prisma.payments.findUnique({ where: { id }, include: paymentInclude });
  return row ? mapPayment(row) : null;
}

/** Invoices that still carry an outstanding balance and can receive a payment. */
export async function listOutstandingInvoices() {
  const rows = await prisma.invoices.findMany({
    where: {
      invoice_status: { in: ["UNPAID", "PARTIAL"] },
      balance_amount: { gt: 0 },
    },
    include: { customers: true },
    orderBy: [{ invoice_date: "desc" }, { id: "desc" }],
  });
  return rows
    .map(mapInvoice)
    .filter((invoice): invoice is NonNullable<typeof invoice> => Boolean(invoice));
}

export async function getPaymentsSummary() {
  const payments = await loadEffectivePayments();
  const invoiceRows = await prisma.invoices.findMany({
    select: { balance_amount: true, invoice_status: true },
  });

  const today = todayInSriLanka();
  const month = today.slice(0, 7);
  const activeInvoices = invoiceRows.filter(
    (row) => String(row.invoice_status ?? "").toUpperCase() !== "CANCELLED",
  );

  let totalReceived = 0;
  let allTimeReceived = 0;
  let monthPaymentCount = 0;
  let todayCollections = 0;
  let todayCount = 0;
  let directSaleAmount = 0;
  let directSaleCount = 0;
  let partialPaymentCount = 0;

  const methodTotals = new Map<string, { amount: number; count: number }>(
    PAYMENT_METHODS.map((method) => [method, { amount: 0, count: 0 }]),
  );

  for (const payment of payments) {
    if (String(payment.status ?? "").toUpperCase() !== "COMPLETED") continue;
    const key = payment.dateInput;
    const amount = money(payment.amount);
    const bucket = methodTotals.get(String(payment.method)) ?? { amount: 0, count: 0 };
    bucket.amount += amount;
    bucket.count += 1;
    methodTotals.set(String(payment.method), bucket);

    allTimeReceived += amount;
    if (key.startsWith(month)) {
      totalReceived += amount;
      monthPaymentCount += 1;
    }
    if (key === today) {
      todayCollections += amount;
      todayCount += 1;
    }
    if (payment.invoiceType === "Direct Sale") {
      directSaleAmount += amount;
      directSaleCount += 1;
    }
    if (payment.paymentType !== "FULL") partialPaymentCount += 1;
  }

  const outstandingInvoices = activeInvoices.filter((row) => money(row.balance_amount) > 0);
  const partialInvoices = activeInvoices.filter(
    (row) =>
      String(row.invoice_status).toUpperCase() === "PARTIAL" && money(row.balance_amount) > 0,
  );

  return {
    totalReceived: round2(totalReceived),
    allTimeReceived: round2(allTimeReceived),
    monthPaymentCount,
    outstandingAmount: round2(
      outstandingInvoices.reduce((sum, row) => sum + money(row.balance_amount), 0),
    ),
    outstandingInvoiceCount: outstandingInvoices.length,
    partialInvoiceCount: partialInvoices.length,
    unpaidInvoiceCount: outstandingInvoices.length - partialInvoices.length,
    todayCollections: round2(todayCollections),
    todayCount,
    totalPayments: payments.length,
    directSaleAmount: round2(directSaleAmount),
    directSaleCount,
    partialPaymentCount,
    methods: PAYMENT_METHODS.map((method) => {
      const bucket = methodTotals.get(method) ?? { amount: 0, count: 0 };
      return {
        method,
        label: paymentMethodLabel(method),
        amount: round2(bucket.amount),
        count: bucket.count,
      };
    }),
  };
}

async function nextPaymentCode(tx: Tx): Promise<string> {
  const max = await tx.payments.aggregate({ _max: { id: true } });
  let n = Number(max?._max?.id ?? 0) + 1;
  for (;;) {
    const code = `PAY-${String(n).padStart(4, "0")}`;
    const existing = await tx.payments.findUnique({ where: { payment_code: code } });
    if (!existing) return code;
    n += 1;
  }
}

/**
 * Records a customer payment against an outstanding invoice. The payment row,
 * its allocation and the invoice paid/balance/status are updated atomically so
 * the Payments register and the invoice ledger can never drift apart.
 */
export async function recordCustomerPayment(input: any, userId?: bigint | null) {
  const rawInvoiceId = String(input.invoiceId ?? input.invoiceNumericId ?? "").trim();
  if (!rawInvoiceId) throw new Error("A valid invoice is required.");
  let invoiceId: bigint;
  try {
    invoiceId = BigInt(rawInvoiceId);
  } catch {
    throw new Error("A valid invoice is required.");
  }
  if (invoiceId <= 0n) throw new Error("A valid invoice is required.");

  const method = paymentMethodCode(input.method ?? input.paymentMethod);
  const paymentDate = parseDateOnly(input.date) ?? new Date();
  const reference = String(input.reference ?? "").trim() || null;
  const notes = String(input.notes ?? "").trim() || null;

  const paymentId = await prisma.$transaction(async (tx) => {
    // Serialise payments against the same invoice so two cashiers cannot
    // overpay it concurrently.
    await tx.$queryRaw`SELECT id FROM invoices WHERE id = ${invoiceId} FOR UPDATE`;
    const invoice = await tx.invoices.findUnique({ where: { id: invoiceId } });
    if (!invoice) throw new Error("Invoice not found.");
    if (invoice.invoice_status === "CANCELLED") {
      throw new Error("Cancelled invoices cannot receive payments.");
    }

    const total = round2(money(invoice.total_amount));
    const paid = round2(money(invoice.paid_amount));
    const balance = round2(Math.max(0, total - paid));
    if (balance <= 0) throw new Error("This invoice is already fully paid.");

    const rawAmount =
      input.amount === undefined || input.amount === null || input.amount === ""
        ? balance
        : Number(input.amount);
    const amount = round2(rawAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error("Payment amount must be greater than zero.");
    }
    if (amount > balance) {
      throw new Error(`Payment exceeds the outstanding balance (${balance.toFixed(2)}).`);
    }

    const code = await nextPaymentCode(tx);
    const payment = await tx.payments.create({
      data: {
        payment_code: code,
        customer_id: invoice.customer_id,
        payment_date: paymentDate,
        amount,
        payment_method: method as any,
        payment_status: "COMPLETED",
        reference_number: reference,
        notes,
        received_by: userId ?? null,
      },
    });

    await tx.payment_allocations.create({
      data: {
        payment_id: payment.id,
        invoice_id: invoiceId,
        allocated_amount: amount,
      },
    });

    const newPaid = round2(paid + amount);
    const newBalance = round2(Math.max(0, total - newPaid));
    const status = computeInvoiceStatus(total, newPaid, invoice.invoice_status);

    await tx.invoices.update({
      where: { id: invoiceId },
      data: {
        paid_amount: newPaid,
        balance_amount: newBalance,
        invoice_status: status as any,
        payment_method: method as any,
      },
    });

    return payment.id;
  });

  const payment = await getPaymentById(paymentId);
  if (!payment) throw new Error("Payment was recorded but could not be reloaded.");
  return payment;
}
