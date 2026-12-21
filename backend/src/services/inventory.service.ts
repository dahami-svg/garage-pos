import { prisma } from "../config/prisma";
import {
  applyStockDelta,
  conditionLabel,
  mapStockStatus,
  nextCode,
  toCondition,
  toMoney,
  toNonNegativeInt,
  toPositiveInt,
  type Condition,
} from "./stock.service";

export type PartListItem = {
  numericId: string;
  id: string;
  code: string;
  name: string;
  category: string;
  brand: string;
  description: string;
  sellingPrice: number;
  purchasePrice: number;
  minimumStock: number;
  active: boolean;
  supplierId: string | null;
  supplierName: string;
  newQty: number;
  reconQty: number;
  newRack: string;
  reconRack: string;
  totalQty: number;
  availableQty: number;
  stockStatus: string;
};

function mapPart(row: any): PartListItem {
  const stocks = row.part_stock ?? [];
  const newStock = stocks.find((s: any) => s.condition_type === "BRAND_NEW");
  const reconStock = stocks.find((s: any) => s.condition_type === "RECONDITIONED");
  const newQty = Number(newStock?.quantity ?? 0);
  const reconQty = Number(reconStock?.quantity ?? 0);
  const totalQty = newQty + reconQty;
  return {
    numericId: row.id.toString(),
    id: row.part_code,
    code: row.part_code,
    name: row.part_name,
    category: row.category ?? "",
    brand: row.brand ?? "",
    description: row.description ?? "",
    sellingPrice: Number(row.selling_price ?? 0),
    purchasePrice: Number(row.purchase_price ?? 0),
    minimumStock: Number(row.minimum_stock ?? 0),
    active: Boolean(row.is_active),
    supplierId: row.supplier_id ? row.supplier_id.toString() : null,
    supplierName: row.supplier?.supplier_name ?? "",
    newQty,
    reconQty,
    newRack: newStock?.rack_number ?? "",
    reconRack: reconStock?.rack_number ?? "",
    totalQty,
    availableQty: totalQty,
    stockStatus: mapStockStatus(totalQty, Number(row.minimum_stock ?? 0), Boolean(row.is_active)),
  };
}

const partSelect = {
  id: true,
  part_code: true,
  part_name: true,
  category: true,
  brand: true,
  description: true,
  selling_price: true,
  purchase_price: true,
  minimum_stock: true,
  is_active: true,
  supplier_id: true,
  supplier: { select: { supplier_name: true } },
  part_stock: { select: { condition_type: true, quantity: true, rack_number: true } },
} as const;

export async function listParts(opts: { search?: string; activeOnly?: boolean } = {}) {
  const where: any = {};
  if (opts.activeOnly) where.is_active = true;
  if (opts.search?.trim()) {
    const q = opts.search.trim();
    where.OR = [
      { part_code: { contains: q } },
      { part_name: { contains: q } },
      { category: { contains: q } },
      { brand: { contains: q } },
    ];
  }
  const rows = await prisma.parts.findMany({ where, select: partSelect, orderBy: { part_name: "asc" }, take: 1000 });
  return rows.map(mapPart);
}

export async function getPartById(id: bigint) {
  const row = await prisma.parts.findUnique({ where: { id }, select: partSelect });
  return row ? mapPart(row) : null;
}

export async function createPart(input: any, userId?: bigint) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new Error("Part name is required.");
  const codeInput = String(input.code ?? "").trim();
  const partCode = codeInput || (await nextCode(prisma as any, "parts" as any, "part_code" as any, "PRT"));
  // fallback manual nextCode since helper expects tx; do direct
  const code = codeInput || await (async () => {
    const max = await prisma.parts.aggregate({ _max: { id: true } });
    let n = Number(max?._max?.id ?? 0) + 1;
    for (;;) {
      const c = `PRT-${String(n).padStart(4, "0")}`;
      const exists = await prisma.parts.findUnique({ where: { part_code: c } });
      if (!exists) return c;
      n++;
    }
  })();

  const existing = await prisma.parts.findUnique({ where: { part_code: code } });
  if (existing) throw new Error(`Part code ${code} already exists.`);

  const purchasePrice = toMoney(input.purchasePrice ?? 0, "Purchase price");
  const sellingPrice = toMoney(input.sellingPrice ?? 0, "Selling price");
  const minimumStock = toNonNegativeInt(input.minimumStock ?? 0, "Minimum stock");
  const openingQty = toNonNegativeInt(input.openingQty ?? 0, "Opening quantity");
  const condition = input.condition ? toCondition(input.condition) : null;
  const rackNo = String(input.rackNo ?? "").trim() || null;
  const supplierId = input.supplierId ? BigInt(String(input.supplierId)) : null;

  const created = await prisma.$transaction(async (tx) => {
    const part = await tx.parts.create({
      data: {
        part_code: code,
        part_name: name,
        category: String(input.category ?? "").trim() || null,
        brand: String(input.brand ?? "").trim() || null,
        description: String(input.description ?? "").trim() || null,
        purchase_price: purchasePrice,
        selling_price: sellingPrice,
        minimum_stock: minimumStock,
        supplier_id: supplierId,
        is_active: input.active === false ? false : true,
      },
    });

    // Ensure both condition rows exist for consistent inventory.
    await tx.part_stock.createMany({
      data: [
        { part_id: part.id, condition_type: "BRAND_NEW", quantity: 0, rack_number: input.newRack ? String(input.newRack) : rackNo && condition === "BRAND_NEW" ? rackNo : null },
        { part_id: part.id, condition_type: "RECONDITIONED", quantity: 0, rack_number: input.reconRack ? String(input.reconRack) : rackNo && condition === "RECONDITIONED" ? rackNo : null },
      ],
    });

    if (openingQty > 0 && condition) {
      await applyStockDelta({
        tx,
        partId: part.id,
        condition,
        delta: openingQty,
        movementType: "ADJUSTMENT_IN",
        referenceType: "PART_OPENING_STOCK",
        referenceId: part.id,
        reason: "Opening stock",
        userId: userId ?? null,
        rackNumber: rackNo,
      });
    } else if (rackNo && condition) {
      await tx.part_stock.update({
        where: { part_id_condition_type: { part_id: part.id, condition_type: condition } },
        data: { rack_number: rackNo },
      });
    }

    return part;
  });

  return getPartById(created.id);
}

export async function updatePart(id: bigint, input: any) {
  const existing = await prisma.parts.findUnique({ where: { id } });
  if (!existing) throw new Error("Part not found.");
  const data: any = { updated_at: new Date() };
  if (input.name !== undefined) {
    const name = String(input.name).trim();
    if (!name) throw new Error("Part name is required.");
    data.part_name = name;
  }
  if (input.category !== undefined) data.category = String(input.category).trim() || null;
  if (input.brand !== undefined) data.brand = String(input.brand).trim() || null;
  if (input.description !== undefined) data.description = String(input.description).trim() || null;
  if (input.purchasePrice !== undefined) data.purchase_price = toMoney(input.purchasePrice, "Purchase price");
  if (input.sellingPrice !== undefined) data.selling_price = toMoney(input.sellingPrice, "Selling price");
  if (input.minimumStock !== undefined) data.minimum_stock = toNonNegativeInt(input.minimumStock, "Minimum stock");
  if (input.supplierId !== undefined) data.supplier_id = input.supplierId ? BigInt(String(input.supplierId)) : null;
  if (input.active !== undefined) data.is_active = Boolean(input.active);

  await prisma.$transaction(async (tx) => {
    await tx.parts.update({ where: { id }, data });
    if (input.newRack !== undefined) {
      await tx.part_stock.upsert({
        where: { part_id_condition_type: { part_id: id, condition_type: "BRAND_NEW" } },
        update: { rack_number: String(input.newRack || "") || null },
        create: { part_id: id, condition_type: "BRAND_NEW", quantity: 0, rack_number: String(input.newRack || "") || null },
      });
    }
    if (input.reconRack !== undefined) {
      await tx.part_stock.upsert({
        where: { part_id_condition_type: { part_id: id, condition_type: "RECONDITIONED" } },
        update: { rack_number: String(input.reconRack || "") || null },
        create: { part_id: id, condition_type: "RECONDITIONED", quantity: 0, rack_number: String(input.reconRack || "") || null },
      });
    }
  });
  return getPartById(id);
}

const recentAdjustmentRequests = new Map<string, { at: number; result: any }>();

export async function adjustStock(input: any, userId?: bigint) {
  const partId = BigInt(String(input.partId ?? ""));
  const condition = toCondition(input.condition);
  const direction = String(input.direction ?? "").toUpperCase();
  const quantity = toPositiveInt(input.quantity, "Adjustment quantity");
  const reason = String(input.reason ?? "").trim() || "Manual stock adjustment";
  const notes = String(input.notes ?? "").trim();
  const requestId = String(input.requestId ?? "").trim();

  const normalizedDirection = ["INCREASE", "STOCK_INCREASE", "IN", "ADD"].includes(direction)
    ? "INCREASE"
    : ["DECREASE", "STOCK_DECREASE", "OUT", "REMOVE"].includes(direction)
      ? "DECREASE"
      : "";
  if (!normalizedDirection) {
    throw new Error("Adjustment direction must be INCREASE or DECREASE.");
  }

  // Idempotency guard: a repeated submission with the same requestId returns the
  // original result instead of moving stock twice.
  if (requestId) {
    const cached = recentAdjustmentRequests.get(requestId);
    if (cached && Date.now() - cached.at < 60_000) return cached.result;
  }

  const delta = normalizedDirection === "DECREASE" ? -quantity : quantity;
  const movementType = delta > 0 ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT";

  const result = await prisma.$transaction(async (tx) => {
    const part = await tx.parts.findUnique({ where: { id: partId } });
    if (!part) throw new Error("Part not found.");
    if (!part.is_active) throw new Error("Inactive parts cannot be adjusted.");

    const max = await tx.stock_adjustments.aggregate({ _max: { id: true } });
    let n = Number(max?._max?.id ?? 0) + 1;
    let code = `ADJ-${String(n).padStart(4, "0")}`;
    while (await tx.stock_adjustments.findUnique({ where: { adjustment_code: code } })) { n++; code = `ADJ-${String(n).padStart(4, "0")}`; }

    const adjustment = await tx.stock_adjustments.create({
      data: {
        adjustment_code: code,
        adjustment_date: new Date(),
        reason,
        notes: notes || null,
        created_by: userId ?? null,
      },
    });

    const movement = await applyStockDelta({
      tx,
      partId,
      condition,
      delta,
      movementType,
      referenceType: "STOCK_ADJUSTMENT",
      referenceId: adjustment.id,
      reason: notes ? `${reason} - ${notes}` : reason,
      userId: userId ?? null,
    });

    await tx.stock_adjustment_items.create({
      data: {
        adjustment_id: adjustment.id,
        part_id: partId,
        condition_type: condition,
        previous_quantity: movement.previous,
        adjustment_type: delta > 0 ? "INCREASE" : "DECREASE",
        adjustment_quantity: quantity,
        new_quantity: movement.next,
      },
    });

    return { adjustmentId: adjustment.id.toString(), code, ...movement };
  });

  if (requestId) {
    recentAdjustmentRequests.set(requestId, { at: Date.now(), result });
    if (recentAdjustmentRequests.size > 500) {
      const cutoff = Date.now() - 60_000;
      for (const [key, entry] of recentAdjustmentRequests) {
        if (entry.at < cutoff) recentAdjustmentRequests.delete(key);
      }
    }
  }

  return result;
}

export async function listSupplierOptions() {
  const rows = await prisma.suppliers.findMany({
    where: { is_active: true },
    orderBy: { supplier_name: "asc" },
  });
  return rows.map((s) => ({
    id: s.id.toString(),
    code: s.supplier_code,
    name: s.supplier_name,
    phone: s.phone ?? "",
  }));
}

export async function listStockMovements(opts: { partId?: bigint; limit?: number } = {}) {
  const rows = await prisma.stock_movements.findMany({
    where: opts.partId ? { part_id: opts.partId } : undefined,
    include: {
      parts: { select: { part_code: true, part_name: true } },
      users: { select: { full_name: true, username: true } },
    },
    orderBy: [{ created_at: "desc" }, { id: "desc" }],
    take: Math.min(opts.limit ?? 200, 500),
  });
  return rows.map((m) => ({
    id: m.id.toString(),
    code: m.movement_code,
    partId: m.part_id.toString(),
    partCode: m.parts?.part_code ?? "",
    partName: m.parts?.part_name ?? "",
    condition: m.condition_type,
    conditionLabel: conditionLabel(m.condition_type),
    movementType: m.movement_type,
    quantityChange: m.quantity_change,
    previousQuantity: m.previous_quantity,
    newQuantity: m.new_quantity,
    referenceType: m.reference_type ?? "",
    referenceId: m.reference_id ? m.reference_id.toString() : "",
    reason: m.reason ?? "",
    createdBy: m.users?.full_name ?? m.users?.username ?? "System",
    createdAt: m.created_at.toISOString(),
  }));
}
