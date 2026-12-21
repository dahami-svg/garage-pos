import { prisma } from "../config/prisma";
import { applyStockDelta, nextCode, toCondition, toMoney, toPositiveInt } from "./stock.service";
import { createInvoiceForSale, nextPaymentCode, paymentMethodCode } from "./salesInvoice.service";
import { computeInvoiceStatus } from "./repairInvoice.service";

function round2(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

const saleSelect = {
  id: true,
  sale_code: true,
  customer_id: true,
  sale_date: true,
  subtotal: true,
  discount: true,
  total_amount: true,
  paid_amount: true,
  balance_amount: true,
  sale_status: true,
  notes: true,
  sale_items: {
    select: {
      id: true,
      part_id: true,
      condition_type: true,
      quantity: true,
      unit_price: true,
      subtotal: true,
      parts: {
        select: {
          part_code: true,
          part_name: true,
          part_stock: { select: { condition_type: true, quantity: true } },
        },
      },
    },
  },
} as const;

function mapSale(row: any, customerMap?: Map<string, any>) {
  const customer = customerMap?.get(row.customer_id?.toString()) ?? row.customers;
  return {
    numericId: row.id.toString(),
    id: row.sale_code,
    code: row.sale_code,
    customerId: row.customer_id ? row.customer_id.toString() : null,
    customer: customer?.full_name ?? "Walk-in Customer",
    phone: customer?.phone ?? "",
    date: row.sale_date?.toISOString().slice(0, 10) ?? "",
    subtotal: Number(row.subtotal ?? 0),
    discount: Number(row.discount ?? 0),
    total: Number(row.total_amount ?? 0),
    paid: Number(row.paid_amount ?? 0),
    balance: Number(row.balance_amount ?? 0),
    status: row.sale_status,
    notes: row.notes ?? "",
    items: (row.sale_items ?? []).map((it: any) => ({
      id: it.id.toString(),
      partId: it.part_id.toString(),
      code: it.parts?.part_code ?? "",
      name: it.parts?.part_name ?? "",
      condition: it.condition_type,
      quantity: Number(it.quantity ?? 0),
      unitPrice: Number(it.unit_price ?? 0),
      subtotal: Number(it.subtotal ?? 0),
      available:
        (it.parts?.part_stock ?? []).find((s: any) => s.condition_type === it.condition_type)?.quantity ?? 0,
    })),
  };
}

function normalizeItems(items: any[]) {
  if (!Array.isArray(items) || items.length === 0) throw new Error("At least one sale item is required.");
  return items.map((it) => {
    const partId = BigInt(String(it.partId ?? ""));
    const condition = toCondition(it.condition);
    const quantity = toPositiveInt(it.quantity, "Quantity");
    const unitPrice = toMoney(it.unitPrice ?? 0, "Unit price");
    return { partId, condition, quantity, unitPrice, subtotal: Math.round(quantity * unitPrice * 100) / 100 };
  });
}

async function customerMapForSales(rows: Array<{ customer_id: bigint | null }>) {
  const ids = Array.from(new Set(rows.map((r) => r.customer_id?.toString()).filter((id): id is string => Boolean(id))));
  if (ids.length === 0) return new Map<string, { id: bigint; full_name: string; phone: string | null }>();
  const customers = await prisma.customers.findMany({
    where: { id: { in: ids.map((id) => BigInt(id)) } },
    select: { id: true, full_name: true, phone: true },
  });
  return new Map(customers.map((c) => [c.id.toString(), c]));
}

export async function listSales() {
  const rows = await prisma.sales.findMany({ select: saleSelect, orderBy: [{ sale_date: "desc" }, { id: "desc" }], take: 300 });
  const customers = await customerMapForSales(rows as Array<{ customer_id: bigint | null }>);
  return rows.map((r) => mapSale(r, customers));
}

export async function getSaleById(id: bigint) {
  const row = await prisma.sales.findUnique({ where: { id }, select: saleSelect });
  if (!row) return null;
  const customers = await customerMapForSales([row as { customer_id: bigint | null }]);
  return mapSale(row, customers);
}

export async function createSale(input: any, userId?: bigint) {
  const items = normalizeItems(input.items ?? []);
  const discount = toMoney(input.discount ?? 0, "Discount");
  const paidAmount = toMoney(input.paidAmount ?? 0, "Paid amount");
  const subtotal = Math.round(items.reduce((s, i) => s + i.subtotal, 0) * 100) / 100;
  const total = Math.max(0, Math.round((subtotal - discount) * 100) / 100);
  const paid = Math.min(total, Math.max(0, paidAmount));
  const balance = Math.round((total - paid) * 100) / 100;
  // The sales_sale_status enum only allows COMPLETED / CANCELLED. A sale is
  // always completed on creation; cancellation is handled by cancelSale()
  // (which restores stock). Accepting "DRAFT" here caused a Prisma enum error.
  const status = "COMPLETED";

  return prisma.$transaction(async (tx) => {
    let customerId: bigint | null = null;
    if (input.customerId) customerId = BigInt(String(input.customerId));
    else if (String(input.customerName ?? "").trim()) {
      // create/find walk-in style customer minimal? better reuse existing customer only; fallback null
      const phone = String(input.phone ?? "").trim();
      const name = String(input.customerName).trim();
      const existing = phone ? await tx.customers.findFirst({ where: { phone } }) : null;
      if (existing) customerId = existing.id;
      else {
        const max = await tx.customers.aggregate({ _max: { id: true } });
        let n = Number(max?._max?.id ?? 0) + 1;
        let code = `CUS-${String(n).padStart(4, "0")}`;
        while (await tx.customers.findUnique({ where: { customer_code: code } })) { n++; code = `CUS-${String(n).padStart(4, "0")}`; }
        const c = await tx.customers.create({ data: { customer_code: code, full_name: name, phone: phone || "N/A", is_active: true } });
        customerId = c.id;
      }
    }

    // Validate parts active and stock before creating sale
    const partDetails = new Map<string, { name: string; code: string }>();
    for (const it of items) {
      const part = await tx.parts.findUnique({ where: { id: it.partId }, select: { id: true, is_active: true, part_name: true, part_code: true } });
      if (!part) throw new Error("One or more selected parts were not found.");
      if (!part.is_active) throw new Error(`${part.part_name} is inactive and cannot be sold.`);
      partDetails.set(it.partId.toString(), { name: part.part_name, code: part.part_code });
      const row = await tx.part_stock.findUnique({ where: { part_id_condition_type: { part_id: it.partId, condition_type: it.condition } } });
      const available = Number(row?.quantity ?? 0);
      if (it.quantity > available) {
        throw new Error(`Insufficient ${it.condition === "BRAND_NEW" ? "brand new" : "reconditioned"} stock for ${part.part_name} (${part.part_code}). Available: ${available}.`);
      }
    }

    const code = await nextCode(tx, "sales", "sale_code", "SAL");
    const sale = await tx.sales.create({
      data: {
        sale_code: code,
        customer_id: customerId,
        sale_date: input.date ? new Date(input.date) : new Date(),
        subtotal,
        discount,
        total_amount: total,
        paid_amount: paid,
        balance_amount: balance,
        sale_status: status as any,
        notes: String(input.notes ?? "").trim() || null,
        created_by: userId ?? null,
      },
    });
    await tx.sale_items.createMany({
      data: items.map((it) => ({
        sale_id: sale.id,
        part_id: it.partId,
        condition_type: it.condition as any,
        quantity: it.quantity,
        unit_price: it.unitPrice,
        subtotal: it.subtotal,
      })),
    });

    // deduct stock after creating sale but in same tx
    if (status === "COMPLETED") {
      // recheck/deduct atomically with lock
      for (const it of items) {
        await applyStockDelta({
          tx,
          partId: it.partId,
          condition: it.condition,
          delta: -it.quantity,
          movementType: "SALE",
          referenceType: "SALE",
          referenceId: sale.id,
          reason: `Quick/direct sale ${code}`,
          userId: userId ?? null,
        });
      }
    }

    // A direct sale gets its own invoice linked through `invoices.sale_id`.
    // Repair invoices never use this path.
    await createInvoiceForSale(
      tx,
      {
        id: sale.id,
        sale_code: sale.sale_code,
        customer_id: customerId,
        sale_date: sale.sale_date,
        subtotal,
        discount,
        total_amount: total,
        paid_amount: paid,
        payment_method: String(input.paymentMethod ?? input.payment_method ?? "").trim() || null,
        notes: sale.notes,
      },
      items.map((it) => ({
        partId: it.partId,
        condition: it.condition,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        subtotal: it.subtotal,
        name: partDetails.get(it.partId.toString())?.name ?? "Part",
        code: partDetails.get(it.partId.toString())?.code ?? "",
      })),
      userId ?? null,
    );

    const row = await tx.sales.findUnique({ where: { id: sale.id }, select: saleSelect });
    return mapSale(row);
  });
}

export async function recordSalePayment(id: bigint, input: any, userId?: bigint) {
  const amount = toMoney(input.amount, "Payment amount");
  if (amount <= 0) throw new Error("Payment amount must be greater than zero.");

  return prisma.$transaction(async (tx) => {
    const sale = await tx.sales.findUnique({ where: { id }, include: { invoices: true } });
    if (!sale) throw new Error("Sale not found.");
    if (sale.sale_status === "CANCELLED") {
      throw new Error("Cancelled sales cannot receive payments.");
    }

    const invoice = sale.invoices[0] ?? null;
    const total = round2(Number(invoice ? invoice.total_amount : sale.total_amount));
    const alreadyPaid = round2(Number(invoice ? invoice.paid_amount : sale.paid_amount));
    const balance = round2(Math.max(0, total - alreadyPaid));
    if (balance <= 0) throw new Error("This sale is already fully paid.");
    if (amount > balance) {
      throw new Error(`Payment exceeds the outstanding balance (${balance}).`);
    }

    const method = paymentMethodCode(input.method ?? invoice?.payment_method ?? "CASH");
    const paymentDate = input.date ? new Date(input.date) : new Date();
    if (Number.isNaN(paymentDate.getTime())) throw new Error("Payment date is invalid.");
    const newPaid = round2(alreadyPaid + amount);
    const newBalance = round2(Math.max(0, total - newPaid));

    if (invoice) {
      const status = computeInvoiceStatus(total, newPaid, invoice.invoice_status);
      await tx.invoices.update({
        where: { id: invoice.id },
        data: {
          paid_amount: newPaid,
          balance_amount: newBalance,
          invoice_status: status as any,
          payment_method: method as any,
        },
      });
    }

    // Keep the payments register in sync whenever the sale belongs to a
    // customer. Walk-in sales without a customer are surfaced from the sale
    // paid amount instead.
    if (sale.customer_id) {
      const code = await nextPaymentCode(tx);
      const payment = await tx.payments.create({
        data: {
          payment_code: code,
          customer_id: sale.customer_id,
          payment_date: paymentDate,
          amount,
          payment_method: method as any,
          payment_status: "COMPLETED",
          reference_number:
            String(input.reference ?? "").trim() || invoice?.invoice_code || sale.sale_code,
          notes: String(input.notes ?? "").trim() || `Payment for sale ${sale.sale_code}`,
          received_by: userId ?? null,
        },
      });
      if (invoice) {
        await tx.payment_allocations.create({
          data: {
            payment_id: payment.id,
            invoice_id: invoice.id,
            allocated_amount: amount,
          },
        });
      }
    }

    await tx.sales.update({
      where: { id },
      data: {
        paid_amount: newPaid,
        balance_amount: newBalance,
      },
    });

    const row = await tx.sales.findUnique({ where: { id }, select: saleSelect });
    return mapSale(row);
  });
}

export async function cancelSale(id: bigint, userId?: bigint) {
  return prisma.$transaction(async (tx) => {
    // MongoDB has no SELECT ... FOR UPDATE; the Prisma transaction keeps the
    // cancellation and payment checks atomic.
    const sale = await tx.sales.findUnique({ where: { id }, include: { sale_items: true } });
    if (!sale) throw new Error("Sale not found.");
    if (sale.sale_status === "CANCELLED") {
      const row = await tx.sales.findUnique({ where: { id }, select: saleSelect });
      return mapSale(row);
    }
    const wasDeducted = await tx.stock_movements.findFirst({ where: { reference_type: "SALE", reference_id: id, movement_type: "SALE" }, select: { id: true } });
    const alreadyReturned = await tx.stock_movements.findFirst({ where: { reference_type: "SALE_RETURN", reference_id: id, movement_type: "SALE_RETURN" }, select: { id: true } });
    if (wasDeducted && !alreadyReturned) {
      for (const it of sale.sale_items) {
        await applyStockDelta({
          tx,
          partId: it.part_id,
          condition: it.condition_type,
          delta: Number(it.quantity),
          movementType: "SALE_RETURN",
          referenceType: "SALE_RETURN",
          referenceId: id,
          reason: `Sale cancelled/returned ${sale.sale_code}`,
          userId: userId ?? null,
        });
      }
    }
    // A cancelled sale must not remain as a collectible receivable. Reports
    // already exclude cancelled invoices, so void any invoice created for this
    // sale and clear the outstanding balance while keeping paid_amount as the
    // historical record of money received.
    await tx.invoices.updateMany({
      where: { sale_id: id, invoice_status: { not: "CANCELLED" } },
      data: { invoice_status: "CANCELLED", balance_amount: 0 },
    });
    await tx.sales.update({
      where: { id },
      data: { sale_status: "CANCELLED", balance_amount: 0 },
    });
    const row = await tx.sales.findUnique({ where: { id }, select: saleSelect });
    return mapSale(row);
  });
}
