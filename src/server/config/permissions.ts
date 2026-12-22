export type PermissionDefinition = {
  key: string;
  name: string;
  module: string;
  description: string;
};

/**
 * The 15 application modules tracked by the permission system.
 * Keys are stable identifiers stored in `permissions.permission_key`.
 */
export const PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  {
    key: "dashboard.view",
    name: "Dashboard",
    module: "Dashboard",
    description: "View the dashboard and summary widgets.",
  },
  {
    key: "customers.view",
    name: "Customers",
    module: "Customers",
    description: "View and manage customer records.",
  },
  {
    key: "vehicles.view",
    name: "Vehicles",
    module: "Vehicles",
    description: "View and manage vehicle records.",
  },
  {
    key: "repairs.view",
    name: "Repairs",
    module: "Repairs",
    description: "View and manage repair jobs.",
  },
  {
    key: "inventory.view",
    name: "Inventory",
    module: "Inventory",
    description: "View and manage parts inventory and stock.",
  },
  {
    key: "suppliers.view",
    name: "Suppliers",
    module: "Suppliers",
    description: "View and manage supplier records.",
  },
  {
    key: "purchases.view",
    name: "Purchases",
    module: "Purchases",
    description: "View and manage purchase orders.",
  },
  {
    key: "sales.view",
    name: "Sales",
    module: "Sales",
    description: "View and manage sales and invoices.",
  },
  {
    key: "payments.view",
    name: "Payments",
    module: "Payments",
    description: "View and manage payments.",
  },
  {
    key: "expenses.view",
    name: "Expenses",
    module: "Expenses",
    description: "View and manage expenses.",
  },
  {
    key: "reports.view",
    name: "Reports",
    module: "Reports",
    description: "View business and attendance reports.",
  },
  {
    key: "users.view",
    name: "Users",
    module: "Users",
    description: "View and manage system user accounts and permissions.",
  },
  {
    key: "employees.view",
    name: "Employees",
    module: "Employees",
    description: "View and manage employee records.",
  },
  {
    key: "attendance.view",
    name: "Attendance",
    module: "Attendance",
    description: "View and record employee attendance.",
  },
  {
    key: "settings.view",
    name: "Settings",
    module: "Settings",
    description: "View and change application settings.",
  },
];

/**
 * Default module permissions for each built-in role.
 * Mirrors the role defaults used by the User Management screen.
 *
 * Access control (Users) is intentionally Administrator-only. Managers can
 * run day-to-day operations (employees, attendance, reports, etc.) but cannot
 * create users, assign roles or change permissions.
 */
export const ROLE_DEFAULT_PERMISSIONS: Record<string, string[]> = {
  Administrator: PERMISSION_DEFINITIONS.map((permission) => permission.key),
  Manager: PERMISSION_DEFINITIONS.filter(
    (permission) =>
      permission.key !== "settings.view" && permission.key !== "users.view",
  ).map((permission) => permission.key),
  Cashier: [
    "dashboard.view",
    "customers.view",
    "vehicles.view",
    "sales.view",
    "payments.view",
    "attendance.view",
  ],
  Mechanic: [
    "dashboard.view",
    "customers.view",
    "vehicles.view",
    "repairs.view",
  ],
  Storekeeper: [
    "dashboard.view",
    "inventory.view",
    "purchases.view",
    "reports.view",
  ],
};

export const EMPLOYEE_LIST_PERMISSION = "employees.view";
export const ATTENDANCE_PERMISSION = "attendance.view";
export const SETTINGS_PERMISSION = "settings.view";
export const USER_MANAGEMENT_PERMISSION = "users.view";
export const CUSTOMERS_PERMISSION = "customers.view";
export const VEHICLES_PERMISSION = "vehicles.view";
export const REPAIRS_PERMISSION = "repairs.view";

export const INVENTORY_PERMISSION = "inventory.view";
export const PAYMENTS_PERMISSION = "payments.view";
export const PURCHASES_PERMISSION = "purchases.view";
export const SUPPLIERS_PERMISSION = "suppliers.view";
export const SALES_PERMISSION = "sales.view";
export const EXPENSES_PERMISSION = "expenses.view";
