import { prisma } from "../config/prisma";
import {
  dateInput,
  displayDate,
  initialsOf,
  isoString,
  money,
  nextCode,
  paletteColor,
} from "../utils/http";

export type CustomerView = {
  numericId: string;
  id: string;
  name: string;
  initials: string;
  phone: string;
  altPhone: string;
  email: string;
  address: string;
  city: string;
  registered: string;
  type: string;
  status: string;
  vehicles: number;
  jobs: number;
  spent: number;
  outstanding: number;
  notes: string;
  color: string;
};

function mapCustomer(row: any, stats?: { vehicles: number; jobs: number; spent: number; outstanding: number }): CustomerView {
  const spent = stats?.spent ?? (row.invoices ?? []).reduce(
    (sum: number, invoice: any) =>
      invoice.invoice_status === "CANCELLED" ? sum : sum + money(invoice.paid_amount),
    0,
  );
  const outstanding = stats?.outstanding ?? (row.invoices ?? []).reduce(
    (sum: number, invoice: any) =>
      invoice.invoice_status === "CANCELLED" ? sum : sum + money(invoice.balance_amount),
    0,
  );

  return {
    numericId: row.id.toString(),
    id: row.customer_code,
    name: row.full_name,
    initials: initialsOf(row.full_name),
    phone: row.phone ?? "",
    altPhone: row.alt_phone ?? "",
    email: row.email ?? "",
    address: row.address ?? "",
    city: row.city ?? "",
    registered: displayDate(row.created_at),
    type: row.customer_type ?? "Individual",
    status: row.is_active ? "Active" : "Inactive",
    vehicles: stats?.vehicles ?? (row.vehicles ?? []).length,
    jobs: stats?.jobs ?? (row.repair_jobs ?? []).length,
    spent,
    outstanding,
    notes: row.notes ?? "",
    color: paletteColor(row.customer_code),
  };
}

export async function listCustomers(): Promise<CustomerView[]> {
  const rows = await prisma.customers.findMany({
    orderBy: { created_at: "desc" },
    take: 500,
    select: {
      id: true,
      customer_code: true,
      full_name: true,
      phone: true,
      alt_phone: true,
      email: true,
      address: true,
      city: true,
      created_at: true,
      customer_type: true,
      is_active: true,
      notes: true,
    },
  });

  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.id);
  const [vehicleGroups, jobGroups, invoiceRows] = await Promise.all([
    prisma.vehicles.groupBy({ by: ["customer_id"], where: { customer_id: { in: ids } }, _count: { _all: true } }),
    prisma.repair_jobs.groupBy({ by: ["customer_id"], where: { customer_id: { in: ids } }, _count: { _all: true } }),
    prisma.invoices.findMany({
      where: { customer_id: { in: ids }, invoice_status: { not: "CANCELLED" } },
      select: { customer_id: true, paid_amount: true, balance_amount: true },
    }),
  ]);

  const vehicles = new Map(vehicleGroups.filter((g) => g.customer_id !== null).map((g) => [g.customer_id!.toString(), Number(g._count._all ?? 0)]));
  const jobs = new Map(jobGroups.filter((g) => g.customer_id !== null).map((g) => [g.customer_id!.toString(), Number(g._count._all ?? 0)]));
  const totals = new Map<string, { spent: number; outstanding: number }>();
  for (const inv of invoiceRows) {
    if (!inv.customer_id) continue;
    const key = inv.customer_id.toString();
    const prev = totals.get(key) ?? { spent: 0, outstanding: 0 };
    prev.spent += money(inv.paid_amount);
    prev.outstanding += money(inv.balance_amount);
    totals.set(key, prev);
  }

  return rows.map((row) => {
    const key = row.id.toString();
    const t = totals.get(key);
    return mapCustomer(row, {
      vehicles: vehicles.get(key) ?? 0,
      jobs: jobs.get(key) ?? 0,
      spent: t?.spent ?? 0,
      outstanding: t?.outstanding ?? 0,
    });
  });
}

export async function getCustomer(id: bigint): Promise<CustomerView | null> {
  const row = await prisma.customers.findUnique({
    where: { id },
    include: {
      vehicles: { select: { id: true } },
      repair_jobs: { select: { id: true } },
      invoices: { select: { paid_amount: true, balance_amount: true, invoice_status: true } },
    },
  });
  return row ? mapCustomer(row) : null;
}

export async function getCustomerDetail(id: bigint) {
  const row = await prisma.customers.findUnique({
    where: { id },
    include: {
      vehicles: { include: { vehicle_types: true } },
      repair_jobs: {
        include: { vehicles: true },
        orderBy: { created_at: "desc" },
      },
      invoices: { orderBy: { invoice_date: "desc" } },
      payments: {
        include: { payment_allocations: { include: { invoices: true } } },
        orderBy: { payment_date: "desc" },
      },
    },
  });

  if (!row) return null;

  const base = mapCustomer(row);

  const vehicles = (row.vehicles ?? []).map((vehicle: any) => {
    const jobs = (row.repair_jobs ?? []).filter(
      (job: any) => job.vehicle_id?.toString() === vehicle.id.toString(),
    );
    const lastJob = jobs[0];
    return {
      id: vehicle.id.toString(),
      reg: vehicle.registration_number,
      vehicle: [vehicle.make, vehicle.model].filter(Boolean).join(" ") || "Vehicle",
      year: vehicle.year ? String(vehicle.year) : "",
      type: vehicle.vehicle_types?.type_name ?? "Vehicle",
      color: vehicle.colour ?? "",
      mileage: vehicle.mileage != null ? `${vehicle.mileage.toLocaleString()} km` : "",
      jobs: jobs.length,
      lastVisit: lastJob ? displayDate(lastJob.created_at) : "—",
    };
  });

  const repairHistory = (row.repair_jobs ?? []).map((job: any) => ({
    id: job.job_code,
    numericId: job.id.toString(),
    vehicle: job.vehicle_number,
    date: displayDate(job.created_at),
    service: job.description ?? job.complaint ?? "Repair job",
    status: titleStatus(job.job_status),
    cost: money(job.estimated_cost),
  }));

  const invoices = (row.invoices ?? []).map((invoice: any) => ({
    number: invoice.invoice_code,
    numericId: invoice.id.toString(),
    date: displayDate(invoice.invoice_date),
    total: money(invoice.total_amount),
    paid: money(invoice.paid_amount),
    balance: money(invoice.balance_amount),
    status: titleStatus(invoice.invoice_status),
  }));

  const payments = (row.payments ?? []).map((payment: any) => ({
    date: displayDate(payment.payment_date),
    invoice: payment.payment_allocations?.[0]?.invoices?.invoice_code ?? "—",
    amount: money(payment.amount),
    method: titleStatus(payment.payment_method),
    reference: payment.reference_number ?? payment.payment_code,
    status: titleStatus(payment.payment_status),
  }));

  return { ...base, vehiclesList: vehicles, repairHistory, invoices, payments };
}

function titleStatus(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export type CustomerInput = {
  name?: string;
  phone?: string;
  altPhone?: string;
  email?: string;
  address?: string;
  city?: string;
  type?: string;
  status?: string;
  notes?: string;
  createdAt?: string;
};

export async function createCustomer(input: CustomerInput): Promise<CustomerView> {
  const name = input.name?.trim();
  const phone = input.phone?.trim();
  if (!name) throw new Error("Customer name is required.");
  if (!phone) throw new Error("Customer phone number is required.");

  const created = await prisma.customers.create({
    data: {
      customer_code: await nextCode("customers", "customer_code", "CUS"),
      full_name: name,
      phone,
      alt_phone: input.altPhone?.trim() || null,
      email: input.email?.trim() || null,
      address: input.address?.trim() || null,
      city: input.city?.trim() || null,
      customer_type: input.type?.trim() || "Individual",
      is_active: input.status ? input.status !== "Inactive" : true,
      notes: input.notes?.trim() || null,
      ...(input.createdAt ? { created_at: new Date(input.createdAt) } : {}),
    },
    include: {
      vehicles: { select: { id: true } },
      repair_jobs: { select: { id: true } },
      invoices: { select: { paid_amount: true, balance_amount: true, invoice_status: true } },
    },
  });

  return mapCustomer(created);
}

export async function updateCustomer(id: bigint, input: CustomerInput): Promise<CustomerView> {
  const existing = await prisma.customers.findUnique({ where: { id } });
  if (!existing) throw new Error("Customer not found.");

  const data: any = { updated_at: new Date() };
  if (input.name !== undefined) {
    const name = input.name.trim();
    if (!name) throw new Error("Customer name is required.");
    data.full_name = name;
  }
  if (input.phone !== undefined) {
    const phone = input.phone.trim();
    if (!phone) throw new Error("Customer phone number is required.");
    data.phone = phone;
  }
  if (input.altPhone !== undefined) data.alt_phone = input.altPhone.trim() || null;
  if (input.email !== undefined) data.email = input.email.trim() || null;
  if (input.address !== undefined) data.address = input.address.trim() || null;
  if (input.city !== undefined) data.city = input.city.trim() || null;
  if (input.type !== undefined) data.customer_type = input.type.trim() || "Individual";
  if (input.status !== undefined) data.is_active = input.status !== "Inactive";
  if (input.notes !== undefined) data.notes = input.notes.trim() || null;

  const updated = await prisma.customers.update({
    where: { id },
    data,
    include: {
      vehicles: { select: { id: true } },
      repair_jobs: { select: { id: true } },
      invoices: { select: { paid_amount: true, balance_amount: true, invoice_status: true } },
    },
  });
  return mapCustomer(updated);
}

export async function deleteCustomer(id: bigint): Promise<"deleted" | "deactivated"> {
  const existing = await prisma.customers.findUnique({ where: { id } });
  if (!existing) throw new Error("Customer not found.");

  const [vehicles, jobs, invoices, payments, sales] = await Promise.all([
    prisma.vehicles.count({ where: { customer_id: id } }),
    prisma.repair_jobs.count({ where: { customer_id: id } }),
    prisma.invoices.count({ where: { customer_id: id } }),
    prisma.payments.count({ where: { customer_id: id } }),
    prisma.sales.count({ where: { customer_id: id } }),
  ]);

  if (vehicles || jobs || invoices || payments || sales) {
    // Preserve financial history: deactivate instead of deleting.
    await prisma.customers.update({
      where: { id },
      data: { is_active: false, updated_at: new Date() },
    });
    return "deactivated";
  }

  await prisma.customers.delete({ where: { id } });
  return "deleted";
}

export function customerVehicleView(vehicle: any) {
  return {
    id: vehicle.id.toString(),
    reg: vehicle.registration_number,
    model: vehicle.model ?? "",
    make: vehicle.make ?? "",
    type: vehicle.vehicle_types?.type_name ?? "Vehicle",
    year: vehicle.year ?? null,
    colour: vehicle.colour ?? "",
    fuel: vehicle.fuel_type ?? "",
    chassis: vehicle.chassis_number ?? "",
    engine: vehicle.engine_number ?? "",
    mileage: vehicle.mileage ?? null,
    dateInput: dateInput(vehicle.created_at),
    last: displayDate(vehicle.created_at),
    createdAt: isoString(vehicle.created_at),
    customerId: vehicle.customer_id.toString(),
    customerName: vehicle.customers?.full_name ?? "",
    phone: vehicle.customers?.phone ?? "",
    jobs: vehicle._count?.repair_jobs ?? 0,
  };
}
