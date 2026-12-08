/**
 * Shared browser client for the Garage POS backend.
 *
 * All requests are sent with credentials so the existing httpOnly session
 * cookie is used. Responses follow the backend envelope
 * `{ success, message?, data, count? }`; `apiRequest` unwraps nothing and
 * throws a readable Error whenever the request fails.
 */

export const API_URL = "http://localhost:5000/api";

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
};

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: options.method ?? "GET",
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(options.body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  let payload: any = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || (payload && payload.success === false)) {
    const message =
      payload?.message ||
      (response.status === 401
        ? "Please sign in to continue."
        : `Request failed with status ${response.status}.`);
    throw new Error(message);
  }

  return payload as T;
}

export type ConditionCode = "BRAND_NEW" | "RECONDITIONED";

export function toConditionCode(condition: string | undefined | null): ConditionCode {
  return String(condition ?? "").toLowerCase().startsWith("recon") ? "RECONDITIONED" : "BRAND_NEW";
}

export function conditionLabel(code: string | undefined | null): "New" | "Reconditioned" {
  return code === "RECONDITIONED" ? "Reconditioned" : "New";
}

export type PartApi = {
  numericId: string;
  id: string;
  code: string;
  name: string;
  category: string;
  brand: string;
  description: string;
  sellingPrice: number;
  purchasePrice: number;
  minimumStock: number;
  active: boolean;
  supplierId: string | null;
  supplierName: string;
  newQty: number;
  reconQty: number;
  newRack: string;
  reconRack: string;
  totalQty: number;
  availableQty: number;
  stockStatus: string;
};

export type SupplierApi = {
  id: string;
  code: string;
  name: string;
  phone: string;
};

/** Full supplier record used by the Supplier Management page. */
export type SupplierRecordApi = {
  id: string;
  numericId: string;
  code: string;
  company: string;
  name: string;
  contact: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  reg: string;
  registrationNumber: string;
  categories: string[];
  categoriesText: string;
  purchases: number;
  purchaseCount: number;
  purchaseValue: number;
  outstanding: number;
  lastPurchase: string;
  terms: string;
  paymentTerms: string;
  taxNumber: string;
  openingBalance: number;
  status: "Active" | "Inactive";
  active: boolean;
  notes: string;
  createdAt: string;
};

export type SupplierPurchaseRowApi = {
  id: string;
  code: string;
  date: string;
  items: number;
  total: number;
  paid: number;
  balance: number;
  status: string;
};

export type SupplierPartRowApi = {
  code: string;
  name: string;
  category: string;
  condition: string;
  purchasePrice: number;
  lastPurchased: string;
};

export type SupplierPaymentRowApi = {
  id: string;
  date: string;
  reference: string;
  purchase: string;
  method: string;
  amount: number;
};

export type SupplierDetailApi = {
  supplier: SupplierRecordApi;
  purchases: SupplierPurchaseRowApi[];
  parts: SupplierPartRowApi[];
  payments: SupplierPaymentRowApi[];
};

export type MovementApi = {
  id: string;
  code: string;
  partId: string;
  partCode: string;
  partName: string;
  condition: string;
  conditionLabel: string;
  movementType: string;
  quantityChange: number;
  previousQuantity: number;
  newQuantity: number;
  referenceType: string;
  referenceId: string;
  reason: string;
  createdBy: string;
  createdAt: string;
};

export type PurchaseItemApi = {
  id: string;
  partId: string;
  code: string;
  name: string;
  category: string;
  brand: string;
  condition: string;
  quantity: number;
  unitCost: number;
  sellingPrice: number;
  subtotal: number;
  rackNumber: string;
};

export type PurchasePartApi = {
  id: string;
  numericId: string;
  code: string;
  name: string;
  category: string;
  brand: string;
  condition: string;
  purchasePrice: number;
  sellingPrice: number;
  newQty: number;
  reconQty: number;
  newRack: string;
  reconRack: string;
};

export type PurchaseNextCodeApi = {
  purchaseCode: string;
  invoiceNumber: string;
};

export type PurchaseApi = {
  numericId: string;
  id: string;
  code: string;
  supplierId: string;
  supplier: string;
  supplierPhone: string;
  reference: string;
  invoiceNumber: string;
  date: string;
  dueDate: string;
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  balance: number;
  status: string;
  purchaseStatus: string;
  received: boolean;
  paymentStatus: string;
  notes: string;
  items: PurchaseItemApi[];
};

export type SaleItemApi = {
  id: string;
  partId: string;
  code: string;
  name: string;
  condition: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  available: number;
};

export type SaleApi = {
  numericId: string;
  id: string;
  code: string;
  customerId: string | null;
  customer: string;
  phone: string;
  date: string;
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  balance: number;
  status: string;
  notes: string;
  items: SaleItemApi[];
};
