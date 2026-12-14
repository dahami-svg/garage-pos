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
  purchaseType?: "SUPPLIER" | "DIRECT_BUY";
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

export type PaymentMethodCode = "CASH" | "CARD" | "BANK_TRANSFER" | "CHEQUE" | "OTHER";

/** Invoice summary attached to a payment, or offered in the payment form. */
export type OutstandingInvoiceApi = {
  numericId: string;
  id: string;
  code: string;
  customerId: string;
  customer: string;
  phone: string;
  vehicle: string;
  date: string;
  dateInput: string;
  dueDate: string;
  total: number;
  paid: number;
  balance: number;
  status: string;
  statusLabel: string;
  type: string;
  typeLabel: string;
};

export type PaymentInvoiceApi = OutstandingInvoiceApi & {
  allocatedAmount: number;
};

export type PaymentApi = {
  numericId: string;
  id: string;
  date: string;
  dateInput: string;
  dateTime: string;
  createdAt: string;
  customerId: string;
  customer: string;
  phone: string;
  method: PaymentMethodCode;
  methodLabel: string;
  amount: number;
  reference: string;
  status: string;
  statusLabel: string;
  notes: string;
  receivedBy: string;
  paymentType: "FULL" | "PARTIAL";
  paymentTypeLabel: string;
  invoiceId: string;
  invoice: string;
  invoiceType: string;
  invoiceTotal: number;
  invoicePaid: number;
  invoiceBalance: number;
  invoiceStatus: string;
  invoiceStatusLabel: string;
  invoices: PaymentInvoiceApi[];
  /** True when the row is derived from a paid invoice/sale without a payment row. */
  isSynthetic?: boolean;
  source?: "INVOICE" | "SALE";
};

export type PaymentMethodSummaryApi = {
  method: PaymentMethodCode;
  label: string;
  amount: number;
  count: number;
};

export type PaymentsSummaryApi = {
  totalReceived: number;
  allTimeReceived: number;
  monthPaymentCount: number;
  outstandingAmount: number;
  outstandingInvoiceCount: number;
  partialInvoiceCount: number;
  unpaidInvoiceCount: number;
  todayCollections: number;
  todayCount: number;
  totalPayments: number;
  directSaleAmount: number;
  directSaleCount: number;
  partialPaymentCount: number;
  methods: PaymentMethodSummaryApi[];
};
