import { prisma } from "../config/prisma";
import { nextCode, parseId } from "../utils/http";

const SRI_LANKA_TIME_ZONE = "Asia/Colombo";

const DEFAULT_CATEGORIES = [
  "Rent",
  "Electricity",
  "Water",
  "Salaries",
  "Tools",
  "Maintenance",
  "Transport",
  "Meals",
  "Other",
];

function todayInSriLanka(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: SRI_LANKA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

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

function toDateOnly(value: Date | string | null | undefined): string {
  if (!value) return "";
  if (typeof value === "string") return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

function money(value: unknown, label = "Amount"): number {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n) || n < 0) throw new Error(`${label} cannot be negative.`);
  return Math.round(n * 100) / 100;
}

type PaymentMethod = "CASH" | "CARD" | "BANK_TRANSFER" | "CHEQUE" | "OTHER";

function normalizeMethod(value: unknown): PaymentMethod {
  const raw = String(value ?? "CASH").trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (raw === "BANK" || raw === "BANKTRANSFER") return "BANK_TRANSFER";
  if (raw === "CASH" || raw === "CARD" || raw === "BANK_TRANSFER" || raw === "CHEQUE" || raw === "OTHER") return raw;
  return "OTHER";
}

export function methodLabel(value: string | null | undefined): string {
  switch (String(value ?? "").toUpperCase()) {
    case "CARD": return "Card";
    case "BANK_TRANSFER": return "Bank Transfer";
    case "CHEQUE": return "Cheque";
    case "OTHER": return "Other";
    case "CASH":
    default: return "Cash";
  }
}

function normalizeStatus(value: unknown): "PAID" | "PENDING" {
  return String(value ?? "PAID").trim().toUpperCase() === "PENDING" ? "PENDING" : "PAID";
}

export function statusLabel(value: string | null | undefined): "Paid" | "Pending" {
  return String(value ?? "").toUpperCase() === "PENDING" ? "Pending" : "Paid";
}

async function ensureDefaultCategories() {
  for (const name of DEFAULT_CATEGORIES) {
    await prisma.expense_categories.upsert({
      where: { category_name: name },
      update: {},
      create: { category_name: name },
    });
  }
}

async function resolveCategory(input: any) {
  const idRaw = String(input.categoryId ?? "").trim();
  if (idRaw) {
    const id = parseId(idRaw);
    if (id) {
      const byId = await prisma.expense_categories.findUnique({ where: { id } });
      if (byId) return byId;
    }
  }
  const name = String(input.category ?? input.categoryName ?? "").trim();
  if (!name) throw new Error("Expense category is required.");
  const existing = await prisma.expense_categories.findFirst({ where: { category_name: name } });
  if (existing) return existing;
  return prisma.expense_categories.create({ data: { category_name: name } });
}

function mapExpense(row: any) {
  return {
    numericId: row.id.toString(),
    id: row.expense_code,
    code: row.expense_code,
    date: toDateOnly(row.expense_date),
    description: row.description ?? "",
    categoryId: row.category_id?.toString() ?? "",
    category: row.expense_categories?.category_name ?? "",
    amount: Number(row.amount ?? 0),
    method: row.payment_method as string,
    methodLabel: methodLabel(row.payment_method),
    paidTo: row.paid_to ?? "",
    reference: row.reference_number ?? "",
    status: row.expense_status ?? "PAID",
    statusLabel: statusLabel(row.expense_status),
    receipt: row.receipt ?? "",
    notes: row.notes ?? "",
    createdBy: row.users?.full_name ?? "",
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : "",
  };
}

const include = { expense_categories: true, users: { select: { full_name: true } } } as const;

export async function listExpenses() {
  await ensureDefaultCategories();
  const rows = await prisma.expenses.findMany({ include, orderBy: [{ expense_date: "desc" }, { id: "desc" }] });
  return rows.map(mapExpense);
}

export async function listExpenseCategories() {
  await ensureDefaultCategories();
  const rows = await prisma.expense_categories.findMany({ orderBy: { category_name: "asc" } });
  return rows.map((r) => ({ id: r.id.toString(), name: r.category_name }));
}

export async function createExpense(input: any, userId?: bigint) {
  await ensureDefaultCategories();
  const category = await resolveCategory(input);
  const description = String(input.description ?? "").trim();
  if (!description) throw new Error("Description is required.");
  const amount = money(input.amount, "Amount");
  if (amount <= 0) throw new Error("Amount must be greater than zero.");
  const paidTo = String(input.paidTo ?? "").trim();
  if (!paidTo) throw new Error("Paid To is required.");
  const expenseDate = parseDateOnly(input.date) ?? parseDateOnly(todayInSriLanka())!;
  const code = await nextCode("expenses", "expense_code", "EXP");

  const row = await prisma.expenses.create({
    data: {
      expense_code: code,
      category_id: category.id,
      expense_date: expenseDate,
      description,
      amount,
      payment_method: normalizeMethod(input.method) as any,
      paid_to: paidTo,
      expense_status: normalizeStatus(input.status),
      receipt: String(input.receipt ?? "").trim() || null,
      reference_number: String(input.reference ?? "").trim() || null,
      notes: String(input.notes ?? "").trim() || null,
      created_by: userId ?? null,
    },
    include,
  });
  return mapExpense(row);
}

export async function updateExpense(id: bigint, input: any) {
  const existing = await prisma.expenses.findUnique({ where: { id } });
  if (!existing) throw new Error("Expense not found.");
  await ensureDefaultCategories();
  const category = await resolveCategory(input.category !== undefined || input.categoryId !== undefined ? input : { categoryId: existing.category_id.toString() });
  const description = String(input.description ?? existing.description ?? "").trim();
  if (!description) throw new Error("Description is required.");
  const amount = money(input.amount ?? existing.amount, "Amount");
  if (amount <= 0) throw new Error("Amount must be greater than zero.");
  const paidTo = String(input.paidTo ?? existing.paid_to ?? "").trim();
  if (!paidTo) throw new Error("Paid To is required.");
  const expenseDate = parseDateOnly(input.date) ?? existing.expense_date;

  const row = await prisma.expenses.update({
    where: { id },
    data: {
      category_id: category.id,
      expense_date: expenseDate,
      description,
      amount,
      payment_method: normalizeMethod(input.method ?? existing.payment_method) as any,
      paid_to: paidTo,
      expense_status: normalizeStatus(input.status ?? existing.expense_status),
      receipt: String(input.receipt ?? existing.receipt ?? "").trim() || null,
      reference_number: String(input.reference ?? existing.reference_number ?? "").trim() || null,
      notes: String(input.notes ?? existing.notes ?? "").trim() || null,
    },
    include,
  });
  return mapExpense(row);
}

export async function deleteExpense(id: bigint) {
  const existing = await prisma.expenses.findUnique({ where: { id }, include });
  if (!existing) throw new Error("Expense not found.");
  await prisma.expenses.delete({ where: { id } });
  return mapExpense(existing);
}
