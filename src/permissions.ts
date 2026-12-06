/**
 * Shared permission mapping used by the frontend navigation, the User
 * Management permission editor and the RBAC integration tests.
 *
 * Permission keys must match `backend/src/config/permissions.ts`.
 */
export const MODULE_PERMISSIONS: Record<string, string> = {
  Dashboard: "dashboard.view",
  Customers: "customers.view",
  Vehicles: "vehicles.view",
  Repairs: "repairs.view",
  Inventory: "inventory.view",
  Suppliers: "suppliers.view",
  Purchases: "purchases.view",
  Sales: "sales.view",
  Payments: "payments.view",
  Expenses: "expenses.view",
  Reports: "reports.view",
  Users: "users.view",
  Employees: "employees.view",
  Attendance: "attendance.view",
  Settings: "settings.view",
};

/** Sidebar label -> permission key. */
export const NAV_PERMISSIONS: Record<string, string> = {
  Dashboard: "dashboard.view",
  Customers: "customers.view",
  Vehicles: "vehicles.view",
  "Repair Jobs": "repairs.view",
  Inventory: "inventory.view",
  Suppliers: "suppliers.view",
  Purchases: "purchases.view",
  "Sales & Invoices": "sales.view",
  Payments: "payments.view",
  Expenses: "expenses.view",
  Reports: "reports.view",
  Users: "users.view",
  "Employee Management": "employees.view",
  "Employee Attendance": "attendance.view",
  "Monthly Attendance Report": "employees.view",
  Settings: "settings.view",
};

export function hasPermission(
  permissions: string[] | undefined,
  permissionKey: string,
  roles: string[] = [],
): boolean {
  if (roles.includes("Administrator")) {
    return true;
  }

  return Array.isArray(permissions) && permissions.includes(permissionKey);
}
