import type { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../config/prisma";

export type Condition = "BRAND_NEW" | "RECONDITIONED";
export type MovementType =
  | "PURCHASE"
  | "SALE"
  | "REPAIR_ISSUE"
  | "REPAIR_RETURN"
  | "ADJUSTMENT_IN"
  | "ADJUSTMENT_OUT"
  | "PURCHASE_RETURN"
  | "SALE_RETURN";

type Tx = Omit<typeof prisma, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;

export function toCondition(value: unknown): Condition {
  const raw = String(value ?? "").trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (raw === "NEW" || raw === "BRAND_NEW") return "BRAND_NEW";
  if (raw === "RECON" || raw === "RECONDITIONED") return "RECONDITIONED";
  throw new Error("Stock condition must be BRAND_NEW or RECONDITIONED.");
}

export function conditionLabel(value: string | null | undefined): "Brand New" | "Reconditioned" {
  return value === "RECONDITIONED" ? "Reconditioned" : "Brand New";
}

export function toPositiveInt(value: unknown, field: string): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`${field} must be a positive whole number.`);
  return n;
}

export function toNonNegativeInt(value: unknown, field: string): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0) throw new Error(`${field} must be a non-negative whole number.`);
  return n;
}

export function toMoney(value: unknown, field = "Amount"): number {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n) || n < 0) throw new Error(`${field} must be a valid non-negative number.`);
  return Math.round(n * 100) / 100;
}

export async function nextCode(
  tx: Tx,
  table: "stock_movements" | "purchases" | "sales" | "stock_adjustments",
  field: "movement_code" | "purchase_code" | "sale_code" | "adjustment_code",
  prefix: string,
): Promise<string> {
  const model = (tx as any)[table];
  const max = await model.aggregate({ _max: { id: true } });
  let n = Number(max?._max?.id ?? 0) + 1;
  for (;;) {
    const code = `${prefix}-${String(n).padStart(4, "0")}`;
    const existing = await model.findUnique({ where: { [field]: code } });
    if (!existing) return code;
    n += 1;
  }
}

export async function ensureStockRow(
  tx: Tx,
  partId: bigint,
  condition: Condition,
  rackNumber?: string | null,
) {
  const existing = await tx.part_stock.findUnique({
    where: { part_id_condition_type: { part_id: partId, condition_type: condition } },
  });
  if (existing) {
    if (rackNumber && rackNumber !== existing.rack_number) {
      return tx.part_stock.update({ where: { id: existing.id }, data: { rack_number: rackNumber } });
    }
    return existing;
  }
  return tx.part_stock.create({
    data: { part_id: partId, condition_type: condition, quantity: 0, rack_number: rackNumber ?? null },
  });
}

export async function applyStockDelta(opts: {
  tx: Tx;
  partId: bigint;
  condition: Condition;
  delta: number;
  movementType: MovementType;
  referenceType: string;
  referenceId: bigint;
  reason?: string | null;
  userId?: bigint | null;
  rackNumber?: string | null;
}) {
  const { tx, partId, condition, delta, movementType, referenceType, referenceId, reason, userId, rackNumber } = opts;
  if (!Number.isInteger(delta) || delta === 0) throw new Error("Stock change must be a non-zero whole number.");

  let row = await tx.part_stock.findUnique({
    where: { part_id_condition_type: { part_id: partId, condition_type: condition } },
  });
  if (!row) {
    try {
      row = await tx.part_stock.create({
        data: { part_id: partId, condition_type: condition, quantity: 0, rack_number: rackNumber ?? null },
      });
    } catch {
      row = await tx.part_stock.findUnique({
        where: { part_id_condition_type: { part_id: partId, condition_type: condition } },
      });
    }
  }
  if (!row) throw new Error("Unable to load stock row.");

  // MongoDB has no SELECT ... FOR UPDATE; the surrounding Prisma transaction
  // provides atomicity for this read-modify-write sequence.
  const locked = await tx.part_stock.findUnique({
    where: { id: row.id },
    select: { quantity: true },
  });
  const current = Number(locked?.quantity ?? row.quantity);
  const next = current + delta;
  if (next < 0) {
    const part = await tx.parts.findUnique({ where: { id: partId }, select: { part_code: true, part_name: true } });
    throw new Error(
      `Insufficient ${condition === "BRAND_NEW" ? "brand new" : "reconditioned"} stock for ${part?.part_name ?? "part"} (${part?.part_code ?? partId}). Available: ${current}, requested change: ${delta}.`,
    );
  }

  await tx.part_stock.update({
    where: { id: row.id },
    data: { quantity: next, ...(rackNumber ? { rack_number: rackNumber } : {}) },
  });

  const movementCode = await nextCode(tx, "stock_movements", "movement_code", "STM");
  await tx.stock_movements.create({
    data: {
      movement_code: movementCode,
      part_id: partId,
      condition_type: condition,
      movement_type: movementType,
      quantity_change: delta,
      previous_quantity: current,
      new_quantity: next,
      reference_type: referenceType,
      reference_id: referenceId,
      reason: reason ?? null,
      created_by: userId ?? null,
    },
  });

  return { previous: current, next, movementCode };
}

export async function getAvailableQuantity(
  tx: Tx,
  partId: bigint,
  condition: Condition,
): Promise<number> {
  const row = await tx.part_stock.findUnique({
    where: { part_id_condition_type: { part_id: partId, condition_type: condition } },
    select: { quantity: true },
  });
  return Number(row?.quantity ?? 0);
}

export function mapStockStatus(quantity: number, minimum: number, active: boolean) {
  if (!active) return "Inactive";
  if (quantity <= 0) return "Out of Stock";
  if (quantity <= minimum) return "Low Stock";
  return "In Stock";
}
