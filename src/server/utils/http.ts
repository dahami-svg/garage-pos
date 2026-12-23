import type { Request, Response } from "express";
import { db } from "../config/db";

const PALETTE = [
  "#2563eb",
  "#7c3aed",
  "#0891b2",
  "#db2777",
  "#ea580c",
  "#059669",
  "#4f46e5",
  "#64748b",
];

export function toBigIntOrNull(value: unknown): bigint | null {
  if (value === null || value === undefined || value === "") return null;
  try {
    return BigInt(String(value));
  } catch {
    return null;
  }
}

export function parseId(value: unknown): bigint | null {
  return toBigIntOrNull(value);
}

export function money(value: unknown): number {
  if (value === null || value === undefined) return 0;
  return Number(value);
}

export function initialsOf(name: string | null | undefined): string {
  return (
    (name ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "??"
  );
}

export function paletteColor(seed: string | number | bigint | null | undefined): string {
  const text = String(seed ?? "");
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

function shiftColombo(value: Date): Date {
  return new Date(value.getTime() + 5.5 * 60 * 60 * 1000);
}

function validDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

export function displayDate(value: Date | string | null | undefined): string {
  const date = validDate(value);
  if (!date) return "";
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Colombo",
  });
}

export function displayDateTime(value: Date | string | null | undefined): string {
  const date = validDate(value);
  if (!date) return "";
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Colombo",
  });
}

export function dateInput(value: Date | string | null | undefined): string {
  const date = validDate(value);
  if (!date) return "";
  const shifted = shiftColombo(date);
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}-${String(
    shifted.getUTCDate(),
  ).padStart(2, "0")}`;
}

export function dateTimeInput(value: Date | string | null | undefined): string {
  const date = validDate(value);
  if (!date) return "";
  const shifted = shiftColombo(date);
  return `${dateInput(value)}T${String(shifted.getUTCHours()).padStart(2, "0")}:${String(
    shifted.getUTCMinutes(),
  ).padStart(2, "0")}`;
}

export function isoString(value: Date | string | null | undefined): string {
  return validDate(value)?.toISOString() ?? "";
}

export function pickString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export function pickOptionalString(value: unknown): string | null | undefined {
  if (value === null) return null;
  if (typeof value === "string") return value;
  return undefined;
}

export function pickNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

export function parseDate(value: unknown): Date | null | undefined {
  if (value === null) return null;
  if (typeof value !== "string" || !value.trim()) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export function titleCase(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .toLowerCase()
    .split(/[\s_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function enumCode(value: string | null | undefined, fallback = "CASH"): string {
  if (!value) return fallback;
  return value.trim().toUpperCase().replace(/\s+/g, "_");
}

/** Generates the next sequential code for a table, e.g. CUS-0001. */
export async function nextCode(
  modelName: string,
  field: string,
  prefix: string,
  startAt = 1,
): Promise<string> {
  const model = (db as any)[modelName];
  const max = await model.aggregate({ _max: { id: true } });
  let n = Math.max(Number(max?._max?.id ?? 0) + 1, startAt);
  let code = `${prefix}-${String(n).padStart(4, "0")}`;
  let existing = await model.findUnique({ where: { [field]: code } });
  while (existing) {
    n += 1;
    code = `${prefix}-${String(n).padStart(4, "0")}`;
    existing = await model.findUnique({ where: { [field]: code } });
  }
  return code;
}

/** Resolves any unique-code identity (e.g. CUS-0001) or numeric id into a bigint id. */
export async function resolveId(
  modelName: string,
  codeField: string,
  value: unknown,
): Promise<bigint | null> {
  const model = (db as any)[modelName];
  const direct = toBigIntOrNull(value);
  if (direct) {
    const byId = await model.findUnique({ where: { id: direct } });
    if (byId) return byId.id;
  }
  if (typeof value === "string" && value.trim()) {
    const byCode = await model.findUnique({ where: { [codeField]: value.trim() } });
    if (byCode) return byCode.id;
  }
  return direct;
}

export async function writeAudit(
  req: Request,
  res: Response,
  action: string,
  tableName: string,
  recordId: bigint | null,
  description: string,
): Promise<void> {
  const authUser = res.locals.authUser as { id: string } | undefined;
  if (!authUser) return;
  try {
    const ip = req.ip || req.socket.remoteAddress || null;
    await db.audit_logs.create({
      data: {
        user_id: BigInt(authUser.id),
        action,
        table_name: tableName,
        record_id: recordId,
        description,
        ip_address: ip ? String(ip) : null,
      },
    });
  } catch (error) {
    console.error(`Failed to write ${action} audit log:`, error);
  }
}

export function sendError(res: Response, error: unknown, fallback: string): void {
  const message = error instanceof Error ? error.message : fallback;
  const status = message.toLowerCase().includes("not found")
    ? 404
    : message.toLowerCase().includes("already")
      ? 409
      : 400;
  res.status(status).json({ success: false, message });
}
