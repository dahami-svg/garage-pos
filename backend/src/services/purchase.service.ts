import { prisma } from "../config/prisma";
import { nextCode as nextGenericCode } from "../utils/http";
import { createPart, listParts } from "./inventory.service";
import {
  applyStockDelta,
  nextCode,
  toCondition,
  toMoney,
  toNonNegativeInt,
  toPositiveInt,
} from "./stock.service";
import { createSupplier as createSupplierRecord } from "./supplier.service";

const SRI_LANKA_TIME_ZONE = "Asia/Colombo";

/** Today's business date in Sri Lanka as `YYYY-MM-DD` (never shifts with UTC). */
export function todayInSriLanka(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: SRI_LANKA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Parses a date-only value into a stable UTC midnight date (avoids UTC offsets). */
export function parseDateOnly(value: unknown): Date | null {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (match) {
    return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  }
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toDateOnly(value: Date | string | null | undefined): string {
  if (!value) return "";
  if (typeof value === "string") return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

/** Auto-generated invoice number derived from the unique purchase reference. */
function invoiceNumberFor(purchaseCode: string): string {
  return `INV-${purchaseCode}`;
}

export async function getNextPurchaseReferences(tx: any = prisma) {
  const purchaseCode = await nextCode(tx, "purchases", "purchase_code", "PUR");
  return { purchaseCode, invoiceNumber: invoiceNumberFor(purchaseCode) };
}

/**
 * Creates a supplier directly from the purchase screen so a purchase can be
 * recorded without leaving the form. Delegates to the shared supplier service
 * so codes, validation and audit stay consistent with Supplier Management.
 */
export const createSupplier = createSupplierRecord;

/**
 * Creates a spare part record directly from the purchase screen. Opening stock
 * stays at zero because stock is increased when the purchase is received.
 */
export async function createPurchasePart(input: any, userId?: bigint) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new Error("Part name is required.");
  const condition = toCondition(input.condition ?? "BRAND_NEW");
  const purchasePrice = toMoney(input.purchasePrice ?? 0, "Purchase price");
  const sellingPrice = toMoney(input.sellingPrice ?? 0, "Selling price");
  const minimumStock = toNonNegativeInt(input.minimumStock ?? 0, "Minimum stock");
  const rackNo = String(input.rackNo ?? "").trim() || null;

  const part = await createPart(
    {
      code: String(input.code ?? "").trim() || undefined,
      name,
      category: input.category,
      brand: input.brand,
      description: input.description,
      purchasePrice,
      sellingPrice,
      minimumStock,
      openingQty: 0,
      condition,
      rackNo: rackNo ?? undefined,
      supplierId: input.supplierId || undefined,
    },
    userId,
  );
  if (!part) throw new Error("Unable to create the spare part.");

  return {
    id: part.numericId,
    numericId: part.numericId,
    code: part.code,
    name: part.name,
    category: part.category,
    brand: part.brand,
    condition,
    purchasePrice: part.purchasePrice,
    sellingPrice: part.sellingPrice,
    newQty: part.newQty,
    reconQty: part.reconQty,
    newRack: part.newRack,
    reconRack: part.reconRack,
  };
}

export async function listPurchasePartOptions(search?: string) {
  const parts = await listParts({ search, activeOnly: true });
  return parts.slice(0, 500).map((part) => ({
    id: part.numericId,
    numericId: part.numericId,
    code: part.code,
    name: part.name,
    category: part.category,
    brand: part.brand,
    condition: part.newQty > 0 || part.reconQty === 0 ? "BRAND_NEW" : "RECONDITIONED",
    purchasePrice: part.purchasePrice,
    sellingPrice: part.sellingPrice,
    newQty: part.newQty,
    reconQty: part.reconQty,
    newRack: part.newRack,
    reconRack: part.reconRack,
  }));
}

function mapPurchase(row: any) {
  return {
    numericId: row.id.toString(),
    id: row.purchase_code,
    code: row.purchase_code,
    purchaseType: row.purchase_type === "DIRECT_BUY" ? "DIRECT_BUY" : "SUPPLIER",
    supplierId: row.supplier_id.toString(),
    supplier: row.suppliers?.supplier_name ?? "",
    supplierPhone: row.suppliers?.phone ?? "",
    reference: row.purchase_code,
    invoiceNumber: row.invoice_number ?? "",
    date: toDateOnly(row.purchase_date),
    dueDate: toDateOnly(row.due_date),
    subtotal: Number(row.subtotal ?? 0),
    discount: Number(row.discount ?? 0),
    total: Number(row.total_amount ?? 0),
    paid: Number(row.paid_amount ?? 0),
    balance: Number(row.balance_amount ?? 0),
    status: row.purchase_status,
    purchaseStatus: row.purchase_status,
    received: row.purchase_status === "RECEIVED",
    paymentStatus: row.payment_status,
    notes: row.notes ?? "",
    items: (row.purchase_items ?? []).map((it: any) => ({
      id: it.id.toString(),
      partId: it.part_id.toString(),
      code: it.parts?.part_code ?? "",
      name: it.parts?.part_name ?? "",
      category: it.parts?.category ?? "",
      brand: it.parts?.brand ?? "",
      condition: it.condition_type,
      quantity: Number(it.quantity ?? 0),
      unitCost: Number(it.unit_cost ?? 0),
      sellingPrice: Number(it.selling_price ?? 0),
      subtotal: Number(it.subtotal ?? 0),
      rackNumber: (it.parts?.part_stock ?? []).find((s: any) => s.condition_type === it.condition_type)?.rack_number ?? "",
    })),
  };
}

const purchaseSelect = {
  id: true,
  purchase_code: true,
  purchase_type: true,
  supplier_id: true,
  invoice_number: true,
  purchase_date: true,
  due_date: true,
  subtotal: true,
  discount: true,
  total_amount: true,
  paid_amount: true,
  balance_amount: true,
  payment_status: true,
  purchase_status: true,
  notes: true,
  suppliers: { select: { supplier_name: true, phone: true } },
  purchase_items: {
    select: {
      id: true,
      part_id: true,
      condition_type: true,
      quantity: true,
      unit_cost: true,
      selling_price: true,
      subtotal: true,
      parts: {
        select: {
          part_code: true,
          part_name: true,
          category: true,
          brand: true,
          part_stock: { select: { condition_type: true, rack_number: true } },
        },
      },
    },
  },
} as const;

async function hasReceivedMovements(tx: any, purchaseId: bigint) {
  const found = await tx.stock_movements.findFirst({
    where: { reference_type: "PURCHASE", reference_id: purchaseId, movement_type: { in: ["PURCHASE", "PURCHASE_RETURN"] } },
    select: { id: true },
  });
  return Boolean(found);
}

function normalizeItems(items: any[]) {
  if (!Array.isArray(items) || items.length === 0) throw new Error("At least one purchase item is required.");
  const merged = new Map<string, any>();
  for (const it of items) {
    const rawPartId = String(it.partId ?? "").trim();
    if (!rawPartId) throw new Error("Part is required.");
    let partId: bigint;
    try {
      partId = BigInt(rawPartId);
    } catch {
      throw new Error("One or more selected parts are invalid.");
    }
    const quantity = toPositiveInt(it.quantity, "Quantity");
    const unitCost = toMoney(it.unitCost ?? 0, "Unit cost");
    const sellingPrice = toMoney(it.sellingPrice ?? 0, "Selling price");
    const condition = toCondition(it.condition);
    const rackNumber = String(it.rackNumber ?? "").trim() || null;
    const key = `${partId.toString()}|${condition}`;
    const existing = merged.get(key);
    if (existing) {
      existing.quantity += quantity;
      existing.unitCost = unitCost;
      existing.sellingPrice = sellingPrice;
      existing.rackNumber = rackNumber ?? existing.rackNumber;
      existing.subtotal = Math.round(existing.quantity * existing.unitCost * 100) / 100;
    } else {
      merged.set(key, {
        partId,
        condition,
        quantity,
        unitCost,
        sellingPrice,
        subtotal: Math.round(quantity * unitCost * 100) / 100,
        rackNumber,
      });
    }
  }
  return Array.from(merged.values());
}

function totals(items: any[], discount: number, additional: number, paid: number) {
  const subtotal = Math.round(items.reduce((s, i) => s + i.subtotal, 0) * 100) / 100;
  const total = Math.max(0, Math.round((subtotal - discount + additional) * 100) / 100);
  const paidAmt = Math.min(total, Math.max(0, paid));
  const balance = Math.round((total - paidAmt) * 100) / 100;
  const paymentStatus = paidAmt <= 0 ? "UNPAID" : paidAmt < total ? "PARTIAL" : "PAID";
  return { subtotal, total, paidAmt, balance, paymentStatus };
}

export async function listPurchases() {
  const rows = await prisma.purchases.findMany({ select: purchaseSelect, orderBy: [{ purchase_date: "desc" }, { id: "desc" }], take: 300 });
  return rows.map(mapPurchase);
}

export async function getPurchaseById(id: bigint) {
  const row = await prisma.purchases.findUnique({ where: { id }, select: purchaseSelect });
  return row ? mapPurchase(row) : null;
}

function normalizePurchaseType(value: unknown): "SUPPLIER" | "DIRECT_BUY" {
  return String(value ?? "").trim().toUpperCase() === "DIRECT_BUY" ? "DIRECT_BUY" : "SUPPLIER";
}

async function ensureDirectBuySupplier(tx: any) {
  const existing = await tx.suppliers.findFirst({
    where: { supplier_name: "Direct Buy (Walk-in Shop)" },
    select: { id: true },
  });
  if (existing) return existing.id as bigint;
  const code = await nextGenericCode("suppliers", "supplier_code", "SUP");
  const created = await tx.suppliers.create({
    data: {
      supplier_code: code,
      supplier_name: "Direct Buy (Walk-in Shop)",
      contact_person: null,
      phone: "-",
      email: null,
      address: null,
      is_active: true,
      notes: "System supplier used for direct shop purchases.",
    },
    select: { id: true },
  });
  return created.id as bigint;
}

async function resolveSupplierId(tx: any, input: any, purchaseType: "SUPPLIER" | "DIRECT_BUY", fallback?: bigint | null) {
  const raw = String(input.supplierId ?? "").trim();
  if (raw) {
    let supplierId: bigint;
    try {
      supplierId = BigInt(raw);
    } catch {
      throw new Error("Selected supplier is invalid.");
    }
    const supplier = await tx.suppliers.findUnique({ where: { id: supplierId } });
    if (!supplier) throw new Error("Supplier not found.");
    return supplierId;
  }
  if (purchaseType === "DIRECT_BUY") {
    if (fallback) return fallback;
    return ensureDirectBuySupplier(tx);
  }
  throw new Error("Supplier not found.");
}

export async function createPurchase(input: any, userId?: bigint) {
  const items = normalizeItems(input.items ?? []);
  const discount = toMoney(input.discount ?? 0, "Discount");
  const additional = toMoney(input.additionalCharges ?? 0, "Additional charges");
  const paid = toMoney(input.paidAmount ?? 0, "Paid amount");
  const t = totals(items, discount, additional, paid);
  const receiveNow = Boolean(input.receiveNow);
  const status = receiveNow ? "RECEIVED" : String(input.status ?? "DRAFT").toUpperCase() === "CANCELLED" ? "CANCELLED" : "DRAFT";
  const purchaseType = normalizePurchaseType(input.purchaseType);

  return prisma.$transaction(async (tx) => {
    const supplierId = await resolveSupplierId(tx, input, purchaseType);
    for (const it of items) {
      const part = await tx.parts.findUnique({ where: { id: it.partId } });
      if (!part) throw new Error("One or more selected parts were not found.");
    }
    // Purchase code (reference) and invoice number are always generated on the
    // server so they are unique and cannot be rewritten from the client.
    const { purchaseCode: code, invoiceNumber } = await getNextPurchaseReferences(tx);
    const purchaseDate = parseDateOnly(input.date) ?? parseDateOnly(todayInSriLanka())!;
    const purchase = await tx.purchases.create({
      data: {
        purchase_code: code,
        purchase_type: purchaseType,
        supplier_id: supplierId,
        invoice_number: invoiceNumber,
        purchase_date: purchaseDate,
        due_date: parseDateOnly(input.dueDate),
        subtotal: t.subtotal,
        discount,
        additional_charges: additional,
        total_amount: t.total,
        paid_amount: t.paidAmt,
        balance_amount: t.balance,
        payment_status: t.paymentStatus as any,
        purchase_status: status as any,
        notes: String(input.notes ?? "").trim() || null,
        created_by: userId ?? null,
      },
    });
    await tx.purchase_items.createMany({
      data: items.map((it) => ({
        purchase_id: purchase.id,
        part_id: it.partId,
        condition_type: it.condition as any,
        quantity: it.quantity,
        unit_cost: it.unitCost,
        selling_price: it.sellingPrice,
        subtotal: it.subtotal,
      })),
    });

    if (receiveNow) {
      const rackByKey = new Map<string, string | null>();
      for (const it of items) {
        rackByKey.set(`${it.partId.toString()}|${it.condition}`, it.rackNumber ?? null);
      }
      await applyReceive(tx, purchase.id, userId, rackByKey);
    }

    const row = await tx.purchases.findUnique({ where: { id: purchase.id }, select: purchaseSelect });
    return mapPurchase(row);
  });
}

async function applyReceive(tx: any, purchaseId: bigint, userId?: bigint, rackByKey?: Map<string, string | null>) {
  const purchase = await tx.purchases.findUnique({ where: { id: purchaseId }, include: { purchase_items: true } });
  if (!purchase) throw new Error("Purchase not found.");
  const already = await hasReceivedMovements(tx, purchaseId);
  if (already) return { already: true }; // idempotent
  for (const item of purchase.purchase_items) {
    await applyStockDelta({
      tx,
      partId: item.part_id,
      condition: item.condition_type,
      delta: Number(item.quantity),
      movementType: "PURCHASE",
      referenceType: "PURCHASE",
      referenceId: purchaseId,
      reason: `Purchase received ${purchase.purchase_code}`,
      userId: userId ?? null,
      rackNumber: rackByKey?.get(`${item.part_id.toString()}|${item.condition_type}`) ?? null,
    });
    // update latest cost/selling if provided
    if (Number(item.unit_cost) > 0 || Number(item.selling_price) > 0) {
      await tx.parts.update({ where: { id: item.part_id }, data: {
        ...(Number(item.unit_cost) > 0 ? { purchase_price: item.unit_cost } : {}),
        ...(Number(item.selling_price) > 0 ? { selling_price: item.selling_price } : {}),
      } });
    }
  }
  return { already: false };
}

export async function receivePurchase(id: bigint, userId?: bigint) {
  return prisma.$transaction(async (tx) => {
    const purchase = await tx.purchases.findUnique({ where: { id }, select: purchaseSelect });
    if (!purchase) throw new Error("Purchase not found.");
    if (purchase.purchase_status === "CANCELLED") throw new Error("Cancelled purchases cannot be received.");
    const result = await applyReceive(tx, id, userId);
    if (purchase.purchase_status !== "RECEIVED") {
      await tx.purchases.update({ where: { id }, data: { purchase_status: "RECEIVED", updated_at: new Date() } });
    }
    const row = await tx.purchases.findUnique({ where: { id }, select: purchaseSelect });
    return { purchase: mapPurchase(row), alreadyReceived: result.already };
  });
}

export async function cancelPurchase(id: bigint, userId?: bigint) {
  return prisma.$transaction(async (tx) => {
    const purchase = await tx.purchases.findUnique({ where: { id }, select: { ...purchaseSelect, purchase_items: { select: { id: true, part_id: true, condition_type: true, quantity: true, unit_cost: true, selling_price: true, subtotal: true } } } });
    if (!purchase) throw new Error("Purchase not found.");
    if (purchase.purchase_status === "CANCELLED") {
      const row = await tx.purchases.findUnique({ where: { id }, select: purchaseSelect });
      return mapPurchase(row);
    }
    const wasReceived = purchase.purchase_status === "RECEIVED" || await hasReceivedMovements(tx, id);
    if (wasReceived) {
      // reverse stock only if not already reversed
      const reversed = await tx.stock_movements.findFirst({
        where: { reference_type: "PURCHASE_REVERSAL", reference_id: id, movement_type: "PURCHASE_RETURN" },
        select: { id: true },
      });
      if (!reversed) {
        for (const item of purchase.purchase_items) {
          await applyStockDelta({
            tx,
            partId: item.part_id,
            condition: item.condition_type,
            delta: -Number(item.quantity),
            movementType: "PURCHASE_RETURN",
            referenceType: "PURCHASE_REVERSAL",
            referenceId: id,
            reason: `Purchase cancelled/reversed ${purchase.purchase_code}`,
            userId: userId ?? null,
          });
        }
      }
    }
    await tx.purchases.update({ where: { id }, data: { purchase_status: "CANCELLED", updated_at: new Date() } });
    const row = await tx.purchases.findUnique({ where: { id }, select: purchaseSelect });
    return mapPurchase(row);
  });
}

export async function updatePurchase(id: bigint, input: any, userId?: bigint) {
  const items = normalizeItems(input.items ?? []);
  const discount = toMoney(input.discount ?? 0, "Discount");
  const additional = toMoney(input.additionalCharges ?? 0, "Additional charges");
  const paid = toMoney(input.paidAmount ?? 0, "Paid amount");
  const t = totals(items, discount, additional, paid);
  const desiredStatus = String(input.status ?? "").toUpperCase();

  return prisma.$transaction(async (tx) => {
    const existing = await tx.purchases.findUnique({ where: { id }, select: { ...purchaseSelect, purchase_items: { select: { id: true, part_id: true, condition_type: true, quantity: true, unit_cost: true, selling_price: true, subtotal: true } } } });
    if (!existing) throw new Error("Purchase not found.");
    if (existing.purchase_status === "CANCELLED") throw new Error("Cancelled purchases cannot be edited.");

    // Once payments have been recorded, the paid amount must come from the
    // payment ledger. Otherwise editing the form could silently overwrite
    // paid_amount and break the audit trail.
    const paymentSum = await tx.purchase_payments.aggregate({
      where: { purchase_id: id },
      _sum: { amount: true },
    });
    const ledgerPaid = Math.round(Number(paymentSum._sum.amount ?? 0) * 100) / 100;
    const effectivePaid = ledgerPaid > 0 ? ledgerPaid : t.paidAmt;
    const effectiveBalance = Math.max(0, Math.round((t.total - effectivePaid) * 100) / 100);
    const effectivePaymentStatus =
      effectivePaid <= 0 ? "UNPAID" : effectivePaid < t.total ? "PARTIAL" : "PAID";

    const wasReceived = existing.purchase_status === "RECEIVED" || await hasReceivedMovements(tx, id);
    const rackByKey = new Map<string, string | null>();
    for (const it of items) {
      rackByKey.set(`${it.partId.toString()}|${it.condition}`, it.rackNumber ?? null);
    }
    const purchaseType = normalizePurchaseType(input.purchaseType ?? (existing as any).purchase_type);
    const supplierId = await resolveSupplierId(tx, input, purchaseType, existing.supplier_id);

    if (wasReceived) {
      // reconcile by delta per part+condition
      const oldMap = new Map<string, { partId: bigint; condition: any; qty: number }>();
      for (const it of existing.purchase_items) {
        const k = `${it.part_id.toString()}|${it.condition_type}`;
        const prev = oldMap.get(k);
        oldMap.set(k, { partId: it.part_id, condition: it.condition_type, qty: (prev?.qty ?? 0) + Number(it.quantity) });
      }
      const newMap = new Map<string, { partId: bigint; condition: any; qty: number }>();
      for (const it of items) {
        const k = `${it.partId.toString()}|${it.condition}`;
        const prev = newMap.get(k);
        newMap.set(k, { partId: it.partId, condition: it.condition, qty: (prev?.qty ?? 0) + Number(it.quantity) });
      }
      const keys = new Set([...oldMap.keys(), ...newMap.keys()]);
      for (const k of keys) {
        const oldE = oldMap.get(k);
        const newE = newMap.get(k);
        const delta = (newE?.qty ?? 0) - (oldE?.qty ?? 0);
        if (delta === 0) continue;
        const ref = (newE ?? oldE)!;
        await applyStockDelta({
          tx,
          partId: ref.partId,
          condition: ref.condition,
          delta,
          movementType: delta > 0 ? "PURCHASE" : "PURCHASE_RETURN",
          referenceType: "PURCHASE_EDIT",
          referenceId: id,
          reason: `Purchase edited ${existing.purchase_code}`,
          userId: userId ?? null,
          rackNumber: rackByKey.get(k) ?? null,
        });
      }
    }

    await tx.purchase_items.deleteMany({ where: { purchase_id: id } });
    await tx.purchases.update({
      where: { id },
      data: {
        purchase_type: purchaseType,
        supplier_id: supplierId,
        purchase_date: parseDateOnly(input.date) ?? existing.purchase_date,
        due_date: parseDateOnly(input.dueDate),
        subtotal: t.subtotal,
        discount,
        additional_charges: additional,
        total_amount: t.total,
        paid_amount: effectivePaid,
        balance_amount: effectiveBalance,
        payment_status: effectivePaymentStatus as any,
        notes: String(input.notes ?? "").trim() || null,
        updated_at: new Date(),
      },
    });
    await tx.purchase_items.createMany({
      data: items.map((it) => ({
        purchase_id: id,
        part_id: it.partId,
        condition_type: it.condition as any,
        quantity: it.quantity,
        unit_cost: it.unitCost,
        selling_price: it.sellingPrice,
        subtotal: it.subtotal,
      })),
    });

    const shouldReceive = !wasReceived && (desiredStatus === "RECEIVED" || Boolean(input.receiveNow));
    if (shouldReceive) {
      await applyReceive(tx, id, userId, rackByKey);
      await tx.purchases.update({ where: { id }, data: { purchase_status: "RECEIVED", updated_at: new Date() } });
    } else if (!wasReceived && desiredStatus === "CANCELLED") {
      await tx.purchases.update({ where: { id }, data: { purchase_status: "CANCELLED", updated_at: new Date() } });
    }

    const row = await tx.purchases.findUnique({ where: { id }, select: purchaseSelect });
    return mapPurchase(row);
  });
}


const PAYMENT_METHODS = ["CASH", "CARD", "BANK_TRANSFER", "CHEQUE", "OTHER"] as const;

function normalizePaymentMethod(value: unknown): (typeof PAYMENT_METHODS)[number] {
  const raw = String(value ?? "CASH")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
  return (PAYMENT_METHODS as readonly string[]).includes(raw)
    ? (raw as (typeof PAYMENT_METHODS)[number])
    : "OTHER";
}

export async function recordPurchasePayment(id: bigint, input: any, userId?: bigint) {
  const amount = toMoney(input.amount, "Payment amount");
  if (amount <= 0) throw new Error("Payment amount must be greater than zero.");
  const method = normalizePaymentMethod(input.method ?? input.paymentMethod);

  return prisma.$transaction(async (tx) => {
    // MongoDB has no SELECT ... FOR UPDATE; the Prisma transaction keeps the
    // balance check and ledger update atomic.
    const purchase = await tx.purchases.findUnique({ where: { id } });
    if (!purchase) throw new Error("Purchase not found.");
    if (purchase.purchase_status === "CANCELLED") {
      throw new Error("Cancelled purchases cannot receive payments.");
    }

    const total = Number(purchase.total_amount);
    const alreadyPaid = Number(purchase.paid_amount);
    const balance = Math.max(0, Math.round((total - alreadyPaid) * 100) / 100);
    if (balance <= 0) throw new Error("This purchase is already fully paid.");
    if (amount > balance) {
      throw new Error(`Payment exceeds the outstanding balance (${balance}).`);
    }

    const newPaid = Math.round((alreadyPaid + amount) * 100) / 100;
    const newBalance = Math.round((total - newPaid) * 100) / 100;
    const paymentStatus = newPaid <= 0 ? "UNPAID" : newPaid < total ? "PARTIAL" : "PAID";

    const max = await tx.purchase_payments.aggregate({ _max: { id: true } });
    let n = Number(max?._max?.id ?? 0) + 1;
    let code = `PPY-${String(n).padStart(4, "0")}`;
    while (await tx.purchase_payments.findUnique({ where: { payment_code: code } })) {
      n += 1;
      code = `PPY-${String(n).padStart(4, "0")}`;
    }

    await tx.purchase_payments.create({
      data: {
        payment_code: code,
        purchase_id: id,
        amount,
        payment_method: method as any,
        payment_date: new Date(),
        reference_number: String(input.reference ?? "").trim() || null,
        notes: String(input.notes ?? "").trim() || null,
        received_by: userId ?? null,
      },
    });

    await tx.purchases.update({
      where: { id },
      data: {
        paid_amount: newPaid,
        balance_amount: newBalance,
        payment_status: paymentStatus as any,
        updated_at: new Date(),
      },
    });

    const row = await tx.purchases.findUnique({ where: { id }, select: purchaseSelect });
    return mapPurchase(row);
  });
}

export async function listSuppliers() {
  const rows = await prisma.suppliers.findMany({ where: { is_active: true }, orderBy: { supplier_name: "asc" } });
  return rows.map((s) => ({ id: s.id.toString(), code: s.supplier_code, name: s.supplier_name, phone: s.phone ?? "" }));
}
