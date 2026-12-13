import { prisma } from "../config/prisma";
import { displayDate, dateInput, isoString, money } from "../utils/http";
import { computeInvoiceStatus, syncRepairJobInvoice, updateRepairJobInvoice } from "./repairInvoice.service";
import { listRepairJobs, statusLabel } from "./repairJob.service";

type Tx = any;

const PAYMENT_METHODS = ["CASH", "CARD", "BANK_TRANSFER", "CHEQUE", "OTHER"] as const;
type PaymentMethod = (typeof PAYMENT_METHODS)[number];

const invoiceInclude = {
  customers: true,
  users: { select: { full_name: true } },
  repair_jobs: {
    include: {
      mechanic: true,
      vehicles: true,
    },
  },
  sales: { select: { id: true, sale_code: true } },
  invoice_items: {
    include: { parts: { select: { part_code: true, part_name: true } } },
    orderBy: { id: "asc" as const },
  },
  payment_allocations: {
    include: { payments: { include: { users: { select: { full_name: true } } } } },
    orderBy: { id: "asc" as const },
  },
} as const;

function round2(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function paymentMethodLabel(value: string | null | undefined): string {
  switch (value) {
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

export function paymentMethodCode(value: unknown): PaymentMethod {
  const raw = String(value ?? "CASH")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
  const normalized = raw === "BANK" || raw === "BANKTRANSFER" ? "BANK_TRANSFER" : raw;
  if ((PAYMENT_METHODS as readonly string[]).includes(normalized)) {
    return normalized as PaymentMethod;
  }
  throw new Error("Payment method must be Cash, Card, Bank Transfer, Cheque or Other.");
}

export function invoiceStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case "PAID":
      return "Paid";
    case "PARTIAL":
      return "Partially Paid";
    case "CANCELLED":
      return "Cancelled";
    case "UNPAID":
      return "Unpaid";
    default:
      return "Unpaid";
  }
}

function itemKind(type: string): string {
  switch (type) {
    case "PART":
      return "Part";
    case "LABOUR":
      return "Labour";
    case "SERVICE":
      return "Service";
    default:
      return "Other";
  }
}

export function mapInvoice(row: any) {
  const job = row.repair_jobs;
  const type = row.repair_job_id
    ? "Repair Invoice"
    : row.sale_id || row.invoice_type === "Direct Sale"
      ? "Direct Sale"
      : row.invoice_type;
  const customer = row.customers;
  const total = money(row.total_amount);
  const paid = money(row.paid_amount);
  const balance = money(row.balance_amount);

  return {
    numericId: row.id.toString(),
    id: row.invoice_code,
    code: row.invoice_code,
    date: displayDate(row.invoice_date),
    invoiceDate: dateInput(row.invoice_date),
    createdAt: isoString(row.created_at),
    dueDate: row.due_date ? dateInput(row.due_date) : "",
    customerId: row.customer_id.toString(),
    customer: customer?.full_name ?? "Walk-in Customer",
    phone: customer?.phone ?? "",
    address: customer?.address ?? "",
    vehicle: row.vehicle_number ?? job?.vehicle_number ?? job?.vehicles?.registration_number ?? "",
    vehicleModel: job?.vehicles?.model ?? "",
    type,
    subtotal: money(row.subtotal),
    discount: money(row.discount),
    additionalCharges: money(row.additional_charges),
    total,
    paid,
    balance,
    status: row.invoice_status,
    statusLabel: invoiceStatusLabel(row.invoice_status),
    method: paymentMethodLabel(row.payment_method ?? row.payment_allocations?.[0]?.payments?.payment_method),
    notes: row.notes ?? "",
    repairJobId: row.repair_job_id ? row.repair_job_id.toString() : null,
    repairJobCode: job?.job_code ?? "",
    repairJobStatus: job?.job_status ?? "",
    repairJobStatusLabel: job ? statusLabel(job.job_status) : "",
    repairJobDescription: job?.description ?? job?.complaint ?? "",
    mechanic: job?.mechanic?.full_name || "Unassigned",
    saleId: row.sale_id ? row.sale_id.toString() : null,
    saleCode: row.sales?.sale_code ?? "",
    createdBy: row.users?.full_name ?? "",
    items: (row.invoice_items ?? []).map((item: any) => ({
      id: item.id.toString(),
      partId: item.part_id ? item.part_id.toString() : null,
      code: item.parts?.part_code ?? "",
      description: item.description,
      type: item.item_type,
      kind: itemKind(item.item_type),
      quantity: money(item.quantity),
      unitPrice: money(item.unit_price),
      subtotal: money(item.subtotal),
    })),
    payments: (row.payment_allocations ?? []).map((allocation: any) => {
      const payment = allocation.payments;
      return {
        id: payment?.id?.toString?.() ?? allocation.id.toString(),
        allocationId: allocation.id.toString(),
        code: payment?.payment_code ?? "",
        date: displayDate(payment?.payment_date ?? null),
        createdAt: isoString(payment?.payment_date ?? null),
        amount: money(allocation.allocated_amount),
        method: paymentMethodLabel(payment?.payment_method),
        status: payment?.payment_status ?? "",
        reference: payment?.reference_number ?? "",
        notes: payment?.notes ?? "",
        receivedBy: payment?.users?.full_name ?? "",
      };
    }),
  };
}

export type InvoiceView = ReturnType<typeof mapInvoice>;

export async function listInvoices(): Promise<InvoiceView[]> {
  const rows = await prisma.invoices.findMany({
    include: invoiceInclude,
    orderBy: [{ invoice_date: "desc" }, { id: "desc" }],
  });
  return rows.map(mapInvoice);
}

export async function getInvoiceById(id: bigint): Promise<InvoiceView | null> {
  const row = await prisma.invoices.findUnique({ where: { id }, include: invoiceInclude });
  return row ? mapInvoice(row) : null;
}

/**
 * Loads an invoice for display. Unpaid repair invoices are re-synced first so
 * the preview always reflects the repair job's current billable parts (requested
 * and issued) and labour, keeping the invoice total aligned with the estimate.
 * A failed re-sync never blocks viewing the invoice.
 */
export async function getInvoiceForView(id: bigint): Promise<InvoiceView | null> {
  const meta = await prisma.invoices.findUnique({
    where: { id },
    select: { repair_job_id: true, invoice_status: true },
  });
  if (
    meta?.repair_job_id &&
    meta.invoice_status !== "PAID" &&
    meta.invoice_status !== "CANCELLED"
  ) {
    try {
      await prisma.$transaction(async (tx) => {
        await syncRepairJobInvoice(tx, meta.repair_job_id as bigint, null);
      });
    } catch (error) {
      console.error("Repair invoice re-sync error:", error);
    }
  }
  return getInvoiceById(id);
}

async function nextInvoiceCode(tx: Tx): Promise<string> {
  const max = await tx.invoices.aggregate({ _max: { id: true } });
  let n = Number(max?._max?.id ?? 0) + 1;
  for (;;) {
    const code = `INV-${String(n).padStart(4, "0")}`;
    const existing = await tx.invoices.findUnique({ where: { invoice_code: code } });
    if (!existing) return code;
    n += 1;
  }
}

export async function nextPaymentCode(tx: Tx): Promise<string> {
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
 * Creates (or re-syncs) the single invoice linked to a repair job. This is the
 * only supported way for the Sales & Invoice screen to start billing a repair
 * job; it never creates a separate `sales` row.
 */
export async function ensureRepairInvoice(
  repairJobId: bigint,
  userId?: bigint | null,
): Promise<InvoiceView> {
  const invoiceId = await prisma.$transaction(async (tx) => {
    const job = await tx.repair_jobs.findUnique({
      where: { id: repairJobId },
      select: {
        id: true,
        job_status: true,
        repair_job_labour: { select: { id: true } },
        repair_job_parts: { where: { stock_status: { not: "RETURNED" } }, select: { id: true } },
      },
    });
    if (!job) throw new Error("Repair job not found.");
    if (job.job_status === "CANCELLED") {
      throw new Error("Cancelled repair jobs cannot be invoiced.");
    }
    if (!job.repair_job_labour.length && !job.repair_job_parts.length) {
      throw new Error("Add labour or at least one part before creating an invoice.");
    }

    const synced = await syncRepairJobInvoice(tx, repairJobId, userId ?? null);
    if (!synced) {
      throw new Error("This repair job has no customer and cannot be invoiced.");
    }
    if (synced.locked) {
      throw new Error("This repair invoice is finalized and cannot be re-synced.");
    }
    return synced.invoice.id as bigint;
  });

  const invoice = await getInvoiceById(invoiceId);
  if (!invoice) throw new Error("Invoice could not be loaded after creation.");
  return invoice;
}

function isManagerOrAdmin(roles: string[] | undefined) {
  return Array.isArray(roles) && roles.some((role) => ["Administrator", "Manager"].includes(role));
}

export async function updateInvoice(
  id: bigint,
  input: {
    discount?: number;
    additionalCharges?: number;
    notes?: string | null;
    dueDate?: string | null;
    paymentMethod?: string | null;
  },
  userId?: bigint | null,
  actorRoles?: string[],
): Promise<InvoiceView> {
  const existing = await prisma.invoices.findUnique({ where: { id } });
  if (!existing) throw new Error("Invoice not found.");

  if (existing.repair_job_id) {
    await updateRepairJobInvoice(
      existing.repair_job_id,
      {
        discount: input.discount,
        additionalCharges: input.additionalCharges,
        notes: input.notes,
      },
      userId ?? null,
      actorRoles,
    );
  } else {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM invoices WHERE id = ${id} FOR UPDATE`;
      const invoice = await tx.invoices.findUnique({ where: { id } });
      if (!invoice) throw new Error("Invoice not found.");
      if (invoice.invoice_status === "CANCELLED") {
        throw new Error("Cancelled invoices cannot be amended.");
      }
      if (invoice.invoice_status === "PAID" && !isManagerOrAdmin(actorRoles)) {
        throw new Error("This invoice is finalized. Only an Administrator/Manager can amend it.");
      }

      const items = await tx.invoice_items.findMany({ where: { invoice_id: id } });
      const subtotal = round2(items.reduce((sum: number, item: any) => sum + money(item.subtotal), 0));
      const discount =
        input.discount !== undefined
          ? round2(Math.max(0, Number(input.discount) || 0))
          : round2(money(invoice.discount));
      const additional =
        input.additionalCharges !== undefined
          ? round2(Math.max(0, Number(input.additionalCharges) || 0))
          : round2(money(invoice.additional_charges));
      const total = round2(Math.max(0, subtotal - discount + additional));
      const paid = round2(money(invoice.paid_amount));
      const balance = round2(Math.max(0, total - paid));
      const status = computeInvoiceStatus(total, paid, invoice.invoice_status);

      await tx.invoices.update({
        where: { id },
        data: {
          subtotal,
          discount,
          additional_charges: additional,
          total_amount: total,
          paid_amount: paid,
          balance_amount: balance,
          invoice_status: status,
          ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}),
          ...(input.dueDate !== undefined
            ? { due_date: input.dueDate ? new Date(input.dueDate) : null }
            : {}),
          ...(input.paymentMethod !== undefined && input.paymentMethod !== null
            ? { payment_method: paymentMethodCode(input.paymentMethod) }
            : {}),
        },
      });
    });
  }

  const invoice = await getInvoiceById(id);
  if (!invoice) throw new Error("Invoice could not be reloaded.");
  return invoice;
}

/**
 * Records a customer payment against an invoice and keeps the linked
 * payment_allocations, paid amount, balance and status consistent.
 */
export async function recordInvoicePayment(
  id: bigint,
  input: any,
  userId?: bigint | null,
): Promise<InvoiceView> {
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM invoices WHERE id = ${id} FOR UPDATE`;
    const invoice = await tx.invoices.findUnique({ where: { id } });
    if (!invoice) throw new Error("Invoice not found.");
    if (invoice.invoice_status === "CANCELLED") {
      throw new Error("Cancelled invoices cannot receive payments.");
    }

    const total = round2(money(invoice.total_amount));
    const paid = round2(money(invoice.paid_amount));
    const balance = round2(Math.max(0, total - paid));
    if (balance <= 0) throw new Error("This invoice is already fully paid.");

    const amount = round2(Number(input.amount ?? 0));
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error("Payment amount must be greater than zero.");
    }
    if (amount > balance) {
      throw new Error(`Payment exceeds the outstanding balance (${balance.toFixed(2)}).`);
    }

    const method = paymentMethodCode(input.method ?? invoice.payment_method);
    const paymentDate = input.date ? new Date(input.date) : new Date();
    if (Number.isNaN(paymentDate.getTime())) throw new Error("Payment date is invalid.");
    const code = await nextPaymentCode(tx);

    const payment = await tx.payments.create({
      data: {
        payment_code: code,
        customer_id: invoice.customer_id,
        payment_date: paymentDate,
        amount,
        payment_method: method as any,
        payment_status: "COMPLETED",
        reference_number: String(input.reference ?? "").trim() || null,
        notes: String(input.notes ?? "").trim() || null,
        received_by: userId ?? null,
      },
    });

    await tx.payment_allocations.create({
      data: {
        payment_id: payment.id,
        invoice_id: id,
        allocated_amount: amount,
      },
    });

    const newPaid = round2(paid + amount);
    const newBalance = round2(Math.max(0, total - newPaid));
    const status = computeInvoiceStatus(total, newPaid, invoice.invoice_status);

    await tx.invoices.update({
      where: { id },
      data: {
        paid_amount: newPaid,
        balance_amount: newBalance,
        invoice_status: status,
        payment_method: method as any,
      },
    });
  });

  const invoice = await getInvoiceById(id);
  if (!invoice) throw new Error("Invoice could not be reloaded.");
  return invoice;
}

/**
 * Repair jobs the billing screen may invoice. Exposed under the sales
 * permission so cashiers can bill work without gaining the repairs module.
 */
export async function listBillableRepairJobs() {
  const jobs = await listRepairJobs();
  return jobs.filter((job) => job.statusCode !== "CANCELLED");
}

/** Parts that a cashier can add to a direct sales invoice. */
export async function listSaleParts() {
  const rows = await prisma.parts.findMany({
    where: { is_active: true },
    include: { part_stock: true },
    orderBy: { part_name: "asc" },
  });
  return rows.map((part) => {
    const stocks = (part as any).part_stock ?? [];
    return {
      id: part.id.toString(),
      code: part.part_code,
      name: part.part_name,
      category: part.category ?? "",
      brand: part.brand ?? "",
      sellingPrice: money(part.selling_price),
      newQty: Number(stocks.find((stock: any) => stock.condition_type === "BRAND_NEW")?.quantity ?? 0),
      reconQty: Number(stocks.find((stock: any) => stock.condition_type === "RECONDITIONED")?.quantity ?? 0),
    };
  });
}

/**
 * Creates an invoice linked to a direct sale (`invoices.sale_id`). Repair
 * invoices never use this path.
 */
export async function createInvoiceForSale(
  tx: Tx,
  sale: {
    id: bigint;
    sale_code?: string | null;
    customer_id: bigint | null;
    sale_date: Date;
    subtotal: number;
    discount: number;
    total_amount: number;
    paid_amount?: number;
    payment_method?: string | null;
    notes?: string | null;
  },
  items: Array<{
    partId: bigint;
    condition: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
    name: string;
    code: string;
  }>,
  userId?: bigint | null,
): Promise<bigint | null> {
  if (!sale.customer_id) return null;

  const invoiceCode = await nextInvoiceCode(tx);
  const total = round2(sale.total_amount);
  const paid = round2(Math.min(total, Math.max(0, Number(sale.paid_amount ?? 0))));
  const balance = round2(Math.max(0, total - paid));
  const status =
    total <= 0 || paid + 0.0001 >= total
      ? "PAID"
      : paid > 0
        ? "PARTIAL"
        : "UNPAID";
  const method = paymentMethodCode(sale.payment_method ?? "CASH");
  const invoice = await tx.invoices.create({
    data: {
      invoice_code: invoiceCode,
      customer_id: sale.customer_id,
      sale_id: sale.id,
      repair_job_id: null,
      invoice_type: "Direct Sale",
      vehicle_number: null,
      invoice_date: sale.sale_date,
      due_date: null,
      payment_method: method,
      subtotal: round2(sale.subtotal),
      discount: round2(sale.discount),
      additional_charges: 0,
      total_amount: total,
      paid_amount: paid,
      balance_amount: balance,
      invoice_status: status,
      notes: sale.notes ?? null,
      created_by: userId ?? null,
    },
  });

  for (const item of items) {
    const conditionLabel = item.condition === "RECONDITIONED" ? "Reconditioned" : "Brand New";
    await tx.invoice_items.create({
      data: {
        invoice_id: invoice.id,
        part_id: item.partId,
        description: `${item.name} (${item.code}) [${conditionLabel}]`,
        item_type: "PART",
        quantity: item.quantity,
        unit_price: item.unitPrice,
        subtotal: item.subtotal,
      },
    });
  }

  // Counter/direct sales that are paid on the spot must appear in the Payments
  // register just like invoice payments. Record the receipt and its allocation
  // in the same transaction that creates the invoice.
  if (paid > 0) {
    const paymentCode = await nextPaymentCode(tx);
    const reference = sale.sale_code?.trim() || invoiceCode;
    const payment = await tx.payments.create({
      data: {
        payment_code: paymentCode,
        customer_id: sale.customer_id,
        payment_date: sale.sale_date,
        amount: paid,
        payment_method: method as any,
        payment_status: "COMPLETED",
        reference_number: reference,
        notes: `Direct sale payment for ${reference}`,
        received_by: userId ?? null,
      },
    });

    await tx.payment_allocations.create({
      data: {
        payment_id: payment.id,
        invoice_id: invoice.id,
        allocated_amount: paid,
      },
    });
  }

  return invoice.id;
}
