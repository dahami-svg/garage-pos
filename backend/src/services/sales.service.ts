import { prisma } from "../config/prisma";
import { applyStockDelta, nextCode, toCondition, toMoney, toPositiveInt } from "./stock.service";
import { createInvoiceForSale } from "./salesInvoice.service";

const include = {
  customers: true,
  sale_items: { include: { parts: { include: { part_stock: true } } } },
} as const;

function mapSale(row: any) {
  return {
    numericId: row.id.toString(),
    id: row.sale_code,
    code: row.sale_code,
    customerId: row.customer_id ? row.customer_id.toString() : null,
    customer: row.customers?.full_name ?? "Walk-in Customer",
    phone: row.customers?.phone ?? "",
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

export async function listSales() {
  const rows = await prisma.sales.findMany({ include, orderBy: [{ sale_date: "desc" }, { id: "desc" }] });
  return rows.map(mapSale);
}

export async function getSaleById(id: bigint) {
  const row = await prisma.sales.findUnique({ where: { id }, include });
  return row ? mapSale(row) : null;
}

export async function createSale(input: any, userId?: bigint) {
  const items = normalizeItems(input.items ?? []);
  const discount = toMoney(input.discount ?? 0, "Discount");
  const paidAmount = toMoney(input.paidAmount ?? 0, "Paid amount");
  const subtotal = Math.round(items.reduce((s, i) => s + i.subtotal, 0) * 100) / 100;
  const total = Math.max(0, Math.round((subtotal - discount) * 100) / 100);
  const paid = Math.min(total, Math.max(0, paidAmount));
  const balance = Math.round((total - paid) * 100) / 100;
  const status = String(input.status ?? "COMPLETED").toUpperCase() === "DRAFT" ? "DRAFT" : "COMPLETED";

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
        sale_items: { create: items.map((it) => ({ part_id: it.partId, condition_type: it.condition as any, quantity: it.quantity, unit_price: it.unitPrice, subtotal: it.subtotal })) },
      },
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
        customer_id: customerId,
        sale_date: sale.sale_date,
        subtotal,
        discount,
        total_amount: total,
        paid_amount: paid,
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

    const row = await tx.sales.findUnique({ where: { id: sale.id }, include });
    return mapSale(row);
  });
}

export async function recordSalePayment(id: bigint, input: any, _userId?: bigint) {
  const amount = toMoney(input.amount, "Payment amount");
  if (amount <= 0) throw new Error("Payment amount must be greater than zero.");

  return prisma.$transaction(async (tx) => {
    const sale = await tx.sales.findUnique({ where: { id } });
    if (!sale) throw new Error("Sale not found.");
    if (sale.sale_status === "CANCELLED") {
      throw new Error("Cancelled sales cannot receive payments.");
    }

    const total = Number(sale.total_amount);
    const alreadyPaid = Number(sale.paid_amount);
    const balance = Math.max(0, Math.round((total - alreadyPaid) * 100) / 100);
    if (balance <= 0) throw new Error("This sale is already fully paid.");
    if (amount > balance) {
      throw new Error(`Payment exceeds the outstanding balance (${balance}).`);
    }

    const newPaid = Math.round((alreadyPaid + amount) * 100) / 100;
    await tx.sales.update({
      where: { id },
      data: {
        paid_amount: newPaid,
        balance_amount: Math.round((total - newPaid) * 100) / 100,
      },
    });

    const row = await tx.sales.findUnique({ where: { id }, include });
    return mapSale(row);
  });
}

export async function cancelSale(id: bigint, userId?: bigint) {
  return prisma.$transaction(async (tx) => {
    const sale = await tx.sales.findUnique({ where: { id }, include: { sale_items: true } });
    if (!sale) throw new Error("Sale not found.");
    if (sale.sale_status === "CANCELLED") {
      const row = await tx.sales.findUnique({ where: { id }, include });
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
    await tx.sales.update({ where: { id }, data: { sale_status: "CANCELLED" } });
    const row = await tx.sales.findUnique({ where: { id }, include });
    return mapSale(row);
  });
}
