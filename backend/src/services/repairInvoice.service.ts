import { prisma } from "../config/prisma";

type Tx = any;

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

async function nextInvoiceCode(tx: Tx): Promise<string> {
  // Use max id to avoid collisions; keep format consistent with existing codes if any.
  const max = await tx.invoices.aggregate({ _max: { id: true } });
  let n = Number(max?._max?.id ?? 0) + 1;
  for (;;) {
    const code = `INV-${String(n).padStart(4, "0")}`;
    const existing = await tx.invoices.findUnique({ where: { invoice_code: code } });
    if (!existing) return code;
    n += 1;
  }
}

export function computeInvoiceStatus(total: number, paid: number, current: string): "UNPAID" | "PARTIAL" | "PAID" | "CANCELLED" {
  if (current === "CANCELLED") return "CANCELLED";
  const t = round2(total);
  const p = round2(paid);
  if (p <= 0) return "UNPAID";
  if (p + 0.0001 >= t) return "PAID";
  return "PARTIAL";
}

/**
 * Ensures a single repair invoice exists for the repair job and syncs it from
 * issued repair parts + labour lines. Payments/allocations are preserved.
 *
 * - PART invoice items are rebuilt from all billable repair_job_parts
 *   (requested + issued; returned parts are excluded) so the invoice matches the
 *   job's estimated cost.
 * - LABOUR invoice items are rebuilt from repair_job_labour.
 * - SERVICE/OTHER items are preserved.
 * - No duplicate invoice record is created.
 */
export async function syncRepairJobInvoice(
  tx: Tx,
  repairJobId: bigint,
  userId?: bigint | null,
  options: { allowLocked?: boolean } = {},
) {
  // Serialise invoice creation/sync for the same repair job so concurrent
  // cashier actions cannot create duplicate invoices.
  await tx.$queryRaw`SELECT id FROM repair_jobs WHERE id = ${repairJobId} FOR UPDATE`;

  const job = await tx.repair_jobs.findUnique({
    where: { id: repairJobId },
    include: {
      customers: true,
      vehicles: true,
      repair_job_parts: { include: { parts: true } },
      repair_job_labour: true,
    },
  });
  if (!job) throw new Error("Repair job not found.");
  if (!job.customer_id) {
    // Cannot create a customer-linked invoice without a customer.
    return null;
  }

  let invoice = await tx.invoices.findFirst({
    where: { repair_job_id: repairJobId },
    orderBy: { id: "asc" },
  });

  // If an invoice exists and is finalized (PAID/CANCELLED), do not silently
  // mutate financials. This is the controlled amendment guard.
  if (
    invoice &&
    (invoice.invoice_status === "PAID" || invoice.invoice_status === "CANCELLED") &&
    !options.allowLocked
  ) {
    return { invoice, locked: true };
  }

  if (!invoice) {
    const code = await nextInvoiceCode(tx);
    invoice = await tx.invoices.create({
      data: {
        invoice_code: code,
        customer_id: job.customer_id,
        repair_job_id: repairJobId,
        sale_id: null,
        invoice_type: "Repair Invoice",
        vehicle_number: job.vehicle_number ?? job.vehicles?.registration_number ?? null,
        payment_method: null,
        invoice_date: new Date(),
        due_date: null,
        subtotal: 0,
        discount: 0,
        additional_charges: 0,
        total_amount: 0,
        paid_amount: 0,
        balance_amount: 0,
        invoice_status: "UNPAID",
        notes: `Auto-synced from repair job ${job.job_code}`,
        created_by: userId ?? null,
      },
    });
  }

  // Rebuild PART items from all billable parts. Requested parts are included so
  // the invoice reflects the estimated repair cost (returned parts are excluded).
  await tx.invoice_items.deleteMany({ where: { invoice_id: invoice.id, item_type: "PART" } });

  const billableParts = (job.repair_job_parts ?? []).filter(
    (p: any) => p.stock_status !== "RETURNED",
  );
  for (const p of billableParts) {
    const qty = Number(p.quantity ?? 0);
    const unit = Number(p.unit_price ?? 0);
    const subtotal = round2(qty * unit);
    const conditionLabel = p.condition_type === "RECONDITIONED" ? "Reconditioned" : "Brand New";
    const name = p.parts?.part_name ?? "Part";
    const code = p.parts?.part_code ? ` (${p.parts.part_code})` : "";
    await tx.invoice_items.create({
      data: {
        invoice_id: invoice.id,
        part_id: p.part_id,
        description: `${name}${code} [${conditionLabel}]`,
        item_type: "PART",
        quantity: qty,
        unit_price: unit,
        subtotal,
      },
    });
  }

  // Rebuild LABOUR items from repair_job_labour (source of truth).
  await tx.invoice_items.deleteMany({ where: { invoice_id: invoice.id, item_type: "LABOUR" } });
  for (const l of job.repair_job_labour ?? []) {
    const qty = Number(l.quantity ?? 0);
    const unit = Number(l.unit_price ?? 0);
    await tx.invoice_items.create({
      data: {
        invoice_id: invoice.id,
        part_id: null,
        description: l.description,
        item_type: "LABOUR",
        quantity: qty,
        unit_price: unit,
        subtotal: round2(qty * unit),
      },
    });
  }

  const allItems = await tx.invoice_items.findMany({ where: { invoice_id: invoice.id } });
  const subtotal = round2(allItems.reduce((s: number, it: any) => s + Number(it.subtotal ?? 0), 0));
  const discount = round2(Number(invoice.discount ?? 0));
  const additional = round2(Number(invoice.additional_charges ?? 0));
  const total = round2(Math.max(0, subtotal - discount + additional));

  // Preserve paid_amount from allocations/payments (source of truth is invoice.paid_amount
  // which should already reflect allocations; do not recompute from allocations table here
  // to avoid schema coupling, but keep it consistent).
  const paid = round2(Number(invoice.paid_amount ?? 0));
  const balance = round2(Math.max(0, total - paid));
  const status = computeInvoiceStatus(total, paid, invoice.invoice_status);

  invoice = await tx.invoices.update({
    where: { id: invoice.id },
    data: {
      subtotal,
      discount,
      additional_charges: additional,
      total_amount: total,
      paid_amount: paid,
      balance_amount: balance,
      invoice_status: status,
      vehicle_number: job.vehicle_number ?? job.vehicles?.registration_number ?? invoice.vehicle_number,
      // keep notes/payment_method/due_date as-is
    },
  });

  return { invoice, locked: false };
}

function isLockedInvoice(status: string | null | undefined) {
  return status === "PAID" || status === "CANCELLED";
}

function isManagerOrAdmin(roles: string[] | undefined) {
  return Array.isArray(roles) && roles.some((role) => ["Administrator", "Manager"].includes(role));
}

/**
 * Updates the commercial fields (discount, additional charges, notes) of the
 * single repair invoice and recalculates every derived amount. Locked invoices
 * (PAID/CANCELLED) may only be amended by a Manager/Administrator.
 */
export async function updateRepairJobInvoice(
  repairJobId: bigint,
  input: { discount?: number; additionalCharges?: number; notes?: string | null },
  userId?: bigint | null,
  actorRoles?: string[],
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.invoices.findFirst({
      where: { repair_job_id: repairJobId },
      orderBy: { id: "asc" },
    });
    const locked = isLockedInvoice(existing?.invoice_status);
    if (locked && !isManagerOrAdmin(actorRoles)) {
      throw new Error("This repair invoice is finalized. Only an Administrator/Manager can amend it.");
    }

    const synced = await syncRepairJobInvoice(tx, repairJobId, userId ?? null, {
      allowLocked: locked,
    });
    let invoice = synced?.invoice ?? null;
    if (!invoice) throw new Error("Repair invoice could not be created for this job.");

    const items = await tx.invoice_items.findMany({ where: { invoice_id: invoice.id } });
    const subtotal = round2(items.reduce((sum: number, item: any) => sum + Number(item.subtotal ?? 0), 0));
    const discount =
      input.discount !== undefined
        ? round2(Math.max(0, Number(input.discount) || 0))
        : round2(Number(invoice.discount ?? 0));
    const additional =
      input.additionalCharges !== undefined
        ? round2(Math.max(0, Number(input.additionalCharges) || 0))
        : round2(Number(invoice.additional_charges ?? 0));
    const total = round2(Math.max(0, subtotal - discount + additional));
    const paid = round2(Number(invoice.paid_amount ?? 0));
    const balance = round2(Math.max(0, total - paid));
    const status = computeInvoiceStatus(total, paid, invoice.invoice_status);

    invoice = await tx.invoices.update({
      where: { id: invoice.id },
      data: {
        subtotal,
        discount,
        additional_charges: additional,
        total_amount: total,
        paid_amount: paid,
        balance_amount: balance,
        invoice_status: status,
        ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}),
      },
    });

    return invoice;
  });
}
