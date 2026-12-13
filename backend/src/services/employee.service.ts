import { prisma } from "../config/prisma";

export type EmployeeDesignation =
  | "Administrator"
  | "Manager"
  | "Cashier"
  | "Mechanic"
  | "Storekeeper"
  | "Other";

export type EmployeeRecord = {
  id: string;
  fullName: string;
  phone: string;
  designation: EmployeeDesignation;
  status: "Active" | "Inactive";
  userId: string | null;
  createdDate: string;
};

const DESIGNATIONS: EmployeeDesignation[] = [
  "Administrator",
  "Manager",
  "Cashier",
  "Mechanic",
  "Storekeeper",
  "Other",
];

function mapDesignation(value: string | null): EmployeeDesignation {
  if (!value) return "Other";

  const match = DESIGNATIONS.find(
    (designation) => designation.toLowerCase() === value.trim().toLowerCase(),
  );

  return match ?? "Other";
}

function mapEmployee(row: any): EmployeeRecord {
  return {
    id: row.id.toString(),
    fullName: row.full_name,
    phone: row.phone ?? "",
    designation: mapDesignation(row.position),
    status: row.is_active ? "Active" : "Inactive",
    userId: row.user_id ? row.user_id.toString() : null,
    createdDate: new Date(row.created_at).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: "Asia/Colombo",
    }),
  };
}

export async function listEmployees(): Promise<EmployeeRecord[]> {
  const rows = await prisma.employees.findMany({
    orderBy: { full_name: "asc" },
  });

  return rows.map(mapEmployee);
}
