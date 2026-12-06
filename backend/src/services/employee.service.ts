import { prisma } from "../config/prisma";

export type EmployeeRecord = {
  id: string;
  employeeCode: string;
  fullName: string;
  phone: string;
  email: string;
  designation: string;
  status: "Active" | "Inactive";
  userId: string | null;
  createdDate: string;
};

function mapEmployee(row: any): EmployeeRecord {
  return {
    id: row.id.toString(),
    employeeCode: row.employee_code,
    fullName: row.full_name,
    phone: row.phone ?? "",
    email: row.email ?? "",
    designation: row.position ?? row.department ?? "Other",
    status: row.is_active ? "Active" : "Inactive",
    userId: row.user_id ? row.user_id.toString() : null,
    createdDate: new Date(row.created_at).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
  };
}

export async function listEmployees(): Promise<EmployeeRecord[]> {
  const rows = await prisma.employees.findMany({
    orderBy: { full_name: "asc" },
  });

  return rows.map(mapEmployee);
}
