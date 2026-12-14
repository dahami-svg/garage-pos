import { prisma } from "../config/prisma";
import { nextCode, parseId } from "../utils/http";

export type EmployeeDesignation =
  | "Administrator"
  | "Manager"
  | "Cashier"
  | "Mechanic"
  | "Storekeeper"
  | "Other";

export type EmployeeRecord = {
  numericId: string;
  id: string; // code
  fullName: string;
  phone: string;
  designation: EmployeeDesignation;
  status: "Active" | "Inactive";
  userId: string | null;
  userName: string;
  userUsername: string;
  createdDate: string;
  createdAt: string;
};

const DESIGNATIONS: EmployeeDesignation[] = [
  "Administrator",
  "Manager",
  "Cashier",
  "Mechanic",
  "Storekeeper",
  "Other",
];

function mapDesignation(value: string | null | undefined): EmployeeDesignation {
  if (!value) return "Other";
  const match = DESIGNATIONS.find((d) => d.toLowerCase() === value.trim().toLowerCase());
  return match ?? "Other";
}

function displayDate(value: Date | string | null | undefined): string {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Colombo",
  });
}

function mapEmployee(row: any): EmployeeRecord {
  return {
    numericId: row.id.toString(),
    id: row.employee_code,
    fullName: row.full_name ?? "",
    phone: row.phone ?? "",
    designation: mapDesignation(row.position),
    status: row.is_active ? "Active" : "Inactive",
    userId: row.user_id ? row.user_id.toString() : null,
    userName: row.users?.full_name ?? "",
    userUsername: row.users?.username ?? "",
    createdDate: displayDate(row.created_at),
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : "",
  };
}

const include = { users: { select: { id: true, full_name: true, username: true, user_roles: { include: { roles: true } } } } } as const;

function normalizeName(value: unknown) {
  const name = String(value ?? "").trim();
  if (!name) throw new Error("Full name is required.");
  return name;
}
function normalizePhone(value: unknown) {
  const phone = String(value ?? "").trim();
  if (!phone) throw new Error("Phone number is required.");
  return phone;
}
function normalizeDesignation(value: unknown): EmployeeDesignation {
  return mapDesignation(String(value ?? ""));
}
function normalizeStatus(value: unknown): boolean {
  return String(value ?? "Active").trim().toLowerCase() !== "inactive";
}

async function resolveUserId(value: unknown): Promise<bigint | null> {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const id = parseId(raw);
  if (!id) throw new Error("Invalid linked user account.");
  const user = await prisma.users.findUnique({ where: { id }, select: { id: true } });
  if (!user) throw new Error("Linked user account not found.");
  return id;
}

async function ensureEmployeesForUsers() {
  const users = await prisma.users.findMany({
    select: {
      id: true,
      full_name: true,
      phone: true,
      is_active: true,
      user_roles: { include: { roles: { select: { role_name: true } } }, take: 1 },
      employees: { select: { id: true }, take: 1 },
    },
  });

  for (const user of users) {
    if (user.employees.length > 0) continue;
    const roleName = user.user_roles[0]?.roles?.role_name ?? "Other";
    const code = await nextCode("employees", "employee_code", "EMP");
    await prisma.employees.create({
      data: {
        employee_code: code,
        full_name: user.full_name || user.id.toString(),
        phone: user.phone ?? null,
        position: mapDesignation(roleName),
        is_active: Boolean(user.is_active),
        user_id: user.id,
      },
    });
  }
}

export async function listEmployees(): Promise<EmployeeRecord[]> {
  await ensureEmployeesForUsers();
  const rows = await prisma.employees.findMany({ include, orderBy: [{ is_active: "desc" }, { full_name: "asc" }] });
  return rows.map(mapEmployee);
}

export async function getEmployeeById(value: unknown): Promise<EmployeeRecord | null> {
  const id = parseId(value);
  if (!id) return null;
  const row = await prisma.employees.findUnique({ where: { id }, include });
  return row ? mapEmployee(row) : null;
}

export async function createEmployee(input: any): Promise<EmployeeRecord> {
  const fullName = normalizeName(input.fullName ?? input.name);
  const phone = normalizePhone(input.phone);
  const designation = normalizeDesignation(input.designation ?? input.position);
  const isActive = normalizeStatus(input.status);
  const userId = await resolveUserId(input.userId);

  if (userId) {
    const linked = await prisma.employees.findFirst({ where: { user_id: userId }, select: { id: true, employee_code: true } });
    if (linked) throw new Error(`Selected user account is already linked to employee ${linked.employee_code}.`);
  }

  const code = await nextCode("employees", "employee_code", "EMP");
  const row = await prisma.employees.create({
    data: {
      employee_code: code,
      full_name: fullName,
      phone,
      position: designation,
      is_active: isActive,
      user_id: userId,
      email: String(input.email ?? "").trim() || null,
      address: String(input.address ?? "").trim() || null,
      department: String(input.department ?? "").trim() || null,
    },
    include,
  });
  return mapEmployee(row);
}

export async function updateEmployee(value: unknown, input: any): Promise<EmployeeRecord> {
  const id = parseId(value);
  if (!id) throw new Error("Invalid employee id.");
  const existing = await prisma.employees.findUnique({ where: { id } });
  if (!existing) throw new Error("Employee not found.");

  const fullName = normalizeName(input.fullName ?? input.name ?? existing.full_name);
  const phone = normalizePhone(input.phone ?? existing.phone);
  const designation = normalizeDesignation(input.designation ?? input.position ?? existing.position);
  const isActive = input.status !== undefined ? normalizeStatus(input.status) : Boolean(existing.is_active);
  const userId = input.userId !== undefined ? await resolveUserId(input.userId) : existing.user_id;

  if (userId) {
    const linked = await prisma.employees.findFirst({ where: { user_id: userId, NOT: { id } }, select: { id: true, employee_code: true } });
    if (linked) throw new Error(`Selected user account is already linked to employee ${linked.employee_code}.`);
  }

  const row = await prisma.employees.update({
    where: { id },
    data: {
      full_name: fullName,
      phone,
      position: designation,
      is_active: isActive,
      user_id: userId,
      updated_at: new Date(),
    },
    include,
  });
  return mapEmployee(row);
}

export async function setEmployeeStatus(value: unknown, active: boolean): Promise<EmployeeRecord> {
  const id = parseId(value);
  if (!id) throw new Error("Invalid employee id.");
  const existing = await prisma.employees.findUnique({ where: { id } });
  if (!existing) throw new Error("Employee not found.");
  const row = await prisma.employees.update({ where: { id }, data: { is_active: active, updated_at: new Date() }, include });
  return mapEmployee(row);
}

export async function listLinkableUsers() {
  const rows = await prisma.users.findMany({
    where: { is_active: true },
    select: { id: true, full_name: true, username: true, user_roles: { include: { roles: { select: { role_name: true } } } } },
    orderBy: { full_name: "asc" },
  });
  return rows.map((u) => ({
    id: u.id.toString(),
    name: u.full_name,
    username: u.username,
    role: u.user_roles[0]?.roles?.role_name ?? "User",
  }));
}
