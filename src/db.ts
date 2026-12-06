import { getStockBalance, setStockBalance } from "./stockStore";
const PREFIX = "autocare_db";
function key(entity: string) {
  return `${PREFIX}_${entity}`;
}
function counterKey(entity: string) {
  return `${PREFIX}_counter_${entity}`;
}
function readJson<T>(k: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(k);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
function writeJson<T>(k: string, value: T) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(k, JSON.stringify(value));
}
function parseIdNumber(id: string | undefined): number {
  if (!id) return 0;
  const match = String(id).match(/(\d+)$/);
  return match ? parseInt(match[1], 10) : 0;
}
export function nextId(entity: string, prefix: string): string {
  const ck = counterKey(entity);
  const existing = readJson<any[]>(key(entity), []);
  let counter = readJson<number>(ck, 0);
  if (counter === 0 && existing.length > 0) {
    const max = Math.max(0, ...existing.map((r) => parseIdNumber(r.id)));
    counter = max;
    writeJson(ck, counter);
  }
  const next = counter + 1;
  writeJson(ck, next);
  return `${prefix}-${String(next).padStart(4, "0")}`;
}
function loadEntity<T>(entity: string, seed: T[]): T[] {
  const stored = readJson<T[] | null>(key(entity), null);
  if (stored === null || stored.length === 0) {
    writeJson(key(entity), seed);
    return seed;
  }
  return stored;
}
function saveEntity<T>(entity: string, items: T[]) {
  writeJson(key(entity), items);
}
function nowDisplay() {
  const d = new Date();
  return d.toLocaleString("en-LK", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
export type InventoryPart = {
  code: string;
  name: string;
  category: string;
  brand: string;
  vehicle: string;
  model: string;
  newQty: number;
  reconQty: number;
  purchase: number;
  selling: number;
  minimum: number;
  supplier: string;
  supplierPhone: string;
  description: string;
  active: boolean;
  color: string;
  rackNo: string;
  rankNo?: string;
};
export type Supplier = {
  id: string;
  company: string;
  contact: string;
  phone: string;
  email: string;
  address: string;
  reg: string;
  categories: string[];
  purchases: number;
  purchaseValue: number;
  outstanding: number;
  terms: string;
  status: "Active" | "Inactive";
  notes: string;
};
export type Purchase = {
  id: string;
  supplierId: string;
  supplier: string;
  phone: string;
  reference: string;
  date: string;
  due: string;
  items: number;
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  status: "Paid" | "Partially Paid" | "Unpaid" | "Draft" | "Received";
};
export type Payment = {
  id: string;
  date: string;
  customerId: string;
  customer: string;
  phone: string;
  invoiceId: string;
  invoice: string;
  method: "Cash" | "Card" | "Bank Transfer" | "Other";
  amount: number;
  reference: string;
  status: "Completed" | "Pending" | "Reversed";
};
export type Expense = {
  id: string;
  date: string;
  description: string;
  category: string;
  amount: number;
  method: "Cash" | "Card" | "Bank Transfer" | "Other";
  paidTo: string;
  reference: string;
  status: "Paid" | "Pending";
  receipt: string;
  notes: string;
};
export type AppUser = {
  id: string;
  name: string;
  initials: string;
  email: string;
  phone: string;
  username: string;
  role: "Administrator" | "Manager" | "Cashier" | "Mechanic" | "Storekeeper";
  status: "Active" | "Inactive";
  lastLogin: string;
  joined: string;
  color: string;
};
export type EmployeeDesignation =
  | "Administrator"
  | "Manager"
  | "Cashier"
  | "Mechanic"
  | "Storekeeper"
  | "Other";
export type EmployeeStatus = "Active" | "Inactive";
export type Employee = {
  id: string;
  fullName: string;
  phone: string;
  designation: EmployeeDesignation;
  status: EmployeeStatus;
  /** Optional link to a system user account. Employees do not require one. */
  userId: string | null;
  createdDate: string;
};
export const appUsers: AppUser[] = [
  {
    id: "USR-001",
    name: "Dinuka Wijeratne",
    initials: "DW",
    email: "dinuka@autocare.lk",
    phone: "077 700 4501",
    username: "dinuka.admin",
    role: "Administrator",
    status: "Active",
    lastLogin: "Today, 8:12 AM",
    joined: "10 Jan 2020",
    color: "#2563eb",
  },
  {
    id: "USR-002",
    name: "Shalini Perera",
    initials: "SP",
    email: "shalini@autocare.lk",
    phone: "071 882 1094",
    username: "shalini.manager",
    role: "Manager",
    status: "Active",
    lastLogin: "Today, 7:55 AM",
    joined: "18 Mar 2020",
    color: "#7c3aed",
  },
  {
    id: "USR-003",
    name: "Amaya Fernando",
    initials: "AF",
    email: "cashier@autocare.lk",
    phone: "076 440 2388",
    username: "amaya.cashier",
    role: "Cashier",
    status: "Active",
    lastLogin: "Today, 9:03 AM",
    joined: "02 Jun 2022",
    color: "#db2777",
  },
  {
    id: "USR-004",
    name: "Kasun Silva",
    initials: "KS",
    email: "kasun@autocare.lk",
    phone: "077 553 8810",
    username: "kasun.mechanic",
    role: "Mechanic",
    status: "Active",
    lastLogin: "Yesterday, 5:42 PM",
    joined: "14 Aug 2020",
    color: "#059669",
  },
  {
    id: "USR-005",
    name: "Ruwan Jayasuriya",
    initials: "RJ",
    email: "ruwan@autocare.lk",
    phone: "071 330 9284",
    username: "ruwan.mechanic",
    role: "Mechanic",
    status: "Active",
    lastLogin: "24 May, 4:18 PM",
    joined: "21 Feb 2021",
    color: "#0891b2",
  },
  {
    id: "USR-006",
    name: "Sahan Gunawardena",
    initials: "SG",
    email: "stores@autocare.lk",
    phone: "075 228 1190",
    username: "sahan.store",
    role: "Storekeeper",
    status: "Active",
    lastLogin: "Today, 8:30 AM",
    joined: "11 Nov 2021",
    color: "#ea580c",
  },
  {
    id: "USR-007",
    name: "Ajith Fernando",
    initials: "AJ",
    email: "ajith@autocare.lk",
    phone: "072 889 4102",
    username: "ajith.mechanic",
    role: "Mechanic",
    status: "Inactive",
    lastLogin: "12 Apr 2026",
    joined: "06 May 2020",
    color: "#64748b",
  },
];
export const employees: Employee[] = [
  {
    id: "EMP-0001",
    fullName: "Dinuka Wijeratne",
    phone: "077 700 4501",
    designation: "Administrator",
    status: "Active",
    userId: "USR-001",
    createdDate: "10 Jan 2020",
  },
  {
    id: "EMP-0002",
    fullName: "Shalini Perera",
    phone: "071 882 1094",
    designation: "Manager",
    status: "Active",
    userId: "USR-002",
    createdDate: "18 Mar 2020",
  },
  {
    id: "EMP-0003",
    fullName: "Amaya Fernando",
    phone: "076 440 2388",
    designation: "Cashier",
    status: "Active",
    userId: "USR-003",
    createdDate: "02 Jun 2022",
  },
  {
    id: "EMP-0004",
    fullName: "Kasun Silva",
    phone: "077 553 8810",
    designation: "Mechanic",
    status: "Active",
    userId: "USR-004",
    createdDate: "14 Aug 2020",
  },
  {
    id: "EMP-0005",
    fullName: "Nimal Bandara",
    phone: "077 112 2233",
    designation: "Mechanic",
    status: "Active",
    userId: null,
    createdDate: "05 Mar 2023",
  },
  {
    id: "EMP-0006",
    fullName: "Sahan Gunawardena",
    phone: "075 228 1190",
    designation: "Storekeeper",
    status: "Active",
    userId: "USR-006",
    createdDate: "11 Nov 2021",
  },
  {
    id: "EMP-0007",
    fullName: "Ajith Fernando",
    phone: "072 889 4102",
    designation: "Mechanic",
    status: "Inactive",
    userId: "USR-007",
    createdDate: "06 May 2020",
  },
  {
    id: "EMP-0008",
    fullName: "Priya Perera",
    phone: "071 334 4455",
    designation: "Other",
    status: "Active",
    userId: null,
    createdDate: "20 Jan 2024",
  },
];
export function nextEmployeeId(): string {
  return nextId("employees", "EMP");
}
export type StockMovement = {
  id: string;
  partCode: string;
  partName: string;
  condition: StockCondition;
  previousQty: number;
  adjustedQty: number;
  newQty: number;
  type: "Stock Increase" | "Stock Decrease";
  reason: string;
  notes: string;
  employee: string;
  employeeId: string;
  dateTime: string;
};
export type StockAdjustmentInput = {
  partCode: string;
  condition: StockCondition;
  adjustmentType: "Stock Increase" | "Stock Decrease";
  adjustmentQuantity: number;
  reason: string;
  notes: string;
  employee: string;
  employeeId: string;
};
const phonePattern = /^(?:0|\+94)\d{9}$/;
function compactPhone(value: string) {
  return value.replace(/\s/g, "");
}
export function validateCustomer(data: Partial<Customer>): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!data.name?.trim()) errors.name = "Full name is required";
  if (!phonePattern.test(compactPhone(data.phone ?? "")))
    errors.phone = "Enter a valid Sri Lankan phone number";
  if (data.altPhone && !phonePattern.test(compactPhone(data.altPhone)))
    errors.altPhone = "Enter a valid alternative phone number";
  if (!data.email?.includes("@")) errors.email = "Enter a valid email address";
  if (!data.address?.trim()) errors.address = "Address is required";
  if (!data.city?.trim()) errors.city = "City is required";
  return errors;
}
export function validatePart(data: Partial<InventoryPart>): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!data.name?.trim()) errors.name = "Part name is required";
  if (!data.category?.trim()) errors.category = "Category is required";
  if (!data.brand?.trim()) errors.brand = "Brand is required";
  if (data.selling == null || data.selling <= 0) errors.selling = "Selling price is required";
  if (data.purchase == null || data.purchase < 0) errors.purchase = "Purchase price is required";
  if (!data.supplier?.trim()) errors.supplier = "Supplier is required";
  if (!data.rackNo?.trim()) errors.rackNo = "Rack number is required";
  return errors;
}
export function validateStockAdjustment(input: StockAdjustmentInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.partCode?.trim()) errors.partCode = "Part is required";
  if (!input.adjustmentQuantity || input.adjustmentQuantity <= 0)
    errors.adjustmentQuantity = "Adjustment quantity must be greater than zero";
  if (!input.reason?.trim()) errors.reason = "Reason is required";
  if (!input.employee?.trim()) errors.employee = "Employee is required";
  return errors;
}
export function transaction<T>(fn: () => T): T {
  return fn();
}

export type StockCondition = "New" | "Reconditioned";
export type Customer = {
  id: string;
  name: string;
  initials: string;
  phone: string;
  altPhone: string;
  email: string;
  address: string;
  city: string;
  registered: string;
  type: "Individual" | "Business";
  status: "Active" | "Inactive";
  vehicles: number;
  jobs: number;
  spent: number;
  outstanding: number;
  notes: string;
  color: string;
};
export type Vehicle = {
  id: string;
  reg: string;
  customerId: string;
  customer: string;
  phone: string;
  type: string;
  brand: string;
  model: string;
  year: number;
  colour: string;
  fuel: string;
  chassis: string;
  engine: string;
  last: string;
  jobs: number;
};
export type RepairJob = {
  id: string;
  date: string;
  customerId: string;
  customer: string;
  phone: string;
  vehicleId: string;
  reg: string;
  type: string;
  model: string;
  mechanic: string;
  initials: string;
  priority: "Low" | "Medium" | "High" | "Urgent";
  status: string;
  cost: number;
};
