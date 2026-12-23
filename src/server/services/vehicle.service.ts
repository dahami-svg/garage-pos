import { db } from "../config/db";
import { displayDate, isoString, nextCode } from "../utils/http";

const vehicleInclude = {
  // Do not include customers: imported data contains vehicles whose customer
  // was deleted. Join in memory to tolerate a missing related record.
  vehicle_types: true,
  _count: { select: { repair_jobs: true } },
  repair_jobs: {
    orderBy: { created_at: "desc" as const },
    take: 1,
    select: { created_at: true },
  },
};

export type VehicleView = {
  numericId: string;
  id: string;
  reg: string;
  customerId: string;
  customer: string;
  phone: string;
  type: string;
  brand: string;
  model: string;
  year: number | null;
  colour: string;
  fuel: string;
  chassis: string;
  engine: string;
  last: string;
  jobs: number;
  createdAt: string;
};

function mapVehicle(row: any, customerMap?: Map<string, any>): VehicleView {
  const lastJob = row.repair_jobs?.[0];
  const lastDate = lastJob?.created_at ?? row.created_at;
  const customer = customerMap?.get(row.customer_id?.toString()) ?? row.customers;
  return {
    numericId: row.id.toString(),
    id: row.vehicle_code,
    reg: row.registration_number,
    customerId: row.customer_id?.toString() ?? "",
    customer: customer?.full_name ?? "",
    phone: customer?.phone ?? "",
    type: row.vehicle_types?.type_name ?? "Vehicle",
    brand: row.make ?? "",
    model: row.model ?? "",
    year: row.year ?? null,
    colour: row.colour ?? "",
    fuel: row.fuel_type ?? "",
    chassis: row.chassis_number ?? "",
    engine: row.engine_number ?? "",
    last: displayDate(lastDate),
    jobs: row._count?.repair_jobs ?? 0,
    createdAt: isoString(row.created_at),
  };
}

async function customerMapForVehicles(rows: Array<{ customer_id: bigint | null }>) {
  const ids = Array.from(
    new Set(rows.map((r) => r.customer_id?.toString()).filter((id): id is string => Boolean(id))),
  );
  if (ids.length === 0) return new Map<string, { id: bigint; full_name: string; phone: string | null }>();
  const customers = await db.customers.findMany({
    where: { id: { in: ids.map((id) => BigInt(id)) } },
    select: { id: true, full_name: true, phone: true },
  });
  return new Map<string, any>(customers.map((c) => [c.id.toString(), c]));
}

export async function listVehicles(): Promise<VehicleView[]> {
  const rows = await db.vehicles.findMany({
    orderBy: { created_at: "desc" },
  });
  if (!rows.length) return [];
  const vehicleIds = rows.map((row: any) => row.id);
  const typeIds = Array.from(new Set(rows.map((row: any) => row.vehicle_type_id).filter((id: any) => id != null)));
  const [types, jobs] = await Promise.all([
    typeIds.length ? db.vehicle_types.findMany({ where: { id: { in: typeIds } } }) : [],
    db.repair_jobs.findMany({
      where: { vehicle_id: { in: vehicleIds } },
      select: { vehicle_id: true, created_at: true },
    }),
  ]);
  const typeMap = new Map(types.map((type: any) => [type.id.toString(), type]));
  const jobStats = new Map<string, { count: number; latest: Date | string | null }>();
  for (const job of jobs) {
    const key = job.vehicle_id?.toString();
    if (!key) continue;
    const stats = jobStats.get(key) ?? { count: 0, latest: null };
    stats.count += 1;
    const time = job.created_at ? new Date(job.created_at).getTime() : NaN;
    const latestTime = stats.latest ? new Date(stats.latest).getTime() : NaN;
    if (Number.isFinite(time) && (!Number.isFinite(latestTime) || time > latestTime)) stats.latest = job.created_at;
    jobStats.set(key, stats);
  }
  const customerMap = await customerMapForVehicles(rows as Array<{ customer_id: bigint | null }>);
  return rows.map((row: any) => {
    const stats = jobStats.get(row.id.toString());
    return mapVehicle({
      ...row,
      vehicle_types: typeMap.get(row.vehicle_type_id?.toString()),
      _count: { repair_jobs: stats?.count ?? 0 },
      repair_jobs: stats?.latest ? [{ created_at: stats.latest }] : [],
    }, customerMap);
  });
}

export async function getVehicle(id: bigint): Promise<VehicleView | null> {
  const row = await db.vehicles.findUnique({ where: { id }, include: vehicleInclude });
  if (!row) return null;
  const customerMap = await customerMapForVehicles([row as { customer_id: bigint | null }]);
  return mapVehicle(row, customerMap);
}

export type VehicleInput = {
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  registrationNumber?: string;
  type?: string;
  brand?: string;
  model?: string;
  year?: number | string | null;
  colour?: string;
  fuel?: string;
  chassis?: string;
  engine?: string;
  notes?: string;
};

async function resolveCustomerId(value: unknown): Promise<bigint | null> {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const numeric = /^\d+$/.test(raw) ? BigInt(raw) : null;
  if (numeric) {
    const byId = await db.customers.findUnique({ where: { id: numeric } });
    if (byId) return byId.id;
  }
  const byCode = await db.customers.findUnique({ where: { customer_code: raw } });
  if (byCode) return byCode.id;
  return null;
}

async function resolveOrCreateCustomer(input: VehicleInput): Promise<bigint> {
  const resolved = await resolveCustomerId(input.customerId);
  if (resolved) return resolved;

  const name = (input.customerName ?? "").trim();
  const phone = (input.customerPhone ?? "").trim();
  if (!name) throw new Error("Customer is required.");
  if (!phone) throw new Error("Customer phone number is required.");

  const created = await db.customers.create({
    data: {
      customer_code: await nextCode("customers", "customer_code", "CUS"),
      full_name: name,
      phone,
    },
  });
  return created.id;
}

async function resolveVehicleTypeId(typeName: string | undefined): Promise<bigint> {
  const name = (typeName ?? "").trim() || "Car";
  const existing = await db.vehicle_types.findUnique({ where: { type_name: name } });
  if (existing) return existing.id;
  const created = await db.vehicle_types.create({ data: { type_name: name } });
  return created.id;
}

function parseYear(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const year = Math.trunc(n);
  if (year < 1900 || year > 2100) throw new Error("Manufactured year must be valid.");
  return year;
}

export async function createVehicle(input: VehicleInput): Promise<VehicleView> {
  const customerId = await resolveOrCreateCustomer(input);
  const reg = (input.registrationNumber ?? "").trim();
  if (!reg) throw new Error("Registration number is required.");
  if (!/^[A-Za-z0-9 -]{3,30}$/.test(reg)) {
    throw new Error("Registration number format is invalid.");
  }
  const existing = await db.vehicles.findUnique({ where: { registration_number: reg } });
  if (existing) throw new Error("A vehicle with this registration number already exists.");

  const vehicleTypeId = await resolveVehicleTypeId(input.type);
  const year = parseYear(input.year);

  const created = await db.vehicles.create({
    data: {
      vehicle_code: await nextCode("vehicles", "vehicle_code", "VEH"),
      customer_id: customerId,
      vehicle_type_id: vehicleTypeId,
      registration_number: reg,
      make: (input.brand ?? "").trim() || null,
      model: (input.model ?? "").trim() || null,
      year,
      colour: (input.colour ?? "").trim() || null,
      fuel_type: (input.fuel ?? "").trim() || null,
      chassis_number: (input.chassis ?? "").trim() || null,
      engine_number: (input.engine ?? "").trim() || null,
      notes: (input.notes ?? "").trim() || null,
    },
    include: vehicleInclude,
  });
  return mapVehicle(created);
}

export async function updateVehicle(id: bigint, input: VehicleInput): Promise<VehicleView> {
  const existing = await db.vehicles.findUnique({ where: { id } });
  if (!existing) throw new Error("Vehicle not found.");

  const data: any = { updated_at: new Date() };

  if (input.customerId !== undefined || input.customerName !== undefined || input.customerPhone !== undefined) {
    // If a concrete customerId is provided use it; otherwise if name/phone provided create/resolve.
    const resolved = await resolveCustomerId(input.customerId);
    if (resolved) {
      data.customer_id = resolved;
    } else if ((input.customerName ?? "").trim()) {
      data.customer_id = await resolveOrCreateCustomer(input);
    } else if (input.customerId !== undefined) {
      throw new Error("Customer is required.");
    }
  }
  if (input.registrationNumber !== undefined) {
    const reg = input.registrationNumber.trim();
    if (!reg) throw new Error("Registration number is required.");
    if (!/^[A-Za-z0-9 -]{3,30}$/.test(reg)) {
      throw new Error("Registration number format is invalid.");
    }
    const dup = await db.vehicles.findUnique({ where: { registration_number: reg } });
    if (dup && dup.id !== id) throw new Error("A vehicle with this registration number already exists.");
    data.registration_number = reg;
  }
  if (input.type !== undefined) {
    data.vehicle_type_id = await resolveVehicleTypeId(input.type);
  }
  if (input.brand !== undefined) data.make = input.brand.trim() || null;
  if (input.model !== undefined) data.model = input.model.trim() || null;
  if (input.year !== undefined) data.year = parseYear(input.year);
  if (input.colour !== undefined) data.colour = input.colour.trim() || null;
  if (input.fuel !== undefined) data.fuel_type = input.fuel.trim() || null;
  if (input.chassis !== undefined) data.chassis_number = input.chassis.trim() || null;
  if (input.engine !== undefined) data.engine_number = input.engine.trim() || null;
  if (input.notes !== undefined) data.notes = input.notes.trim() || null;

  const updated = await db.vehicles.update({ where: { id }, data, include: vehicleInclude });
  return mapVehicle(updated);
}
