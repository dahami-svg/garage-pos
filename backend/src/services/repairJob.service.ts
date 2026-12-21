import { prisma } from "../config/prisma";
import { applyStockDelta, toCondition, toPositiveInt, type Condition } from "./stock.service";
import { syncRepairJobInvoice } from "./repairInvoice.service";

export type RepairJobPriority = "Low" | "Medium" | "High" | "Urgent";

type RepairJobStatusLabel =
  | "Received"
  | "Inspection"
  | "Waiting for Approval"
  | "In Progress"
  | "Waiting for Parts"
  | "Quality Check"
  | "Completed"
  | "Delivered";

const STATUS_LABELS: Record<string, RepairJobStatusLabel> = {
  RECEIVED: "Received",
  INSPECTION: "Inspection",
  WAITING_FOR_APPROVAL: "Waiting for Approval",
  IN_PROGRESS: "In Progress",
  WAITING_FOR_PARTS: "Waiting for Parts",
  QUALITY_CHECK: "Quality Check",
  COMPLETED: "Completed",
  DELIVERED: "Delivered",
};

const STATUS_CODES: Record<string, string> = Object.entries(STATUS_LABELS).reduce(
  (acc, [code, label]) => ({ ...acc, [label]: code }),
  {} as Record<string, string>,
);

const PRIORITY_LABELS: Record<string, RepairJobPriority> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};

const PRIORITY_CODES: Record<string, string> = {
  Low: "LOW",
  Medium: "MEDIUM",
  High: "HIGH",
  Urgent: "URGENT",
};

const repairJobListSelect = {
  id: true,
  job_code: true,
  vehicle_number: true,
  job_status: true,
  priority: true,
  estimated_cost: true,
  estimated_completion: true,
  created_at: true,
  description: true,
  complaint: true,
  customer_id: true,
  vehicle_id: true,
  mechanic_id: true,
  customers: { select: { full_name: true, phone: true } },
  vehicles: { select: { registration_number: true, make: true, model: true, vehicle_types: { select: { type_name: true } } } },
  mechanic: { select: { id: true, full_name: true } },
  repair_job_mechanics: {
    select: { employee_id: true, employees: { select: { id: true, full_name: true } } },
    orderBy: { id: "asc" as const },
  },
  repair_job_parts: { select: { subtotal: true, stock_status: true } },
  repair_job_labour: { select: { subtotal: true } },
  invoices: { select: { id: true, invoice_code: true, invoice_status: true }, orderBy: { id: "asc" as const }, take: 1 },
} as const;

const repairJobInclude = {
  customers: true,
  vehicles: { include: { vehicle_types: true } },
  mechanic: true,
  repair_job_mechanics: { include: { employees: true }, orderBy: { id: "asc" as const } },
  repair_job_parts: { include: { parts: { include: { part_stock: true } } }, orderBy: { id: "asc" as const } },
  repair_job_labour: { orderBy: { id: "asc" as const } },
  repair_job_status_history: {
    include: { users: { select: { full_name: true } } },
    orderBy: { changed_at: "asc" as const },
  },
  invoices: {
    include: { invoice_items: true, payment_allocations: { include: { payments: true } } },
    orderBy: { id: "asc" as const },
  },
};

export function statusLabel(code: string | null | undefined): RepairJobStatusLabel {
  if (!code) return "Received";
  return STATUS_LABELS[code] ?? (code as RepairJobStatusLabel);
}

export function normalizeStatus(status: string | null | undefined): string {
  if (!status) return "RECEIVED";
  const trimmed = String(status).trim();
  if (STATUS_CODES[trimmed]) return STATUS_CODES[trimmed];
  const upper = trimmed.toUpperCase().replace(/\s+/g, "_");
  if (STATUS_LABELS[upper]) return upper;
  return upper || "RECEIVED";
}

function priorityLabel(code: string | null | undefined): RepairJobPriority {
  if (!code) return "Medium";
  return PRIORITY_LABELS[code] ?? (code as RepairJobPriority);
}

function normalizePriority(priority: string | null | undefined): string {
  if (!priority) return "MEDIUM";
  if (PRIORITY_CODES[priority]) return PRIORITY_CODES[priority];
  const upper = priority.trim().toUpperCase();
  return PRIORITY_LABELS[upper] ? upper : "MEDIUM";
}

function toBigIntOrNull(value: unknown): bigint | null {
  if (value === null || value === undefined || value === "") return null;
  try {
    return BigInt(String(value));
  } catch {
    return null;
  }
}

function initialsOf(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "??"
  );
}

function toDisplayDate(value: Date | string | null): string {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Colombo",
  });
}

function toDateInput(value: Date | string | null): string {
  if (!value) return "";
  const d = new Date(value);
  const shifted = new Date(d.getTime() + 5.5 * 60 * 60 * 1000);
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}-${String(
    shifted.getUTCDate(),
  ).padStart(2, "0")}`;
}

function toDateTimeInput(value: Date | string | null): string {
  if (!value) return "";
  const d = new Date(value);
  const shifted = new Date(d.getTime() + 5.5 * 60 * 60 * 1000);
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}-${String(
    shifted.getUTCDate(),
  ).padStart(2, "0")}T${String(shifted.getUTCHours()).padStart(2, "0")}:${String(
    shifted.getUTCMinutes(),
  ).padStart(2, "0")}`;
}

function toIsoString(value: Date | string | null): string {
  if (!value) return "";
  return new Date(value).toISOString();
}

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export type RepairJobSummary = {
  numericId: string;
  id: string;
  date: string;
  receivedAt: string;
  customerId: string | null;
  customer: string;
  phone: string;
  vehicleId: string | null;
  reg: string;
  type: string;
  model: string;
  mechanicId: string | null;
  mechanicIds: string[];
  mechanic: string;
  mechanics: string[];
  initials: string;
  priority: RepairJobPriority;
  status: string;
  statusCode: string;
  cost: number;
  expectedCompletion: string | null;
  createdAt: string;
  description: string;
  invoiceId: string | null;
  invoiceCode: string;
  invoiceStatus: string | null;
  invoiceStatusLabel: string;
};

export type RepairJobPart = {
  id: string;
  partId: string;
  code: string;
  name: string;
  condition: string;
  conditionCode: "BRAND_NEW" | "RECONDITIONED";
  quantity: number;
  unitPrice: number;
  subtotal: number;
  stockStatus: "REQUESTED" | "ISSUED" | "RETURNED";
  availableStock: number;
};

export type RepairJobLabour = {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
};

export type RepairJobHistoryItem = {
  id: string;
  status: string;
  oldStatus: string | null;
  notes: string;
  changedBy: string;
  changedAt: string;
};

export type RepairInvoiceSummary = {
  id: string;
  code: string;
  status: string;
  subtotal: number;
  discount: number;
  additionalCharges: number;
  total: number;
  paid: number;
  balance: number;
  notes: string;
  items: Array<{ id: string; description: string; type: string; quantity: number; unitPrice: number; subtotal: number }>;
  payments: Array<{ id: string; code: string; date: string; amount: number; method: string; status: string }>;
} | null;

export type RepairJobDetail = RepairJobSummary & {
  email: string;
  address: string;
  complaint: string;
  inspectionNotes: string;
  additionalNotes: string;
  make: string;
  year: number | null;
  colour: string;
  chassis: string;
  engine: string;
  services: string;
  parts: RepairJobPart[];
  labour: RepairJobLabour[];
  history: RepairJobHistoryItem[];
  partsTotal: number;
  labourTotal: number;
  estimatedTotal: number;
  invoice: RepairInvoiceSummary;
};

function invoiceStatusLabel(status: string | null | undefined): string {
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
      return "Not Invoiced";
  }
}

function mapSummary(row: any): RepairJobSummary {
  const customer = row.customers;
  const vehicle = row.vehicles;
  const parts = row.repair_job_parts ?? [];
  const labour = row.repair_job_labour ?? [];
  const partsTotal = parts
    .filter((p: any) => p.stock_status !== "RETURNED")
    .reduce((sum: number, p: any) => sum + Number(p.subtotal ?? 0), 0);
  const labourTotal = labour.reduce((sum: number, l: any) => sum + Number(l.subtotal ?? 0), 0);
  const estimated = Number(row.estimated_cost ?? 0);
  const cost = estimated > 0 ? estimated : partsTotal + labourTotal;
  const customerName = customer?.full_name ?? "Walk-in Customer";
  const mechanicRows = (row.repair_job_mechanics ?? []).map((m: any) => m.employees).filter(Boolean);
  const primaryMechanic = mechanicRows[0] ?? row.mechanic ?? null;
  const mechanicNames = mechanicRows.length > 0 ? mechanicRows.map((m: any) => m.full_name).filter(Boolean) : (row.mechanic?.full_name ? [row.mechanic.full_name] : []);
  const mechanicIds = mechanicRows.length > 0
    ? mechanicRows.map((m: any) => m.id?.toString()).filter(Boolean)
    : (row.mechanic_id ? [row.mechanic_id.toString()] : []);
  const mechanicName = mechanicNames.length > 0 ? mechanicNames.join(", ") : (primaryMechanic?.full_name ?? "Unassigned");
  const invoiceRow = (row.invoices ?? [])[0] ?? null;

  return {
    numericId: row.id.toString(),
    id: row.job_code,
    date: toDisplayDate(row.created_at),
    receivedAt: toDateTimeInput(row.created_at),
    customerId: row.customer_id ? row.customer_id.toString() : null,
    customer: customerName,
    phone: customer?.phone ?? "",
    vehicleId: row.vehicle_id ? row.vehicle_id.toString() : null,
    reg: row.vehicle_number ?? vehicle?.registration_number ?? "",
    type: vehicle?.vehicle_types?.type_name ?? vehicle?.make ?? "Vehicle",
    model: vehicle?.model ?? vehicle?.make ?? "",
    mechanicId: mechanicIds[0] ?? null,
    mechanicIds,
    mechanic: mechanicName,
    mechanics: mechanicNames,
    initials: primaryMechanic ? initialsOf(primaryMechanic.full_name ?? "Unassigned") : "--",
    priority: priorityLabel(row.priority),
    status: statusLabel(row.job_status),
    statusCode: row.job_status,
    cost,
    expectedCompletion: row.estimated_completion ? toDateInput(row.estimated_completion) : null,
    createdAt: toIsoString(row.created_at),
    description: row.description ?? row.complaint ?? "",
    invoiceId: invoiceRow ? invoiceRow.id.toString() : null,
    invoiceCode: invoiceRow?.invoice_code ?? "",
    invoiceStatus: invoiceRow?.invoice_status ?? null,
    invoiceStatusLabel: invoiceStatusLabel(invoiceRow?.invoice_status),
  };
}

function mapDetail(row: any): RepairJobDetail {
  const summary = mapSummary(row);
  const customer = row.customers;
  const vehicle = row.vehicles;

  const parts: RepairJobPart[] = (row.repair_job_parts ?? []).map((p: any) => {
    const stocks = p.parts?.part_stock ?? [];
    const stockRow = stocks.find((s: any) => s.condition_type === p.condition_type);
    return {
      id: p.id.toString(),
      partId: p.part_id?.toString?.() ?? "",
      code: p.parts?.part_code ?? "",
      name: p.parts?.part_name ?? "Part",
      condition: p.condition_type === "RECONDITIONED" ? "Reconditioned" : "Brand New",
      conditionCode: p.condition_type,
      quantity: Number(p.quantity ?? 0),
      unitPrice: Number(p.unit_price ?? 0),
      subtotal: Number(p.subtotal ?? 0),
      stockStatus: p.stock_status ?? "REQUESTED",
      availableStock: Number(stockRow?.quantity ?? 0),
    };
  });

  const labour: RepairJobLabour[] = (row.repair_job_labour ?? []).map((l: any) => ({
    id: l.id.toString(),
    description: l.description,
    quantity: Number(l.quantity ?? 0),
    unitPrice: Number(l.unit_price ?? 0),
    subtotal: Number(l.subtotal ?? 0),
  }));

  const history: RepairJobHistoryItem[] = (row.repair_job_status_history ?? []).map((h: any) => ({
    id: h.id.toString(),
    status: statusLabel(h.new_status),
    oldStatus: h.old_status ? statusLabel(h.old_status) : null,
    notes: h.notes ?? "",
    changedBy: h.users?.full_name ?? "System",
    changedAt: toIsoString(h.changed_at),
  }));

  const invoiceRow = (row.invoices ?? [])[0] ?? null;
  const invoice: RepairInvoiceSummary = invoiceRow
    ? {
        id: invoiceRow.id.toString(),
        code: invoiceRow.invoice_code,
        status: invoiceRow.invoice_status,
        subtotal: Number(invoiceRow.subtotal ?? 0),
        discount: Number(invoiceRow.discount ?? 0),
        additionalCharges: Number(invoiceRow.additional_charges ?? 0),
        total: Number(invoiceRow.total_amount ?? 0),
        paid: Number(invoiceRow.paid_amount ?? 0),
        balance: Number(invoiceRow.balance_amount ?? 0),
        notes: invoiceRow.notes ?? "",
        items: (invoiceRow.invoice_items ?? []).map((it: any) => ({
          id: it.id.toString(),
          description: it.description,
          type: it.item_type,
          quantity: Number(it.quantity ?? 0),
          unitPrice: Number(it.unit_price ?? 0),
          subtotal: Number(it.subtotal ?? 0),
        })),
        payments: (invoiceRow.payment_allocations ?? []).map((a: any) => ({
          id: a.payments?.id?.toString?.() ?? a.id.toString(),
          code: a.payments?.payment_code ?? "",
          date: toDisplayDate(a.payments?.payment_date ?? null),
          amount: Number(a.allocated_amount ?? 0),
          method: a.payments?.payment_method ?? "",
          status: a.payments?.payment_status ?? "",
        })),
      }
    : null;

  const partsTotal = parts.filter((p) => p.stockStatus !== "RETURNED").reduce((sum, p) => sum + p.subtotal, 0);
  const labourTotal = labour.reduce((sum, l) => sum + l.subtotal, 0);
  const estimatedTotal = summary.cost > 0 ? summary.cost : partsTotal + labourTotal;

  return {
    ...summary,
    email: customer?.email ?? "",
    address: customer?.address ?? "",
    complaint: row.complaint ?? "",
    inspectionNotes: row.inspection_notes ?? "",
    additionalNotes: row.additional_notes ?? "",
    make: vehicle?.make ?? "",
    year: vehicle?.year ?? null,
    colour: vehicle?.colour ?? "",
    chassis: vehicle?.chassis_number ?? "",
    engine: vehicle?.engine_number ?? "",
    services: row.description ?? "",
    parts,
    labour,
    history,
    partsTotal,
    labourTotal,
    estimatedTotal,
    invoice,
  };
}
import type { Prisma } from "../../../generated/prisma/client";

type Tx = Omit<typeof prisma, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;

async function nextCode(
  table: string,
  field: string,
  prefix: string,
  client: any = prisma,
): Promise<string> {
  const model = client[table];
  const max = await model.aggregate({ _max: { id: true } });
  let n = Number(max?._max?.id ?? 0) + 1;
  let code = `${prefix}-${String(n).padStart(4, "0")}`;
  let existing = await model.findUnique({ where: { [field]: code } });
  while (existing) {
    n += 1;
    code = `${prefix}-${String(n).padStart(4, "0")}`;
    existing = await model.findUnique({ where: { [field]: code } });
  }
  return code;
}

export const WALK_IN_CUSTOMER_NAME = "Walk-in Customer";

export async function ensureWalkInCustomer(client: any = prisma) {
  const existing = await client.customers.findFirst({
    where: { full_name: WALK_IN_CUSTOMER_NAME },
    orderBy: { id: "asc" },
  });
  if (existing) return existing;
  return client.customers.create({
    data: {
      customer_code: await nextCode("customers", "customer_code", "CUS", client),
      full_name: WALK_IN_CUSTOMER_NAME,
      phone: "0000000000",
      customer_type: "Walk-in",
      notes: "Default customer used for walk-in repair jobs.",
    },
  });
}

export async function getNextRepairJobCode(): Promise<string> {
  return nextCode("repair_jobs", "job_code", "JOB");
}

export type RepairJobFilters = {
  search?: string;
  status?: string;
  mechanicId?: string;
  actorUserId?: string;
  actorRoles?: string[];
};

/**
 * A mechanic may only see jobs assigned to them. Managers, administrators and
 * cashiers keep the full workshop view because they coordinate every job.
 */
function normalizeMechanicIds(input: unknown): bigint[] {
  const raw = Array.isArray(input) ? input : (input === undefined || input === null || input === "" ? [] : [input]);
  const ids: bigint[] = [];
  for (const v of raw) {
    const id = toBigIntOrNull(v as any);
    if (id && !ids.some((x) => x === id)) ids.push(id);
  }
  return ids;
}

async function mechanicScope(userId: string | undefined): Promise<bigint | null> {
  if (!userId) return null;
  const employee = await prisma.employees.findFirst({
    where: { user_id: BigInt(userId) },
    select: { id: true },
  });
  return employee?.id ?? null;
}

function isMechanicOnly(roles: string[] | undefined) {
  if (!Array.isArray(roles) || !roles.includes("Mechanic")) return false;
  return !roles.some((role) => ["Administrator", "Manager", "Cashier", "Storekeeper"].includes(role));
}

/**
 * Mechanics may only request/edit parts on repair jobs assigned to them.
 * Managers, administrators, cashiers and storekeepers are not scoped here.
 */
async function assertMechanicAssignment(
  tx: any,
  job: { id?: bigint; mechanic_id?: bigint | null },
  userId: bigint | undefined,
  roles: string[] | undefined,
) {
  if (!isMechanicOnly(roles)) return;
  const employee = userId
    ? await tx.employees.findFirst({
        where: { user_id: userId },
        select: { id: true },
      })
    : null;
  if (!employee) throw new Error("This repair job is not assigned to you.");
  if (job.mechanic_id && job.mechanic_id === employee.id) return;
  const assignedIds: bigint[] = Array.isArray((job as any).mechanicIds) ? (job as any).mechanicIds : [];
  if (assignedIds.some((id) => id === employee.id)) return;
  if (job.id) {
    const link = await tx.repair_job_mechanics.findFirst({ where: { repair_job_id: job.id, employee_id: employee.id }, select: { id: true } });
    if (link) return;
  }
  throw new Error("This repair job is not assigned to you.");
}

export async function listRepairJobs(filters: RepairJobFilters = {}): Promise<RepairJobSummary[]> {
  const where: any = {};

  if (filters.status && filters.status !== "All Statuses") {
    where.job_status = normalizeStatus(filters.status);
  }

  if (filters.mechanicId) {
    const mechanicId = toBigIntOrNull(filters.mechanicId);
    if (mechanicId) {
      where.AND = [
        ...(where.AND ?? []),
        { OR: [{ mechanic_id: mechanicId }, { repair_job_mechanics: { some: { employee_id: mechanicId } } }] },
      ];
    }
  }

  if (isMechanicOnly(filters.actorRoles)) {
    const scopedMechanicId = await mechanicScope(filters.actorUserId);
    if (!scopedMechanicId) return [];
    const scopeOr = [{ mechanic_id: scopedMechanicId }, { repair_job_mechanics: { some: { employee_id: scopedMechanicId } } }];
    where.AND = [...(where.AND ?? []), { OR: scopeOr }];
  }

  if (filters.search && filters.search.trim()) {
    const term = filters.search.trim();
    where.AND = [
      ...(where.AND ?? []),
      {
        OR: [
          { job_code: { contains: term } },
          { vehicle_number: { contains: term } },
          { customers: { full_name: { contains: term } } },
        ],
      },
    ];
  }

  const rows = await prisma.repair_jobs.findMany({
    where,
    include: repairJobInclude,
    orderBy: { created_at: "desc" },
  });

  return rows.map(mapSummary);
}

export async function getRepairJobById(
  id: bigint,
  actor?: { userId?: string; roles?: string[] },
): Promise<RepairJobDetail | null> {
  const row = await prisma.repair_jobs.findUnique({ where: { id }, include: repairJobInclude });
  if (!row) return null;
  if (isMechanicOnly(actor?.roles)) {
    const scopedMechanicId = await mechanicScope(actor?.userId);
    const assigned = (row.repair_job_mechanics ?? []).some((m: any) => m.employee_id === scopedMechanicId) || row.mechanic_id === scopedMechanicId;
    if (!scopedMechanicId || !assigned) return null;
  }
  return mapDetail(row);
}

export async function getRepairJobOptions() {
  const walkIn = await ensureWalkInCustomer();
  
  // Ensure there is at least one selectable mechanic when the employees table is empty.
  const totalEmployees = await prisma.employees.count();
  if (totalEmployees === 0) {
    const defaultMechanics = [
      { code: "EMP-001", name: "Kasun Silva", position: "Senior Mechanic" },
      { code: "EMP-002", name: "Ruwan Jayasuriya", position: "Mechanic" },
      { code: "EMP-003", name: "Dinesh Kumara", position: "Electrician" },
      { code: "EMP-004", name: "Ajith Fernando", position: "Mechanic" },
    ];
    for (const m of defaultMechanics) {
      await prisma.employees.upsert({
        where: { employee_code: m.code },
        update: {},
        create: {
          employee_code: m.code,
          full_name: m.name,
          position: m.position,
          phone: "0771234567",
          is_active: true,
        },
      }).catch(() => {});
    }
  }

  // If users were created with the Mechanic role (User Management), make sure
  // they appear as assignable mechanics by ensuring a linked employee record.
  const mechanicUsers = await prisma.users.findMany({
    where: {
      is_active: true,
      user_roles: { some: { roles: { role_name: "Mechanic" } } },
    },
    select: { id: true, full_name: true, phone: true, email: true },
  });
  for (const u of mechanicUsers) {
    const existing = await prisma.employees.findFirst({ where: { user_id: u.id } });
    if (existing) {
      // Keep the employee active and in sync with the user name/role.
      if (!existing.is_active || existing.full_name !== u.full_name || !existing.position) {
        await prisma.employees.update({
          where: { id: existing.id },
          data: {
            is_active: true,
            full_name: u.full_name,
            position: existing.position || "Mechanic",
            phone: existing.phone ?? u.phone ?? null,
            email: existing.email ?? u.email ?? null,
          },
        }).catch(() => {});
      }
      continue;
    }
    const code = await nextCode("employees", "employee_code", "EMP");
    await prisma.employees.create({
      data: {
        employee_code: code,
        full_name: u.full_name,
        phone: u.phone ?? null,
        email: u.email ?? null,
        position: "Mechanic",
        is_active: true,
        user_id: u.id,
      },
    }).catch(() => {});
  }

  const mechanicRoleFilter = [
    { position: { contains: "mechanic", mode: "insensitive" as const } },
    { department: { contains: "mechanic", mode: "insensitive" as const } },
    { users: { user_roles: { some: { roles: { role_name: "Mechanic" } } } } },
  ];

  const [customers, vehicles, activeMechanics, parts, vehicleTypes] = await Promise.all([
    prisma.customers.findMany({ orderBy: { full_name: "asc" } }),
    // Do not include relations here: a vehicle can reference a customer or type
    // that no longer exists, which makes Prisma's include throw. Join in memory.
    prisma.vehicles.findMany({ orderBy: { registration_number: "asc" } }),
    prisma.employees.findMany({ where: { is_active: true, OR: mechanicRoleFilter }, orderBy: { full_name: "asc" } }),
    prisma.parts.findMany({ include: { part_stock: true }, where: { is_active: true }, orderBy: { part_name: "asc" } }),
    prisma.vehicle_types.findMany({ orderBy: { type_name: "asc" } }),
  ]);

  const customerNameById = new Map(customers.map((c) => [c.id.toString(), c.full_name]));
  const vehicleTypeNameById = new Map(vehicleTypes.map((t) => [t.id.toString(), t.type_name]));

  // Only mechanic-role/position employees should be assignable as mechanics.
  // If none are marked active, fall back to inactive mechanic records (still
  // mechanic-only) so existing assignments remain selectable.
  const mechanicRows =
    activeMechanics.length > 0
      ? activeMechanics
      : await prisma.employees.findMany({
          where: { OR: mechanicRoleFilter },
          orderBy: { full_name: "asc" },
        });

  return {
    walkInCustomerId: walkIn.id.toString(),
    customers: customers.map((c) => ({ id: c.id.toString(), name: c.full_name, phone: c.phone, email: c.email ?? "", address: c.address ?? "" })),
    vehicles: vehicles.map((v) => ({ id: v.id.toString(), reg: v.registration_number, model: v.model ?? "", make: v.make ?? "", type: vehicleTypeNameById.get(v.vehicle_type_id.toString()) ?? "Vehicle", customerId: v.customer_id.toString(), customerName: customerNameById.get(v.customer_id.toString()) ?? "" })),
    mechanics: mechanicRows.map((m) => ({ id: m.id.toString(), name: m.full_name, designation: m.position ?? (m as any).department ?? "" })),
    parts: parts.map((p) => {
      const stocks = (p as any).part_stock ?? [];
      const newQty = Number(stocks.find((s: any) => s.condition_type === "BRAND_NEW")?.quantity ?? 0);
      const reconQty = Number(stocks.find((s: any) => s.condition_type === "RECONDITIONED")?.quantity ?? 0);
      return { id: p.id.toString(), code: p.part_code, name: p.part_name, sellingPrice: Number(p.selling_price ?? 0), newQty, reconQty, active: Boolean(p.is_active) };
    }),
    vehicleTypes: vehicleTypes.map((t) => t.type_name),
  };
}

export type CreateRepairJobPartInput = {
  partId?: string;
  condition?: string;
  quantity?: number | string;
  unitPrice?: number | string | null;
};

export type CreateRepairJobInput = {
  customer?: { id?: string; fullName?: string; phone?: string; email?: string; address?: string; };
  vehicle?: { id?: string; registrationNumber?: string; model?: string; make?: string; typeName?: string; year?: number | null; colour?: string; };
  receivedAt?: string;
  expectedCompletion?: string;
  priority?: string;
  mechanicId?: string;
  mechanicIds?: string[];
  services?: string;
  complaint?: string;
  inspectionNotes?: string;
  additionalNotes?: string;
  estimatedCost?: number;
  parts?: CreateRepairJobPartInput[];
  otherCharges?: number;
  actorRoles?: string[];
  createdBy?: bigint;
};

type NormalizedCreatePart = {
  partId: bigint;
  condition: Condition;
  quantity: number;
  unitPrice: number | null;
};

/**
 * Validates the spare parts supplied with a new repair job and merges duplicate
 * part/condition lines. The frontend already combines duplicates, but the API
 * must be safe on its own because callers can post arbitrary JSON.
 */
function normalizeCreateParts(raw: unknown): NormalizedCreatePart[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) throw new Error("Spare parts must be a list.");
  const merged = new Map<string, NormalizedCreatePart>();

  raw.forEach((entry, index) => {
    if (!entry || typeof entry !== "object") {
      throw new Error(`Spare part line ${index + 1} is invalid.`);
    }
    const record = entry as Record<string, unknown>;
    const partId = toBigIntOrNull(record.partId);
    if (!partId) throw new Error(`Spare part line ${index + 1} is missing a valid part.`);
    const condition = toCondition(record.condition);
    const quantity = toPositiveInt(record.quantity, "Quantity");

    let unitPrice: number | null = null;
    if (record.unitPrice !== undefined && record.unitPrice !== null && record.unitPrice !== "") {
      const parsed = Number(record.unitPrice);
      if (!Number.isFinite(parsed) || parsed < 0) {
        throw new Error("Unit price must be a valid non-negative number.");
      }
      unitPrice = round2(parsed);
    }

    const key = `${partId.toString()}:${condition}`;
    const existing = merged.get(key);
    if (existing) {
      existing.quantity += quantity;
      if (unitPrice !== null) existing.unitPrice = unitPrice;
    } else {
      merged.set(key, { partId, condition, quantity, unitPrice });
    }
  });

  return [...merged.values()];
}

export async function createRepairJob(input: CreateRepairJobInput): Promise<RepairJobDetail> {
  const requestedParts = normalizeCreateParts(input.parts);
  const otherCharges = Number(input.otherCharges ?? 0);
  if (!Number.isFinite(otherCharges) || otherCharges < 0) {
    throw new Error("Other charges must be a valid non-negative number.");
  }
  const canPriceParts = canSetSellingPrice(input.actorRoles);
  let customerId = toBigIntOrNull(input.customer?.id);
  if (customerId) {
    const existingCustomer = await prisma.customers.findUnique({ where: { id: customerId } });
    if (!existingCustomer) customerId = null;
  }
  if (!customerId) {
    const fullName = input.customer?.fullName?.trim();
    if (!fullName) {
      const walkIn = await ensureWalkInCustomer();
      customerId = walkIn.id;
    } else {
      const phone = input.customer?.phone?.trim() ?? "";
      if (!phone) throw new Error("Customer phone number is required.");
      const created = await prisma.customers.create({
        data: {
          customer_code: await nextCode("customers", "customer_code", "CUS"),
          full_name: fullName,
          phone,
          email: input.customer?.email?.trim() || null,
          address: input.customer?.address?.trim() || null,
        },
      });
      customerId = created.id;
    }
  }
  if (!customerId) throw new Error("Customer is required.");
  const resolvedCustomerId: bigint = customerId;

  let vehicleId = toBigIntOrNull(input.vehicle?.id);
  let registration = "";
  if (vehicleId) {
    const existingVehicle = await prisma.vehicles.findUnique({ where: { id: vehicleId } });
    if (!existingVehicle) vehicleId = null;
    else registration = existingVehicle.registration_number;
  }
  if (!vehicleId) {
    registration = input.vehicle?.registrationNumber?.trim() ?? "";
    if (!registration) throw new Error("Vehicle registration number is required.");
    const existingByReg = await prisma.vehicles.findUnique({ where: { registration_number: registration } });
    if (existingByReg) {
      vehicleId = existingByReg.id;
    } else {
      const typeName = input.vehicle?.typeName?.trim() || "Car";
      let vehicleType = await prisma.vehicle_types.findUnique({ where: { type_name: typeName } });
      if (!vehicleType) vehicleType = await prisma.vehicle_types.create({ data: { type_name: typeName } });
      const createdVehicle = await prisma.vehicles.create({
        data: {
          vehicle_code: await nextCode("vehicles", "vehicle_code", "VEH"),
          customer_id: resolvedCustomerId,
          vehicle_type_id: vehicleType.id,
          registration_number: registration,
          model: input.vehicle?.model?.trim() || null,
          make: input.vehicle?.make?.trim() || null,
          year: input.vehicle?.year ?? null,
          colour: input.vehicle?.colour?.trim() || null,
        },
      });
      vehicleId = createdVehicle.id;
    }
  }

  const statusCode = "RECEIVED";

  // The repair job and its spare-part lines are created together so a partial
  // failure never leaves a job without the parts the cashier submitted.
  const jobId = await prisma.$transaction(async (tx) => {
    const partIds = requestedParts.map((line) => line.partId);
    const partRows = partIds.length
      ? await tx.parts.findMany({
          where: { id: { in: partIds } },
          include: { part_stock: true },
        })
      : [];
    const partsById = new Map(partRows.map((part) => [part.id.toString(), part]));

    const lines = requestedParts.map((line) => {
      const part = partsById.get(line.partId.toString());
      if (!part) throw new Error("One of the selected spare parts no longer exists.");
      if (!part.is_active) {
        throw new Error(`Part ${part.part_code} is inactive and cannot be added.`);
      }
      // Only cashiers, managers and administrators may override the catalogue
      // selling price. Everyone else uses the stored part price.
      const unitPrice =
        canPriceParts && line.unitPrice !== null
          ? line.unitPrice
          : round2(Number(part.selling_price ?? 0));
      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        throw new Error("Unit price must be a valid non-negative number.");
      }
      return {
        partId: line.partId,
        condition: line.condition,
        quantity: line.quantity,
        unitPrice,
        subtotal: round2(line.quantity * unitPrice),
      };
    });

    const partsTotal = round2(lines.reduce((sum, line) => sum + line.subtotal, 0));
    // Never trust a frontend total. When parts are supplied the backend owns
    // the calculation: parts + labour (none yet at creation) + other charges.
    const estimatedCost =
      lines.length > 0
        ? round2(partsTotal + otherCharges)
        : round2(Number(input.estimatedCost ?? otherCharges));

    const jobCode = await nextCode("repair_jobs", "job_code", "JOB", tx);
    const job = await tx.repair_jobs.create({
      data: {
        job_code: jobCode,
        vehicle_number: registration,
        job_status: statusCode,
        description: input.services?.trim() || input.complaint?.trim() || null,
        customer_id: resolvedCustomerId,
        vehicle_id: vehicleId,
        mechanic_id: (normalizeMechanicIds(input.mechanicIds ?? input.mechanicId)[0] ?? toBigIntOrNull(input.mechanicId)),
        priority: normalizePriority(input.priority),
        complaint: input.complaint?.trim() || null,
        inspection_notes: input.inspectionNotes?.trim() || null,
        additional_notes: input.additionalNotes?.trim() || null,
        estimated_completion: input.expectedCompletion ? new Date(input.expectedCompletion) : null,
        estimated_cost: estimatedCost,
        ...(input.receivedAt ? { created_at: new Date(input.receivedAt) } : {}),
      },
    });

    const mechanicIds = normalizeMechanicIds(input.mechanicIds ?? input.mechanicId);
    if (mechanicIds.length > 0) {
      await tx.repair_job_mechanics.createMany({
        data: mechanicIds.map((employeeId) => ({ repair_job_id: job.id, employee_id: employeeId })),
      });
    }

    for (const line of lines) {
      // Create each line individually so its stock movement can reference the
      // saved line id. applyStockDelta validates availability and throws when
      // stock is insufficient, rolling the whole job creation back.
      const partLine = await tx.repair_job_parts.create({
        data: {
          repair_job_id: job.id,
          part_id: line.partId,
          condition_type: line.condition,
          quantity: line.quantity,
          unit_price: line.unitPrice,
          subtotal: line.subtotal,
          stock_status: "ISSUED" as const,
        },
      });
      await applyStockDelta({
        tx,
        partId: line.partId,
        condition: line.condition,
        delta: -line.quantity,
        movementType: "REPAIR_ISSUE",
        referenceType: "REPAIR_JOB_PART",
        referenceId: partLine.id,
        reason: `Repair issue ${job.job_code} / ${partsById.get(line.partId.toString())?.part_code ?? line.partId}`,
        userId: input.createdBy ?? null,
      });
    }
    await tx.repair_job_status_history.create({
      data: {
        repair_job_id: job.id,
        new_status: statusCode,
        notes:
          lines.length > 0
            ? `Repair job created with ${lines.length} spare-part line(s); stock deducted on add.`
            : "Repair job created.",
        changed_by: input.createdBy ?? null,
      },
    });

    return job.id;
  });

  const row = await prisma.repair_jobs.findUnique({ where: { id: jobId }, include: repairJobInclude });
  if (!row) throw new Error("Repair job could not be loaded after creation.");
  return mapDetail(row);
}

export type UpdateRepairJobCustomerInput = {
  fullName?: string;
  phone?: string;
  email?: string;
  address?: string;
};

export type UpdateRepairJobVehicleInput = {
  registrationNumber?: string;
  typeName?: string;
  make?: string;
  model?: string;
  year?: number | string | null;
  colour?: string;
};

export type UpdateRepairJobInput = {
  expectedCompletion?: string | null;
  priority?: string;
  mechanicId?: string | null;
  mechanicIds?: string[] | null;
  services?: string;
  complaint?: string;
  inspectionNotes?: string;
  additionalNotes?: string;
  estimatedCost?: number;
  status?: string;
  notes?: string;
  customer?: UpdateRepairJobCustomerInput;
  vehicle?: UpdateRepairJobVehicleInput;
  changedBy?: bigint;
  actorRoles?: string[];
};

function isManagerOrAdmin(roles: string[] | undefined) {
  return Array.isArray(roles) && (roles.includes("Administrator") || roles.includes("Manager"));
}

function canSetSellingPrice(roles: string[] | undefined) {
  return (
    Array.isArray(roles) &&
    roles.some((role) => ["Administrator", "Manager", "Cashier"].includes(role))
  );
}

async function assertInvoiceAmendable(tx: any, repairJobId: bigint, actorRoles?: string[]) {
  const invoice = await tx.invoices.findFirst({
    where: { repair_job_id: repairJobId },
    orderBy: { id: "asc" },
    select: { invoice_status: true },
  });
  const locked =
    invoice?.invoice_status === "PAID" || invoice?.invoice_status === "CANCELLED";
  if (locked && !isManagerOrAdmin(actorRoles)) {
    throw new Error(
      "This repair invoice is finalized. Only an Administrator/Manager can amend it.",
    );
  }
  return locked;
}

function assertJobEditable(job: any, actorRoles?: string[], allowReopen = false) {
  const status = String(job.job_status ?? "");
  if (status === "CANCELLED") {
    if (!isManagerOrAdmin(actorRoles)) throw new Error("Cancelled jobs cannot be modified. An authorized manager/admin must reopen the job.");
    if (!allowReopen) throw new Error("Cancelled jobs cannot be modified. Reopen the job with an authorized status change first.");
  }
  if (status === "COMPLETED" || status === "DELIVERED") {
    if (!isManagerOrAdmin(actorRoles) || !allowReopen) {
      throw new Error("Completed/delivered jobs cannot be modified without an authorized reopen/amendment (manager/admin status change).");
    }
  }
}

export async function updateRepairJob(id: bigint, input: UpdateRepairJobInput): Promise<RepairJobDetail> {
  const existing = await prisma.repair_jobs.findUnique({ where: { id } });
  if (!existing) throw new Error("Repair job not found.");
  await assertMechanicAssignment(prisma as any, existing, input.changedBy, input.actorRoles);

  const nextStatusCode = input.status !== undefined ? normalizeStatus(input.status) : null;
  const reopening = !!nextStatusCode && ["COMPLETED", "DELIVERED", "CANCELLED"].includes(String(existing.job_status)) && !["COMPLETED", "DELIVERED", "CANCELLED"].includes(nextStatusCode);
  if (reopening && !isManagerOrAdmin(input.actorRoles)) {
    throw new Error("Only an Administrator/Manager can reopen a completed or cancelled job.");
  }

  if (nextStatusCode === "CANCELLED" && String(existing.job_status) !== "CANCELLED") {
    const issuedCount = await prisma.repair_job_parts.count({
      where: { repair_job_id: id, stock_status: "ISSUED" },
    });
    if (issuedCount > 0) {
      throw new Error("Return all issued parts before cancelling this repair job.");
    }
  }

  // Customer, vehicle and complaint/inspection corrections update the shared
  // customer & vehicle master records and the job's notes. They are allowed on
  // finalized jobs so staff can fix data-entry mistakes without reopening the
  // job. Everything that changes the job's workflow or money stays blocked.
  const recordFieldsOnly =
    (input.customer !== undefined ||
      input.vehicle !== undefined ||
      input.complaint !== undefined ||
      input.inspectionNotes !== undefined ||
      input.additionalNotes !== undefined) &&
    input.status === undefined &&
    input.expectedCompletion === undefined &&
    input.priority === undefined &&
    input.mechanicId === undefined &&
    input.mechanicIds === undefined &&
    input.services === undefined &&
    input.estimatedCost === undefined;

  // Block edits to finalized jobs unless this is an authorized reopen.
  if (!recordFieldsOnly) assertJobEditable(existing, input.actorRoles, reopening);

  const data: any = { updated_at: new Date() };
  if (input.expectedCompletion !== undefined) data.estimated_completion = input.expectedCompletion ? new Date(input.expectedCompletion) : null;
  if (input.priority !== undefined) data.priority = normalizePriority(input.priority);
  if (input.mechanicIds !== undefined) {
    const ids = normalizeMechanicIds(input.mechanicIds ?? []);
    data.mechanic_id = ids[0] ?? null;
  } else if (input.mechanicId !== undefined) {
    data.mechanic_id = toBigIntOrNull(input.mechanicId);
  }
  if (input.services !== undefined) data.description = input.services || null;
  if (input.complaint !== undefined) data.complaint = input.complaint || null;
  if (input.inspectionNotes !== undefined) data.inspection_notes = input.inspectionNotes || null;
  if (input.additionalNotes !== undefined) data.additional_notes = input.additionalNotes || null;
  if (input.estimatedCost !== undefined) data.estimated_cost = input.estimatedCost;
  if (nextStatusCode) data.job_status = nextStatusCode;

  if (input.customer) {
    const customerId = existing.customer_id;
    if (!customerId) throw new Error("This repair job has no linked customer record to update.");
    const patch = input.customer;
    const customerData: any = { updated_at: new Date() };
    if (patch.fullName !== undefined) {
      const fullName = patch.fullName.trim();
      if (!fullName) throw new Error("Customer name is required.");
      customerData.full_name = fullName;
    }
    if (patch.phone !== undefined) {
      const phone = patch.phone.trim();
      if (!phone) throw new Error("Customer phone number is required.");
      customerData.phone = phone;
    }
    if (patch.email !== undefined) customerData.email = patch.email.trim() || null;
    if (patch.address !== undefined) customerData.address = patch.address.trim() || null;
    await prisma.customers.update({ where: { id: customerId }, data: customerData });
  }

  if (input.vehicle) {
    const vehicleId = existing.vehicle_id;
    if (!vehicleId) throw new Error("This repair job has no linked vehicle record to update.");
    const patch = input.vehicle;
    const vehicleData: any = { updated_at: new Date() };
    if (patch.registrationNumber !== undefined) {
      const registration = patch.registrationNumber.trim();
      if (!registration) throw new Error("Vehicle registration number is required.");
      const conflict = await prisma.vehicles.findFirst({
        where: { registration_number: registration, id: { not: vehicleId } },
        select: { id: true },
      });
      if (conflict) {
        throw new Error(`Registration ${registration} is already used by another vehicle.`);
      }
      vehicleData.registration_number = registration;
      // repair_jobs keeps a denormalised copy used for quick filtering.
      data.vehicle_number = registration;
    }
    if (patch.typeName !== undefined) {
      const typeName = patch.typeName.trim() || "Car";
      let vehicleType = await prisma.vehicle_types.findUnique({ where: { type_name: typeName } });
      if (!vehicleType) vehicleType = await prisma.vehicle_types.create({ data: { type_name: typeName } });
      vehicleData.vehicle_type_id = vehicleType.id;
    }
    if (patch.make !== undefined) vehicleData.make = patch.make.trim() || null;
    if (patch.model !== undefined) vehicleData.model = patch.model.trim() || null;
    if (patch.year !== undefined) {
      if (patch.year === null || patch.year === "") {
        vehicleData.year = null;
      } else {
        const year = Number(patch.year);
        if (!Number.isInteger(year) || year < 1900 || year > 2200) {
          throw new Error("Enter a valid vehicle year.");
        }
        vehicleData.year = year;
      }
    }
    if (patch.colour !== undefined) vehicleData.colour = patch.colour.trim() || null;
    await prisma.vehicles.update({ where: { id: vehicleId }, data: vehicleData });
  }

  await prisma.$transaction(async (tx) => {
    await tx.repair_jobs.update({ where: { id }, data });
    if (input.mechanicIds !== undefined) {
      const ids = normalizeMechanicIds(input.mechanicIds ?? []);
      await tx.repair_job_mechanics.deleteMany({ where: { repair_job_id: id } });
      if (ids.length > 0) {
        const existingMechanics = await tx.repair_job_mechanics.findMany({
          where: { repair_job_id: id, employee_id: { in: ids } },
          select: { employee_id: true },
        });
        const existingIds = new Set(existingMechanics.map((row) => row.employee_id));
        const newIds = ids.filter((employeeId) => !existingIds.has(employeeId));
        if (newIds.length > 0) {
          await tx.repair_job_mechanics.createMany({
            data: newIds.map((employeeId) => ({ repair_job_id: id, employee_id: employeeId })),
          });
        }
      }
    } else if (input.mechanicId !== undefined) {
      const single = toBigIntOrNull(input.mechanicId);
      await tx.repair_job_mechanics.deleteMany({ where: { repair_job_id: id } });
      if (single) await tx.repair_job_mechanics.create({ data: { repair_job_id: id, employee_id: single } });
    }
  });

  if (nextStatusCode && nextStatusCode !== existing.job_status) {
    await prisma.repair_job_status_history.create({
      data: {
        repair_job_id: id,
        old_status: existing.job_status,
        new_status: nextStatusCode,
        notes: input.notes?.trim() || (reopening ? "Job reopened by authorized user." : null),
        changed_by: input.changedBy ?? null,
      },
    });
  }

  const row = await prisma.repair_jobs.findUnique({ where: { id }, include: repairJobInclude });
  if (!row) throw new Error("Repair job could not be loaded after update.");
  return mapDetail(row);
}

export async function updateRepairJobStatus(id: bigint, status: string, notes: string | undefined, changedBy: bigint | undefined, actorRoles?: string[]): Promise<RepairJobDetail> {
  return updateRepairJob(id, { status, notes, changedBy, actorRoles });
}

async function recalcRepairEstimatedCost(tx: any, repairJobId: bigint) {
  const parts = await tx.repair_job_parts.findMany({ where: { repair_job_id: repairJobId } });
  const labour = await tx.repair_job_labour.findMany({ where: { repair_job_id: repairJobId } });
  const partsTotal = parts
    .filter((p: any) => p.stock_status !== "RETURNED")
    .reduce((sum: number, p: any) => sum + Number(p.subtotal ?? 0), 0);
  const labourTotal = labour.reduce((sum: number, l: any) => sum + Number(l.subtotal ?? 0), 0);
  const total = round2(partsTotal + labourTotal);
  await tx.repair_jobs.update({ where: { id: repairJobId }, data: { estimated_cost: total, updated_at: new Date() } });
  return total;
}
export async function addRepairJobPart(repairJobId: bigint, input: any, userId?: bigint, actorRoles?: string[]) {
  const partId = toBigIntOrNull(input.partId);
  if (!partId) throw new Error("Part is required.");
  const condition = toCondition(input.condition);
  const quantity = toPositiveInt(input.quantity, "Quantity");
  const note = String(input.reason ?? input.notes ?? "").trim();

  return prisma.$transaction(async (tx) => {
    const job = await tx.repair_jobs.findUnique({ where: { id: repairJobId } });
    if (!job) throw new Error("Repair job not found.");
    await assertMechanicAssignment(tx, job, userId, actorRoles);
    assertJobEditable(job, actorRoles, false);
    // Parts may be planned at any stage of an open job. Finalized jobs
    // (completed/delivered/cancelled) stay locked by assertJobEditable above.

    const part = await tx.parts.findUnique({ where: { id: partId }, include: { part_stock: true } });
    if (!part) throw new Error("Part not found.");
    if (!part.is_active) throw new Error("Inactive parts cannot be requested.");

    const requestedPrice =
      canSetSellingPrice(actorRoles) &&
      input.unitPrice !== undefined &&
      input.unitPrice !== null &&
      input.unitPrice !== ""
        ? Number(input.unitPrice)
        : Number(part.selling_price ?? 0);
    if (!Number.isFinite(requestedPrice) || requestedPrice < 0) throw new Error("Unit price must be valid.");

    // Adding a part to a repair job issues it immediately: stock is deducted
    // in the same transaction. Always create a new line so each addition keeps
    // its own created_at (used as the profit transaction date) and its own
    // stock movement reference. If stock is insufficient, applyStockDelta
    // throws and the line creation is rolled back.
    const partLine = await tx.repair_job_parts.create({
      data: {
        repair_job_id: repairJobId,
        part_id: partId,
        condition_type: condition,
        quantity,
        unit_price: requestedPrice,
        subtotal: round2(quantity * requestedPrice),
        stock_status: "ISSUED",
      },
    });

    await applyStockDelta({
      tx,
      partId,
      condition,
      delta: -quantity,
      movementType: "REPAIR_ISSUE",
      referenceType: "REPAIR_JOB_PART",
      referenceId: partLine.id,
      reason: `Repair issue ${job.job_code} / ${part.part_code}`,
      userId: userId ?? null,
    });

    await recalcRepairEstimatedCost(tx, repairJobId);
    await syncInvoiceIfPresent(tx, repairJobId, userId, false);
    await tx.repair_job_status_history.create({
      data: {
        repair_job_id: repairJobId,
        old_status: job.job_status,
        new_status: job.job_status,
        notes: `Part added and stock deducted: ${part.part_name} (${part.part_code}) x${quantity} [${condition}]${note ? ` - ${note}` : ""}`,
        changed_by: userId ?? null,
      },
    });
    const row = await tx.repair_jobs.findUnique({ where: { id: repairJobId }, include: repairJobInclude });
    if (!row) throw new Error("Repair job could not be loaded.");
    return mapDetail(row);
  });
}

export async function updateRepairJobPart(
  repairJobPartId: bigint,
  input: any,
  userId?: bigint,
  actorRoles?: string[],
  expectedJobId?: bigint,
) {
  return prisma.$transaction(async (tx) => {
    const line = await tx.repair_job_parts.findUnique({ where: { id: repairJobPartId }, include: { repair_jobs: true, parts: true } });
    if (!line || (expectedJobId !== undefined && line.repair_job_id !== expectedJobId)) {
      throw new Error("Repair job part not found for this repair job.");
    }
    await assertMechanicAssignment(tx, line.repair_jobs, userId, actorRoles);
    assertJobEditable(line.repair_jobs, actorRoles, false);
    if (line.stock_status === "RETURNED") {
      throw new Error("Returned part lines cannot be edited.");
    }

    const quantity = input.quantity !== undefined ? toPositiveInt(input.quantity, "Quantity") : Number(line.quantity);
    const unitPrice = canSetSellingPrice(actorRoles) && input.unitPrice !== undefined && input.unitPrice !== ""
      ? Number(input.unitPrice)
      : Number(line.unit_price);
    if (!Number.isFinite(unitPrice) || unitPrice < 0) throw new Error("Unit price must be valid.");
    const condition = input.condition ? toCondition(input.condition) : line.condition_type;
    const oldQty = Number(line.quantity);
    const oldCondition = line.condition_type as Condition;

    // For issued parts, keep inventory in sync with edits.
    if (line.stock_status === "ISSUED") {
      const invoiceLocked = await assertInvoiceAmendable(tx, line.repair_job_id, actorRoles);
      if (condition !== oldCondition) {
        // Return old stock, then deduct new stock (validates availability).
        await applyStockDelta({
          tx, partId: line.part_id, condition: oldCondition, delta: oldQty,
          movementType: "REPAIR_RETURN", referenceType: "REPAIR_JOB_PART_EDIT", referenceId: repairJobPartId,
          reason: `Repair part edit return ${line.repair_jobs.job_code} / ${line.parts.part_code}`, userId: userId ?? null,
        });
        await applyStockDelta({
          tx, partId: line.part_id, condition, delta: -quantity,
          movementType: "REPAIR_ISSUE", referenceType: "REPAIR_JOB_PART_EDIT", referenceId: repairJobPartId,
          reason: `Repair part edit issue ${line.repair_jobs.job_code} / ${line.parts.part_code}`, userId: userId ?? null,
        });
      } else if (quantity !== oldQty) {
        const delta = oldQty - quantity; // positive => return stock, negative => deduct more
        await applyStockDelta({
          tx, partId: line.part_id, condition: oldCondition, delta,
          movementType: delta > 0 ? "REPAIR_RETURN" : "REPAIR_ISSUE",
          referenceType: "REPAIR_JOB_PART_EDIT", referenceId: repairJobPartId,
          reason: `Repair part quantity edit ${line.repair_jobs.job_code} / ${line.parts.part_code}`, userId: userId ?? null,
        });
      }
      await tx.repair_job_parts.update({
        where: { id: repairJobPartId },
        data: { quantity, unit_price: unitPrice, subtotal: round2(quantity * unitPrice), condition_type: condition },
      });
      await recalcRepairEstimatedCost(tx, line.repair_job_id);
      await syncRepairJobInvoice(tx, line.repair_job_id, userId ?? null, { allowLocked: invoiceLocked });
      await tx.repair_job_status_history.create({
        data: {
          repair_job_id: line.repair_job_id,
          old_status: line.repair_jobs.job_status,
          new_status: line.repair_jobs.job_status,
          notes: `Issued part updated: ${line.parts.part_name} (${line.parts.part_code}) x${quantity} [${condition}]`,
          changed_by: userId ?? null,
        },
      });
      const row = await tx.repair_jobs.findUnique({ where: { id: line.repair_job_id }, include: repairJobInclude });
      if (!row) throw new Error("Repair job could not be loaded.");
      return mapDetail(row);
    }

    // REQUESTED (legacy) lines: no stock movement.
    await tx.repair_job_parts.update({
      where: { id: repairJobPartId },
      data: { quantity, unit_price: unitPrice, subtotal: round2(quantity * unitPrice), condition_type: condition },
    });
    await recalcRepairEstimatedCost(tx, line.repair_job_id);
    await tx.repair_job_status_history.create({
      data: {
        repair_job_id: line.repair_job_id,
        old_status: line.repair_jobs.job_status,
        new_status: line.repair_jobs.job_status,
        notes: `Requested part updated: ${line.parts.part_name} (${line.parts.part_code}) x${quantity} [${condition}]`,
        changed_by: userId ?? null,
      },
    });
    const row = await tx.repair_jobs.findUnique({ where: { id: line.repair_job_id }, include: repairJobInclude });
    if (!row) throw new Error("Repair job could not be loaded.");
    return mapDetail(row);
  });
}
export async function removeRepairJobPart(
  repairJobPartId: bigint,
  userId?: bigint,
  actorRoles?: string[],
  expectedJobId?: bigint,
) {
  return prisma.$transaction(async (tx) => {
    const line = await tx.repair_job_parts.findUnique({ where: { id: repairJobPartId }, include: { repair_jobs: true, parts: true } });
    if (!line || (expectedJobId !== undefined && line.repair_job_id !== expectedJobId)) {
      throw new Error("Repair job part not found for this repair job.");
    }
    await assertMechanicAssignment(tx, line.repair_jobs, userId, actorRoles);
    assertJobEditable(line.repair_jobs, actorRoles, false);

    // If the part was issued (stock already deducted), return it to stock before removing.
    if (line.stock_status === "ISSUED") {
      const invoiceLocked = await assertInvoiceAmendable(tx, line.repair_job_id, actorRoles);
      await applyStockDelta({
        tx,
        partId: line.part_id,
        condition: line.condition_type,
        delta: Number(line.quantity),
        movementType: "REPAIR_RETURN",
        referenceType: "REPAIR_JOB_PART_REMOVE",
        referenceId: repairJobPartId,
        reason: `Repair part removed ${line.repair_jobs.job_code} / ${line.parts.part_code}`,
        userId: userId ?? null,
      });
      await tx.repair_job_parts.delete({ where: { id: repairJobPartId } });
      await recalcRepairEstimatedCost(tx, line.repair_job_id);
      await syncRepairJobInvoice(tx, line.repair_job_id, userId ?? null, { allowLocked: invoiceLocked });
      await tx.repair_job_status_history.create({
        data: { repair_job_id: line.repair_job_id, old_status: line.repair_jobs.job_status, new_status: line.repair_jobs.job_status, notes: `Issued part removed & stock returned: ${line.parts.part_name} (${line.parts.part_code}) x${Number(line.quantity)}`, changed_by: userId ?? null },
      });
      const row = await tx.repair_jobs.findUnique({ where: { id: line.repair_job_id }, include: repairJobInclude });
      if (!row) throw new Error("Repair job could not be loaded.");
      return mapDetail(row);
    }

    if (line.stock_status !== "REQUESTED") {
      throw new Error("Only requested/issued parts can be removed. Returned parts cannot be removed.");
    }

    await tx.repair_job_parts.delete({ where: { id: repairJobPartId } });
    await recalcRepairEstimatedCost(tx, line.repair_job_id);
    await tx.repair_job_status_history.create({
      data: { repair_job_id: line.repair_job_id, old_status: line.repair_jobs.job_status, new_status: line.repair_jobs.job_status, notes: `Requested part removed: ${line.parts.part_name} (${line.parts.part_code}) x${Number(line.quantity)}`, changed_by: userId ?? null },
    });
    const row = await tx.repair_jobs.findUnique({ where: { id: line.repair_job_id }, include: repairJobInclude });
    if (!row) throw new Error("Repair job could not be loaded.");
    return mapDetail(row);
  });
}
export async function issueRepairJobPart(
  repairJobPartId: bigint,
  userId?: bigint,
  quantityToIssue?: number,
  actorRoles?: string[],
  expectedJobId?: bigint,
) {
  return prisma.$transaction(async (tx) => {
    const line = await tx.repair_job_parts.findUnique({ where: { id: repairJobPartId }, include: { parts: true, repair_jobs: true } });
    if (!line || (expectedJobId !== undefined && line.repair_job_id !== expectedJobId)) {
      throw new Error("Repair job part not found for this repair job.");
    }
    assertJobEditable(line.repair_jobs, actorRoles, false);
    if (String(line.repair_jobs.job_status) === "CANCELLED") throw new Error("Cannot issue parts for a cancelled job.");

    if (line.stock_status === "ISSUED") {
      const row = await tx.repair_jobs.findUnique({ where: { id: line.repair_job_id }, include: repairJobInclude });
      if (!row) throw new Error("Repair job could not be loaded.");
      return { job: mapDetail(row), alreadyIssued: true };
    }
    if (line.stock_status === "RETURNED") throw new Error("Returned part lines cannot be issued.");

    const qty = quantityToIssue !== undefined ? toPositiveInt(quantityToIssue, "Issue quantity") : Number(line.quantity);
    if (qty > Number(line.quantity)) throw new Error("Cannot issue more than requested quantity.");
    const part = line.parts;
    if (!part.is_active) throw new Error("Inactive parts cannot be issued.");

    // Idempotency: if movement already exists for this line, do not deduct again.
    const existingMovement = await tx.stock_movements.findFirst({
      where: { reference_type: "REPAIR_JOB_PART", reference_id: repairJobPartId, movement_type: "REPAIR_ISSUE" },
      select: { id: true },
    });
    if (existingMovement) {
      await tx.repair_job_parts.update({ where: { id: repairJobPartId }, data: { stock_status: "ISSUED" } });
      await recalcRepairEstimatedCost(tx, line.repair_job_id);
      await syncRepairJobInvoice(tx, line.repair_job_id, userId ?? null, { allowLocked: true });
      const row = await tx.repair_jobs.findUnique({ where: { id: line.repair_job_id }, include: repairJobInclude });
      if (!row) throw new Error("Repair job could not be loaded.");
      return { job: mapDetail(row), alreadyIssued: true };
    }

    const invoiceLocked = await assertInvoiceAmendable(tx, line.repair_job_id, actorRoles);

    // Lock/check happens inside applyStockDelta (SELECT FOR UPDATE). This prevents negative stock.
    await applyStockDelta({
      tx,
      partId: line.part_id,
      condition: line.condition_type,
      delta: -qty,
      movementType: "REPAIR_ISSUE",
      referenceType: "REPAIR_JOB_PART",
      referenceId: repairJobPartId,
      reason: `Repair issue ${line.repair_jobs.job_code} / ${part.part_code}`,
      userId: userId ?? null,
    });

    if (qty === Number(line.quantity)) {
      await tx.repair_job_parts.update({ where: { id: repairJobPartId }, data: { stock_status: "ISSUED" } });
    } else {
      // Split: issued portion becomes ISSUED line; remainder stays REQUESTED.
      // Preserve original created_at on the remaining REQUESTED line so its
      // Daily Profit "added date" remains the original add/save date.
      await tx.repair_job_parts.update({ where: { id: repairJobPartId }, data: { quantity: qty, subtotal: round2(qty * Number(line.unit_price)), stock_status: "ISSUED" } });
      const remaining = Number(line.quantity) - qty;
      await tx.repair_job_parts.create({
        data: {
          repair_job_id: line.repair_job_id,
          part_id: line.part_id,
          condition_type: line.condition_type,
          quantity: remaining,
          unit_price: line.unit_price,
          subtotal: round2(remaining * Number(line.unit_price)),
          stock_status: "REQUESTED",
          created_at: line.created_at,
        },
      });
    }

    await tx.repair_job_status_history.create({
      data: {
        repair_job_id: line.repair_job_id,
        old_status: line.repair_jobs.job_status,
        new_status: line.repair_jobs.job_status,
        notes: `Part issued: ${part.part_name} (${part.part_code}) x${qty} [${line.condition_type}]${invoiceLocked ? " (finalized invoice amended by authorized user)" : ""}`,
        changed_by: userId ?? null,
      },
    });

    await recalcRepairEstimatedCost(tx, line.repair_job_id);
    await syncRepairJobInvoice(tx, line.repair_job_id, userId ?? null, { allowLocked: invoiceLocked });

    const row = await tx.repair_jobs.findUnique({ where: { id: line.repair_job_id }, include: repairJobInclude });
    if (!row) throw new Error("Repair job could not be loaded.");
    return { job: mapDetail(row), alreadyIssued: false };
  });
}

export async function returnRepairJobPart(
  repairJobPartId: bigint,
  userId?: bigint,
  quantityToReturn?: number,
  actorRoles?: string[],
  expectedJobId?: bigint,
) {
  return prisma.$transaction(async (tx) => {
    const line = await tx.repair_job_parts.findUnique({ where: { id: repairJobPartId }, include: { parts: true, repair_jobs: true } });
    if (!line || (expectedJobId !== undefined && line.repair_job_id !== expectedJobId)) {
      throw new Error("Repair job part not found for this repair job.");
    }
    assertJobEditable(line.repair_jobs, actorRoles, false);
    if (line.stock_status !== "ISSUED") throw new Error("Only issued parts can be returned.");

    const qty = quantityToReturn !== undefined ? toPositiveInt(quantityToReturn, "Return quantity") : Number(line.quantity);
    // The line quantity is reduced on every partial return, so it already
    // represents the outstanding issued quantity.
    const outstanding = Number(line.quantity);
    if (qty > outstanding) throw new Error(`Cannot return more than outstanding issued quantity (${outstanding}).`);

    const invoiceLocked = await assertInvoiceAmendable(tx, line.repair_job_id, actorRoles);

    await applyStockDelta({
      tx,
      partId: line.part_id,
      condition: line.condition_type,
      delta: qty,
      movementType: "REPAIR_RETURN",
      referenceType: "REPAIR_JOB_PART_RETURN",
      referenceId: repairJobPartId,
      reason: `Repair return ${line.repair_jobs.job_code} / ${line.parts.part_code}`,
      userId: userId ?? null,
    });

    const remaining = Number(line.quantity) - qty;
    if (remaining === 0) {
      await tx.repair_job_parts.update({ where: { id: repairJobPartId }, data: { stock_status: "RETURNED" } });
    } else {
      await tx.repair_job_parts.update({ where: { id: repairJobPartId }, data: { quantity: remaining, subtotal: round2(remaining * Number(line.unit_price)), stock_status: "ISSUED" } });
      await tx.repair_job_parts.create({
        data: {
          repair_job_id: line.repair_job_id,
          part_id: line.part_id,
          condition_type: line.condition_type,
          quantity: qty,
          unit_price: line.unit_price,
          subtotal: round2(qty * Number(line.unit_price)),
          stock_status: "RETURNED",
        },
      });
    }

    await tx.repair_job_status_history.create({
      data: {
        repair_job_id: line.repair_job_id,
        old_status: line.repair_jobs.job_status,
        new_status: line.repair_jobs.job_status,
        notes: `Part returned: ${line.parts.part_name} (${line.parts.part_code}) x${qty} [${line.condition_type}]${invoiceLocked ? " (finalized invoice amended by authorized user)" : ""}`,
        changed_by: userId ?? null,
      },
    });

    await recalcRepairEstimatedCost(tx, line.repair_job_id);
    await syncRepairJobInvoice(tx, line.repair_job_id, userId ?? null, { allowLocked: invoiceLocked });

    const row = await tx.repair_jobs.findUnique({ where: { id: line.repair_job_id }, include: repairJobInclude });
    if (!row) throw new Error("Repair job could not be loaded.");
    return mapDetail(row);
  });
}

async function syncInvoiceIfPresent(
  tx: any,
  repairJobId: bigint,
  userId: bigint | undefined,
  allowLocked: boolean,
) {
  const existing = await tx.invoices.findFirst({
    where: { repair_job_id: repairJobId },
    select: { id: true },
  });
  if (!existing) return;
  await syncRepairJobInvoice(tx, repairJobId, userId ?? null, { allowLocked });
}

export async function addRepairJobLabour(
  repairJobId: bigint,
  input: any,
  userId?: bigint,
  actorRoles?: string[],
) {
  const description = String(input.description ?? "").trim();
  if (!description) throw new Error("Labour description is required.");
  const quantity = toPositiveInt(input.quantity ?? 1, "Quantity");
  const unitPrice = Number(input.unitPrice ?? 0);
  if (!Number.isFinite(unitPrice) || unitPrice < 0) {
    throw new Error("Unit price must be a valid non-negative number.");
  }
  const subtotal = round2(quantity * unitPrice);

  return prisma.$transaction(async (tx) => {
    const job = await tx.repair_jobs.findUnique({ where: { id: repairJobId } });
    if (!job) throw new Error("Repair job not found.");
    await assertMechanicAssignment(tx, job, userId, actorRoles);
    assertJobEditable(job, actorRoles, false);
    const invoiceLocked = await assertInvoiceAmendable(tx, repairJobId, actorRoles);

    await tx.repair_job_labour.create({
      data: {
        repair_job_id: repairJobId,
        description,
        quantity,
        unit_price: unitPrice,
        subtotal,
      },
    });
    await recalcRepairEstimatedCost(tx, repairJobId);
    await tx.repair_job_status_history.create({
      data: {
        repair_job_id: repairJobId,
        old_status: job.job_status,
        new_status: job.job_status,
        notes: `Labour added: ${description} x${quantity}`,
        changed_by: userId ?? null,
      },
    });
    await syncInvoiceIfPresent(tx, repairJobId, userId, invoiceLocked);

    const row = await tx.repair_jobs.findUnique({ where: { id: repairJobId }, include: repairJobInclude });
    if (!row) throw new Error("Repair job could not be loaded.");
    return mapDetail(row);
  });
}

export async function updateRepairJobLabour(
  repairJobId: bigint,
  labourId: bigint,
  input: any,
  userId?: bigint,
  actorRoles?: string[],
) {
  return prisma.$transaction(async (tx) => {
    const line = await tx.repair_job_labour.findUnique({ where: { id: labourId } });
    if (!line || line.repair_job_id !== repairJobId) {
      throw new Error("Repair job labour line not found for this repair job.");
    }
    const job = await tx.repair_jobs.findUnique({ where: { id: repairJobId } });
    if (!job) throw new Error("Repair job not found.");
    await assertMechanicAssignment(tx, job, userId, actorRoles);
    assertJobEditable(job, actorRoles, false);
    const invoiceLocked = await assertInvoiceAmendable(tx, repairJobId, actorRoles);

    const description =
      input.description !== undefined ? String(input.description ?? "").trim() : line.description;
    if (!description) throw new Error("Labour description is required.");
    const quantity = input.quantity !== undefined ? toPositiveInt(input.quantity, "Quantity") : Number(line.quantity);
    const unitPrice = input.unitPrice !== undefined ? Number(input.unitPrice) : Number(line.unit_price);
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      throw new Error("Unit price must be a valid non-negative number.");
    }
    const subtotal = round2(quantity * unitPrice);

    await tx.repair_job_labour.update({
      where: { id: labourId },
      data: { description, quantity, unit_price: unitPrice, subtotal },
    });
    await recalcRepairEstimatedCost(tx, repairJobId);
    await tx.repair_job_status_history.create({
      data: {
        repair_job_id: repairJobId,
        old_status: job.job_status,
        new_status: job.job_status,
        notes: `Labour updated: ${description} x${quantity}`,
        changed_by: userId ?? null,
      },
    });
    await syncInvoiceIfPresent(tx, repairJobId, userId, invoiceLocked);

    const row = await tx.repair_jobs.findUnique({ where: { id: repairJobId }, include: repairJobInclude });
    if (!row) throw new Error("Repair job could not be loaded.");
    return mapDetail(row);
  });
}

export async function removeRepairJobLabour(
  repairJobId: bigint,
  labourId: bigint,
  userId?: bigint,
  actorRoles?: string[],
) {
  return prisma.$transaction(async (tx) => {
    const line = await tx.repair_job_labour.findUnique({ where: { id: labourId } });
    if (!line || line.repair_job_id !== repairJobId) {
      throw new Error("Repair job labour line not found for this repair job.");
    }
    const job = await tx.repair_jobs.findUnique({ where: { id: repairJobId } });
    if (!job) throw new Error("Repair job not found.");
    await assertMechanicAssignment(tx, job, userId, actorRoles);
    assertJobEditable(job, actorRoles, false);
    const invoiceLocked = await assertInvoiceAmendable(tx, repairJobId, actorRoles);

    await tx.repair_job_labour.delete({ where: { id: labourId } });
    await recalcRepairEstimatedCost(tx, repairJobId);
    await tx.repair_job_status_history.create({
      data: {
        repair_job_id: repairJobId,
        old_status: job.job_status,
        new_status: job.job_status,
        notes: `Labour removed: ${line.description} x${Number(line.quantity)}`,
        changed_by: userId ?? null,
      },
    });
    await syncInvoiceIfPresent(tx, repairJobId, userId, invoiceLocked);

    const row = await tx.repair_jobs.findUnique({ where: { id: repairJobId }, include: repairJobInclude });
    if (!row) throw new Error("Repair job could not be loaded.");
    return mapDetail(row);
  });
}

export async function deleteRepairJob(id: bigint): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.repair_jobs.findUnique({ where: { id } });
    if (!existing) throw new Error("Repair job not found.");
    const invoiceCount = await tx.invoices.count({ where: { repair_job_id: id } });
    if (invoiceCount > 0) {
      throw new Error("Repair job has an invoice and cannot be deleted. Keep the record for audit and amend it instead.");
    }

    // Issued parts were deducted from stock when they were added to the job.
    // Deleting the job removes the part lines, so restore those quantities in
    // the same transaction or the stock would be lost permanently.
    const issuedParts = await tx.repair_job_parts.findMany({
      where: { repair_job_id: id, stock_status: "ISSUED" },
      include: { parts: { select: { part_code: true } } },
    });
    for (const line of issuedParts) {
      await applyStockDelta({
        tx,
        partId: line.part_id,
        condition: line.condition_type,
        delta: Number(line.quantity),
        movementType: "REPAIR_RETURN",
        referenceType: "REPAIR_JOB_PART_RETURN",
        referenceId: line.id,
        reason: `Repair job deleted / ${line.parts?.part_code ?? line.part_id}`,
        userId: null,
      });
    }

    await tx.repair_job_status_history.deleteMany({ where: { repair_job_id: id } });
    await tx.repair_job_parts.deleteMany({ where: { repair_job_id: id } });
    await tx.repair_job_labour.deleteMany({ where: { repair_job_id: id } });
    await tx.repair_jobs.delete({ where: { id } });
  });
}
