import { prisma } from "../config/prisma";
import { applyStockDelta, toCondition, toPositiveInt } from "./stock.service";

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

const repairJobInclude = {
  customers: true,
  vehicles: { include: { vehicle_types: true } },
  mechanic: true,
  repair_job_parts: { include: { parts: true } },
  repair_job_labour: true,
  repair_job_status_history: {
    include: { users: { select: { full_name: true } } },
    orderBy: { changed_at: "asc" as const },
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
    month: "short",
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
  mechanic: string;
  initials: string;
  priority: RepairJobPriority;
  status: string;
  statusCode: string;
  cost: number;
  expectedCompletion: string | null;
  createdAt: string;
};

export type RepairJobPart = {
  id: string;
  code: string;
  name: string;
  condition: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  stockStatus: string;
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
};

function mapSummary(row: any): RepairJobSummary {
  const customer = row.customers;
  const vehicle = row.vehicles;
  const parts = row.repair_job_parts ?? [];
  const labour = row.repair_job_labour ?? [];
  const partsTotal = parts.reduce((sum: number, p: any) => sum + Number(p.subtotal ?? 0), 0);
  const labourTotal = labour.reduce((sum: number, l: any) => sum + Number(l.subtotal ?? 0), 0);
  const estimated = Number(row.estimated_cost ?? 0);
  const cost = estimated > 0 ? estimated : partsTotal + labourTotal;
  const customerName = customer?.full_name ?? "Walk-in Customer";
  const mechanicName = row.mechanic?.full_name ?? "Unassigned";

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
    mechanicId: row.mechanic_id ? row.mechanic_id.toString() : null,
    mechanic: mechanicName,
    initials: row.mechanic ? initialsOf(mechanicName) : "--",
    priority: priorityLabel(row.priority),
    status: statusLabel(row.job_status),
    statusCode: row.job_status,
    cost,
    expectedCompletion: row.estimated_completion ? toDateInput(row.estimated_completion) : null,
    createdAt: toIsoString(row.created_at),
  };
}

function mapDetail(row: any): RepairJobDetail {
  const summary = mapSummary(row);
  const customer = row.customers;
  const vehicle = row.vehicles;

  const parts: RepairJobPart[] = (row.repair_job_parts ?? []).map((p: any) => ({
    id: p.id.toString(),
    code: p.parts?.part_code ?? "",
    name: p.parts?.part_name ?? "Part",
    condition: p.condition_type === "RECONDITIONED" ? "Reconditioned" : "Brand New",
    quantity: Number(p.quantity ?? 0),
    unitPrice: Number(p.unit_price ?? 0),
    subtotal: Number(p.subtotal ?? 0),
    stockStatus: p.stock_status ?? "REQUESTED",
  }));

  const labour: RepairJobLabour[] = (row.repair_job_labour ?? []).map((l: any) => ({
    id: l.id.toString(),
    description: l.description,
    quantity: Number(l.quantity ?? 0),
    unitPrice: Number(l.unit_price ?? 0),
    subtotal: Number(l.subtotal ?? 0),
  }));

  const history: RepairJobHistoryItem[] = (row.repair_job_status_history ?? []).map(
    (h: any) => ({
      id: h.id.toString(),
      status: statusLabel(h.new_status),
      oldStatus: h.old_status ? statusLabel(h.old_status) : null,
      notes: h.notes ?? "",
      changedBy: h.users?.full_name ?? "System",
      changedAt: toIsoString(h.changed_at),
    }),
  );

  const partsTotal = parts.reduce((sum, p) => sum + p.subtotal, 0);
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
  };
}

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

/**
 * Returns the single shared walk-in customer, creating it once if the database
 * does not have one yet. Existing walk-in records are reused, never duplicated.
 */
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
};

export async function listRepairJobs(filters: RepairJobFilters = {}): Promise<RepairJobSummary[]> {
  const where: any = {};

  if (filters.status && filters.status !== "All Statuses") {
    where.job_status = normalizeStatus(filters.status);
  }

  if (filters.mechanicId) {
    const mechanicId = toBigIntOrNull(filters.mechanicId);
    if (mechanicId) where.mechanic_id = mechanicId;
  }

  if (filters.search && filters.search.trim()) {
    const term = filters.search.trim();
    where.OR = [
      { job_code: { contains: term } },
      { vehicle_number: { contains: term } },
      { customers: { full_name: { contains: term } } },
    ];
  }

  const rows = await prisma.repair_jobs.findMany({
    where,
    include: repairJobInclude,
    orderBy: { created_at: "desc" },
  });

  return rows.map(mapSummary);
}

export async function getRepairJobById(id: bigint): Promise<RepairJobDetail | null> {
  const row = await prisma.repair_jobs.findUnique({ where: { id }, include: repairJobInclude });
  return row ? mapDetail(row) : null;
}

export async function getRepairJobOptions() {
  const walkIn = await ensureWalkInCustomer();
  const [customers, vehicles, mechanics, parts, vehicleTypes] = await Promise.all([
    prisma.customers.findMany({ orderBy: { full_name: "asc" } }),
    prisma.vehicles.findMany({
      include: { vehicle_types: true, customers: true },
      orderBy: { registration_number: "asc" },
    }),
    prisma.employees.findMany({
      where: { is_active: true },
      orderBy: { full_name: "asc" },
    }),
    prisma.parts.findMany({ include: { part_stock: true }, orderBy: { part_name: "asc" } }),
    prisma.vehicle_types.findMany({ orderBy: { type_name: "asc" } }),
  ]);

  return {
    walkInCustomerId: walkIn.id.toString(),
    customers: customers.map((c) => ({
      id: c.id.toString(),
      name: c.full_name,
      phone: c.phone,
      email: c.email ?? "",
      address: c.address ?? "",
    })),
    vehicles: vehicles.map((v) => ({
      id: v.id.toString(),
      reg: v.registration_number,
      model: v.model ?? "",
      make: v.make ?? "",
      type: v.vehicle_types?.type_name ?? "Vehicle",
      customerId: v.customer_id.toString(),
      customerName: v.customers?.full_name ?? "",
    })),
    mechanics: mechanics.map((m) => ({
      id: m.id.toString(),
      name: m.full_name,
      designation: m.position ?? "",
    })),
    parts: parts.map((p) => {
      const stocks = (p as any).part_stock ?? [];
      const newQty = Number(stocks.find((s: any) => s.condition_type === "BRAND_NEW")?.quantity ?? 0);
      const reconQty = Number(stocks.find((s: any) => s.condition_type === "RECONDITIONED")?.quantity ?? 0);
      return {
        id: p.id.toString(),
        code: p.part_code,
        name: p.part_name,
        sellingPrice: Number(p.selling_price ?? 0),
        newQty,
        reconQty,
        active: Boolean(p.is_active),
      };
    }),
    vehicleTypes: vehicleTypes.map((t) => t.type_name),
  };
}

export type CreateRepairJobInput = {
  customer?: {
    id?: string;
    fullName?: string;
    phone?: string;
    email?: string;
    address?: string;
  };
  vehicle?: {
    id?: string;
    registrationNumber?: string;
    model?: string;
    make?: string;
    typeName?: string;
    year?: number | null;
    colour?: string;
  };
  receivedAt?: string;
  expectedCompletion?: string;
  priority?: string;
  mechanicId?: string;
  services?: string;
  complaint?: string;
  inspectionNotes?: string;
  additionalNotes?: string;
  estimatedCost?: number;
  createdBy?: bigint;
};

export async function createRepairJob(input: CreateRepairJobInput): Promise<RepairJobDetail> {
  // Resolve or create the customer.
  let customerId = toBigIntOrNull(input.customer?.id);

  if (customerId) {
    const existingCustomer = await prisma.customers.findUnique({ where: { id: customerId } });
    if (!existingCustomer) {
      customerId = null;
    }
  }

  if (!customerId) {
    const fullName = input.customer?.fullName?.trim();
    if (!fullName) {
      // No customer supplied: default to the single shared walk-in customer.
      const walkIn = await ensureWalkInCustomer();
      customerId = walkIn.id;
    } else {
      const phone = input.customer?.phone?.trim() ?? "";
      if (!phone) {
        throw new Error("Customer phone number is required.");
      }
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

  if (!customerId) {
    throw new Error("Customer is required.");
  }
  const resolvedCustomerId: bigint = customerId;

  // Resolve or create the vehicle.
  let vehicleId = toBigIntOrNull(input.vehicle?.id);
  let registration = "";

  if (vehicleId) {
    const existingVehicle = await prisma.vehicles.findUnique({ where: { id: vehicleId } });
    if (!existingVehicle) {
      vehicleId = null;
    } else {
      registration = existingVehicle.registration_number;
    }
  }

  if (!vehicleId) {
    registration = input.vehicle?.registrationNumber?.trim() ?? "";
    if (!registration) {
      throw new Error("Vehicle registration number is required.");
    }

    const existingByReg = await prisma.vehicles.findUnique({
      where: { registration_number: registration },
    });

    if (existingByReg) {
      vehicleId = existingByReg.id;
    } else {
      const typeName = input.vehicle?.typeName?.trim() || "Car";
      let vehicleType = await prisma.vehicle_types.findUnique({
        where: { type_name: typeName },
      });
      if (!vehicleType) {
        vehicleType = await prisma.vehicle_types.create({ data: { type_name: typeName } });
      }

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
  const jobCode = await nextCode("repair_jobs", "job_code", "JOB");

  const job = await prisma.repair_jobs.create({
    data: {
      job_code: jobCode,
      vehicle_number: registration,
      job_status: statusCode,
      description: input.services?.trim() || input.complaint?.trim() || null,
      customer_id: resolvedCustomerId,
      vehicle_id: vehicleId,
      mechanic_id: toBigIntOrNull(input.mechanicId),
      priority: normalizePriority(input.priority),
      complaint: input.complaint?.trim() || null,
      inspection_notes: input.inspectionNotes?.trim() || null,
      additional_notes: input.additionalNotes?.trim() || null,
      estimated_completion: input.expectedCompletion ? new Date(input.expectedCompletion) : null,
      estimated_cost: input.estimatedCost ?? 0,
      ...(input.receivedAt ? { created_at: new Date(input.receivedAt) } : {}),
    },
  });

  await prisma.repair_job_status_history.create({
    data: {
      repair_job_id: job.id,
      new_status: statusCode,
      notes: "Repair job created.",
      changed_by: input.createdBy ?? null,
    },
  });

  const row = await prisma.repair_jobs.findUnique({
    where: { id: job.id },
    include: repairJobInclude,
  });

  if (!row) throw new Error("Repair job could not be loaded after creation.");
  return mapDetail(row);
}

export type UpdateRepairJobInput = {
  expectedCompletion?: string | null;
  priority?: string;
  mechanicId?: string | null;
  services?: string;
  complaint?: string;
  inspectionNotes?: string;
  additionalNotes?: string;
  estimatedCost?: number;
  status?: string;
  notes?: string;
  changedBy?: bigint;
};

export async function updateRepairJob(
  id: bigint,
  input: UpdateRepairJobInput,
): Promise<RepairJobDetail> {
  const existing = await prisma.repair_jobs.findUnique({ where: { id } });
  if (!existing) {
    throw new Error("Repair job not found.");
  }

  const data: any = { updated_at: new Date() };

  if (input.expectedCompletion !== undefined) {
    data.estimated_completion = input.expectedCompletion
      ? new Date(input.expectedCompletion)
      : null;
  }
  if (input.priority !== undefined) {
    data.priority = normalizePriority(input.priority);
  }
  if (input.mechanicId !== undefined) {
    data.mechanic_id = toBigIntOrNull(input.mechanicId);
  }
  if (input.services !== undefined) {
    data.description = input.services || null;
  }
  if (input.complaint !== undefined) {
    data.complaint = input.complaint || null;
  }
  if (input.inspectionNotes !== undefined) {
    data.inspection_notes = input.inspectionNotes || null;
  }
  if (input.additionalNotes !== undefined) {
    data.additional_notes = input.additionalNotes || null;
  }
  if (input.estimatedCost !== undefined) {
    data.estimated_cost = input.estimatedCost;
  }

  let newStatusCode: string | null = null;
  if (input.status !== undefined) {
    newStatusCode = normalizeStatus(input.status);
    data.job_status = newStatusCode;
  }

  await prisma.repair_jobs.update({ where: { id }, data });

  if (newStatusCode && newStatusCode !== existing.job_status) {
    await prisma.repair_job_status_history.create({
      data: {
        repair_job_id: id,
        old_status: existing.job_status,
        new_status: newStatusCode,
        notes: input.notes?.trim() || null,
        changed_by: input.changedBy ?? null,
      },
    });
  }

  const row = await prisma.repair_jobs.findUnique({ where: { id }, include: repairJobInclude });
  if (!row) throw new Error("Repair job could not be loaded after update.");
  return mapDetail(row);
}

export async function updateRepairJobStatus(
  id: bigint,
  status: string,
  notes: string | undefined,
  changedBy: bigint | undefined,
): Promise<RepairJobDetail> {
  return updateRepairJob(id, { status, notes, changedBy });
}



export type RepairPartInput = {
  partId: string;
  condition: string;
  quantity: number;
  unitPrice?: number;
};

async function recalcRepairEstimatedCost(tx: any, repairJobId: bigint) {
  const parts = await tx.repair_job_parts.findMany({ where: { repair_job_id: repairJobId } });
  const labour = await tx.repair_job_labour.findMany({ where: { repair_job_id: repairJobId } });
  const partsTotal = parts.reduce((sum: number, p: any) => sum + Number(p.subtotal ?? 0), 0);
  const labourTotal = labour.reduce((sum: number, l: any) => sum + Number(l.subtotal ?? 0), 0);
  const total = Math.round((partsTotal + labourTotal) * 100) / 100;
  await tx.repair_jobs.update({ where: { id: repairJobId }, data: { estimated_cost: total, updated_at: new Date() } });
  return total;
}

export async function addRepairJobPart(repairJobId: bigint, input: any, userId?: bigint) {
  const partId = toBigIntOrNull(input.partId);
  if (!partId) throw new Error("Part is required.");
  const condition = toCondition(input.condition);
  const quantity = toPositiveInt(input.quantity, "Quantity");

  return prisma.$transaction(async (tx) => {
    const job = await tx.repair_jobs.findUnique({ where: { id: repairJobId } });
    if (!job) throw new Error("Repair job not found.");
    if (["CANCELLED", "DELIVERED"].includes(String(job.job_status))) throw new Error("Parts cannot be added to a cancelled or delivered job.");
    const part = await tx.parts.findUnique({ where: { id: partId }, include: { part_stock: true } });
    if (!part) throw new Error("Part not found.");
    if (!part.is_active) throw new Error("Inactive parts cannot be requested.");

    const stock = (part.part_stock ?? []).find((s: any) => s.condition_type === condition);
    const available = Number(stock?.quantity ?? 0);
    if (quantity > available) {
      // allow request creation? prompt says "Prevent issuing more than available quantity" and "Do not deduct stock merely because a part is requested".
      // But also "Show available stock..." - requesting more than available is risky; block to be safe.
      throw new Error("Requested quantity exceeds available " + (condition === "BRAND_NEW" ? "brand new" : "reconditioned") + " stock (" + available + ").");
    }

    const unitPrice = input.unitPrice !== undefined ? Number(input.unitPrice) : Number(part.selling_price ?? 0);
    if (!Number.isFinite(unitPrice) || unitPrice < 0) throw new Error("Unit price must be valid.");
    const subtotal = Math.round(quantity * unitPrice * 100) / 100;

    const existing = await tx.repair_job_parts.findFirst({
      where: { repair_job_id: repairJobId, part_id: partId, condition_type: condition, stock_status: "REQUESTED" },
    });

    if (existing) {
      const newQty = Number(existing.quantity) + quantity;
      if (newQty > available) throw new Error("Requested quantity exceeds available stock (" + available + ").");
      await tx.repair_job_parts.update({
        where: { id: existing.id },
        data: { quantity: newQty, unit_price: unitPrice, subtotal: Math.round(newQty * unitPrice * 100) / 100 },
      });
    } else {
      await tx.repair_job_parts.create({
        data: {
          repair_job_id: repairJobId,
          part_id: partId,
          condition_type: condition,
          quantity,
          unit_price: unitPrice,
          subtotal,
          stock_status: "REQUESTED",
        },
      });
    }

    await recalcRepairEstimatedCost(tx, repairJobId);
    const row = await tx.repair_jobs.findUnique({ where: { id: repairJobId }, include: repairJobInclude });
    return mapDetail(row);
  });
}

export async function issueRepairJobPart(repairJobPartId: bigint, userId?: bigint, quantityToIssue?: number) {
  return prisma.$transaction(async (tx) => {
    const line = await tx.repair_job_parts.findUnique({ where: { id: repairJobPartId }, include: { parts: true, repair_jobs: true } });
    if (!line) throw new Error("Repair job part not found.");
    if (line.stock_status === "ISSUED") {
      const row = await tx.repair_jobs.findUnique({ where: { id: line.repair_job_id }, include: repairJobInclude });
      return { job: mapDetail(row), alreadyIssued: true };
    }
    if (line.stock_status === "RETURNED") throw new Error("Returned part lines cannot be issued.");
    const qty = quantityToIssue !== undefined ? toPositiveInt(quantityToIssue, "Issue quantity") : Number(line.quantity);
    if (qty > Number(line.quantity)) throw new Error("Cannot issue more than requested quantity.");
    const part = line.parts;
    if (!part.is_active) throw new Error("Inactive parts cannot be issued.");

    const existingMovement = await tx.stock_movements.findFirst({
      where: { reference_type: "REPAIR_JOB_PART", reference_id: repairJobPartId, movement_type: "REPAIR_ISSUE" },
      select: { id: true },
    });
    if (existingMovement) {
      await tx.repair_job_parts.update({ where: { id: repairJobPartId }, data: { stock_status: "ISSUED" } });
      const row = await tx.repair_jobs.findUnique({ where: { id: line.repair_job_id }, include: repairJobInclude });
      return { job: mapDetail(row), alreadyIssued: true };
    }

    await applyStockDelta({
      tx,
      partId: line.part_id,
      condition: line.condition_type,
      delta: -qty,
      movementType: "REPAIR_ISSUE",
      referenceType: "REPAIR_JOB_PART",
      referenceId: repairJobPartId,
      reason: "Repair issue " + line.repair_jobs.job_code + " / " + part.part_code,
      userId: userId ?? null,
    });

    if (qty === Number(line.quantity)) {
      await tx.repair_job_parts.update({ where: { id: repairJobPartId }, data: { stock_status: "ISSUED" } });
    } else {
      await tx.repair_job_parts.update({ where: { id: repairJobPartId }, data: { quantity: qty, subtotal: Math.round(qty * Number(line.unit_price) * 100) / 100, stock_status: "ISSUED" } });
      const remaining = Number(line.quantity) - qty;
      await tx.repair_job_parts.create({
        data: {
          repair_job_id: line.repair_job_id,
          part_id: line.part_id,
          condition_type: line.condition_type,
          quantity: remaining,
          unit_price: line.unit_price,
          subtotal: Math.round(remaining * Number(line.unit_price) * 100) / 100,
          stock_status: "REQUESTED",
        },
      });
    }

    await recalcRepairEstimatedCost(tx, line.repair_job_id);
    const row = await tx.repair_jobs.findUnique({ where: { id: line.repair_job_id }, include: repairJobInclude });
    return { job: mapDetail(row), alreadyIssued: false };
  });
}

export async function returnRepairJobPart(repairJobPartId: bigint, userId?: bigint, quantityToReturn?: number) {
  return prisma.$transaction(async (tx) => {
    const line = await tx.repair_job_parts.findUnique({ where: { id: repairJobPartId }, include: { parts: true, repair_jobs: true } });
    if (!line) throw new Error("Repair job part not found.");
    if (line.stock_status !== "ISSUED") throw new Error("Only issued parts can be returned.");
    const qty = quantityToReturn !== undefined ? toPositiveInt(quantityToReturn, "Return quantity") : Number(line.quantity);
    if (qty > Number(line.quantity)) throw new Error("Cannot return more than the issued quantity.");

    const movements = await tx.stock_movements.findMany({
      where: { reference_type: "REPAIR_JOB_PART_RETURN", reference_id: repairJobPartId, movement_type: "REPAIR_RETURN" },
      select: { quantity_change: true },
    });
    const alreadyReturned = movements.reduce((s: number, m: any) => s + Number(m.quantity_change ?? 0), 0);
    const outstanding = Number(line.quantity) - alreadyReturned;
    if (qty > outstanding) throw new Error("Cannot return more than outstanding issued quantity (" + outstanding + ").");

    await applyStockDelta({
      tx,
      partId: line.part_id,
      condition: line.condition_type,
      delta: qty,
      movementType: "REPAIR_RETURN",
      referenceType: "REPAIR_JOB_PART_RETURN",
      referenceId: repairJobPartId,
      reason: "Repair return " + line.repair_jobs.job_code + " / " + line.parts.part_code,
      userId: userId ?? null,
    });

    const remaining = Number(line.quantity) - qty;
    if (remaining === 0) {
      await tx.repair_job_parts.update({ where: { id: repairJobPartId }, data: { stock_status: "RETURNED" } });
    } else {
      await tx.repair_job_parts.update({
        where: { id: repairJobPartId },
        data: { quantity: remaining, subtotal: Math.round(remaining * Number(line.unit_price) * 100) / 100, stock_status: "ISSUED" },
      });
      await tx.repair_job_parts.create({
        data: {
          repair_job_id: line.repair_job_id,
          part_id: line.part_id,
          condition_type: line.condition_type,
          quantity: qty,
          unit_price: line.unit_price,
          subtotal: Math.round(qty * Number(line.unit_price) * 100) / 100,
          stock_status: "RETURNED",
        },
      });
    }

    await recalcRepairEstimatedCost(tx, line.repair_job_id);
    const row = await tx.repair_jobs.findUnique({ where: { id: line.repair_job_id }, include: repairJobInclude });
    return mapDetail(row);
  });
}
export async function deleteRepairJob(id: bigint): Promise<void> {
  const existing = await prisma.repair_jobs.findUnique({ where: { id } });
  if (!existing) {
    throw new Error("Repair job not found.");
  }

  await prisma.repair_job_status_history.deleteMany({ where: { repair_job_id: id } });
  await prisma.repair_job_parts.deleteMany({ where: { repair_job_id: id } });
  await prisma.repair_job_labour.deleteMany({ where: { repair_job_id: id } });
  await prisma.repair_jobs.delete({ where: { id } });
}

