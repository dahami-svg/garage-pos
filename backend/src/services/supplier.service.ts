import { prisma } from "../config/prisma";
import { displayDate, nextCode } from "../utils/http";

/** Splits the free-text `categories` column into a clean list. */
function splitCategories(value: string | null | undefined): string[] {
  return String(value ?? "")
    .split(/[,|]/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function money(value: unknown): number {
  return Math.round(Number(value ?? 0) * 100) / 100;
}

type SupplierStats = {
  purchases: number;
  purchaseValue: number;
  outstanding: number;
  lastPurchase: string;
};

/**
 * Normalises a supplier row into the shape the supplier directory and purchase
 * form both consume. `id` stays numeric because purchase creation expects the
 * numeric supplier id, while `code` is the human-readable SUP-#### value.
 */
function mapSupplier(row: any, stats?: SupplierStats) {
  return {
    id: row.id.toString(),
    numericId: row.id.toString(),
    code: row.supplier_code,
    company: row.supplier_name,
    name: row.supplier_name,
    contact: row.contact_person ?? "",
    contactPerson: row.contact_person ?? "",
    phone: row.phone ?? "",
    email: row.email ?? "",
    address: row.address ?? "",
    reg: row.registration_number ?? "",
    registrationNumber: row.registration_number ?? "",
    categories: splitCategories(row.categories),
    categoriesText: row.categories ?? "",
    purchases: stats?.purchases ?? 0,
    purchaseCount: stats?.purchases ?? 0,
    purchaseValue: stats?.purchaseValue ?? 0,
    outstanding: stats?.outstanding ?? 0,
    lastPurchase: stats?.lastPurchase ?? "",
    terms: row.payment_terms ?? "",
    paymentTerms: row.payment_terms ?? "",
    taxNumber: row.tax_number ?? "",
    openingBalance: money(row.opening_balance),
    status: row.is_active ? "Active" : "Inactive",
    active: Boolean(row.is_active),
    notes: row.notes ?? "",
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : "",
  };
}

async function findSupplier(value: unknown) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  if (/^\d+$/.test(text)) {
    const byId = await prisma.suppliers.findUnique({ where: { id: BigInt(text) } });
    if (byId) return byId;
  }
  return prisma.suppliers.findUnique({ where: { supplier_code: text } });
}

/** Lists suppliers with purchase totals so the directory shows real balances. */
export async function listSuppliers() {
  const [rows, purchases] = await Promise.all([
    prisma.suppliers.findMany({ orderBy: { supplier_name: "asc" } }),
    prisma.purchases.findMany({
      select: {
        supplier_id: true,
        total_amount: true,
        balance_amount: true,
        purchase_date: true,
        purchase_status: true,
      },
    }),
  ]);

  const stats = new Map<string, SupplierStats>();
  for (const purchase of purchases) {
    const key = purchase.supplier_id.toString();
    const current =
      stats.get(key) ??
      ({ purchases: 0, purchaseValue: 0, outstanding: 0, lastPurchase: "" } as SupplierStats);
    if (purchase.purchase_status !== "CANCELLED") {
      current.purchases += 1;
      current.purchaseValue += money(purchase.total_amount);
      current.outstanding += money(purchase.balance_amount);
    }
    const date = purchase.purchase_date ? new Date(purchase.purchase_date) : null;
    if (date && !Number.isNaN(date.getTime())) {
      const iso = date.toISOString().slice(0, 10);
      if (iso > current.lastPurchase) current.lastPurchase = iso;
    }
    stats.set(key, current);
  }

  return rows.map((row) => mapSupplier(row, stats.get(row.id.toString())));
}

export async function getSupplierById(value: unknown) {
  const row = await findSupplier(value);
  if (!row) return null;
  const purchases = await prisma.purchases.findMany({
    where: { supplier_id: row.id },
    include: { purchase_items: { include: { parts: true } }, purchase_payments: true },
    orderBy: { purchase_date: "desc" },
  });

  const purchaseValue = purchases
    .filter((purchase) => purchase.purchase_status !== "CANCELLED")
    .reduce((sum, purchase) => sum + money(purchase.total_amount), 0);
  const outstanding = purchases
    .filter((purchase) => purchase.purchase_status !== "CANCELLED")
    .reduce((sum, purchase) => sum + money(purchase.balance_amount), 0);

  const history = purchases.map((purchase) => ({
    id: purchase.purchase_code,
    code: purchase.purchase_code,
    date: displayDate(purchase.purchase_date),
    items: purchase.purchase_items.length,
    total: money(purchase.total_amount),
    paid: money(purchase.paid_amount),
    balance: money(purchase.balance_amount),
    status: purchase.purchase_status === "CANCELLED" ? "Cancelled" : purchase.payment_status === "PAID" ? "Paid" : purchase.payment_status === "PARTIAL" ? "Partial" : "Unpaid",
  }));

  // Latest purchase of each part, so "Supplied Parts" reflects the real catalog.
  const partMap = new Map<
    string,
    { code: string; name: string; category: string; condition: string; purchasePrice: number; lastPurchased: string }
  >();
  for (const purchase of purchases) {
    for (const item of purchase.purchase_items) {
      const key = item.part_id.toString();
      const date = purchase.purchase_date ? new Date(purchase.purchase_date).toISOString().slice(0, 10) : "";
      const existing = partMap.get(key);
      if (!existing || (date && date > existing.lastPurchased)) {
        partMap.set(key, {
          code: item.parts?.part_code ?? "",
          name: item.parts?.part_name ?? "",
          category: item.parts?.category ?? "",
          condition: item.condition_type === "RECONDITIONED" ? "Reconditioned" : "New",
          purchasePrice: money(item.unit_cost),
          lastPurchased: date,
        });
      }
    }
  }
  const parts = [...partMap.values()].sort((a, b) => a.name.localeCompare(b.name));

  const payments = purchases
    .flatMap((purchase) =>
      purchase.purchase_payments.map((payment) => ({
        id: payment.payment_code,
        date: displayDate(payment.payment_date),
        reference: payment.reference_number || payment.payment_code,
        purchase: purchase.purchase_code,
        method: String(payment.payment_method).replace(/_/g, " "),
        amount: money(payment.amount),
      })),
    )
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const lastPurchase = history[0]?.date ?? "";
  return {
    supplier: mapSupplier(row, {
      purchases: history.filter((entry) => entry.status !== "Cancelled").length,
      purchaseValue,
      outstanding,
      lastPurchase,
    }),
    purchases: history,
    parts,
    payments,
  };
}

function supplierPayload(input: any) {
  const data: Record<string, unknown> = {};
  const name = input.name ?? input.company;
  if (name !== undefined) data.supplier_name = String(name).trim();
  if (input.contactPerson !== undefined || input.contact !== undefined) {
    data.contact_person = String(input.contactPerson ?? input.contact ?? "").trim() || null;
  }
  if (input.phone !== undefined) data.phone = String(input.phone).trim() || null;
  if (input.email !== undefined) data.email = String(input.email).trim() || null;
  if (input.address !== undefined) data.address = String(input.address).trim() || null;
  if (input.registrationNumber !== undefined || input.reg !== undefined) {
    data.registration_number = String(input.registrationNumber ?? input.reg ?? "").trim() || null;
  }
  if (input.categories !== undefined) {
    const categories = Array.isArray(input.categories)
      ? input.categories.map((x: unknown) => String(x).trim()).filter(Boolean).join(", ")
      : String(input.categories).trim();
    data.categories = categories || null;
  }
  if (input.paymentTerms !== undefined || input.terms !== undefined) {
    data.payment_terms = String(input.paymentTerms ?? input.terms ?? "").trim() || null;
  }
  if (input.taxNumber !== undefined) data.tax_number = String(input.taxNumber).trim() || null;
  if (input.openingBalance !== undefined) data.opening_balance = money(input.openingBalance);
  if (input.notes !== undefined) data.notes = String(input.notes).trim() || null;
  if (input.active !== undefined || input.status !== undefined) {
    const active = input.active !== undefined ? Boolean(input.active) : String(input.status).toLowerCase() === "active";
    data.is_active = active;
  }
  return data;
}

/**
 * Creates a supplier from either the Supplier Management page or the purchase
 * form. Codes are always generated server-side to avoid clashes.
 */
export async function createSupplier(input: any) {
  const name = String(input.name ?? input.company ?? "").trim();
  if (!name) throw new Error("Supplier name is required.");
  const phone = String(input.phone ?? "").trim();
  if (!phone) throw new Error("Supplier phone number is required.");

  const duplicate = await prisma.suppliers.findFirst({
    where: { supplier_name: name },
    select: { supplier_code: true },
  });
  if (duplicate) {
    throw new Error(
      `A supplier named "${name}" already exists (${duplicate.supplier_code}).`,
    );
  }

  const code = await nextCode("suppliers", "supplier_code", "SUP");
  const row = await prisma.suppliers.create({
    data: {
      ...supplierPayload({ ...input, name, phone }),
      supplier_code: code,
      supplier_name: name,
      phone,
      is_active: input.active === undefined ? true : Boolean(input.active),
    } as any,
  });
  return mapSupplier(row);
}

export async function updateSupplier(value: unknown, input: any) {
  const row = await findSupplier(value);
  if (!row) throw new Error("Supplier not found.");

  if (input.name !== undefined || input.company !== undefined) {
    const name = String(input.name ?? input.company ?? "").trim();
    if (!name) throw new Error("Supplier name is required.");
    const duplicate = await prisma.suppliers.findFirst({
      where: { supplier_name: name, NOT: { id: row.id } },
      select: { supplier_code: true },
    });
    if (duplicate) {
      throw new Error(`Another supplier is already named "${name}" (${duplicate.supplier_code}).`);
    }
  }

  const updated = await prisma.suppliers.update({
    where: { id: row.id },
    data: supplierPayload(input) as any,
  });
  return mapSupplier(updated);
}

/** Deactivates or re-activates a supplier without deleting history. */
export async function setSupplierActive(value: unknown, active: boolean) {
  const row = await findSupplier(value);
  if (!row) throw new Error("Supplier not found.");
  const updated = await prisma.suppliers.update({
    where: { id: row.id },
    data: { is_active: active },
  });
  return mapSupplier(updated);
}
