/**
 * Shared browser client for the Garage POS backend.
 *
 * All requests are sent with credentials so the existing httpOnly session
 * cookie is used. Responses follow the backend envelope
 * `{ success, message?, data, count? }`; `apiRequest` unwraps nothing and
 * throws a readable Error whenever the request fails.
 */

// Same-origin by default: Next serves the frontend and /api from one app.
// During development Next rewrites/proxies can be used if needed.
const envApiUrl =
  (typeof process !== "undefined" && process.env?.NEXT_PUBLIC_API_URL) ||
  (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_API_URL) ||
  "/api";

export const API_URL = String(envApiUrl).replace(/\/$/, "");

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
};

const inflightGet = new Map<string, Promise<any>>();
const getCache = new Map<string, { at: number; value: any }>();
const GET_CACHE_TTL_MS = 20_000;

function getCacheKey(path: string) {
  return `GET ${API_URL}${path}`;
}

function clearApiCache() {
  getCache.clear();
}

async function doApiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: options.method ?? "GET",
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(options.body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  const contentType = response.headers.get("content-type") || "";
  let payload: any = null;
  if (contentType.includes("application/json")) {
    payload = await response.json().catch(() => null);
  } else {
    const text = await response.text().catch(() => "");
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      // Non-JSON response (e.g. Next/Proxy HTML error page when backend is down)
      payload = null;
    }
  }

  if (!response.ok || (payload && payload.success === false)) {
    const message =
      payload?.message ||
      (response.status === 401
        ? "Please sign in to continue."
        : response.status >= 500
          ? "Server error. Please make sure the backend API is running."
          : `Request failed with status ${response.status}.`);
    throw new Error(message);
  }

  if (payload == null) {
    throw new Error("Unexpected server response. Please make sure the backend API is running.");
  }

  return payload as T;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  const key = getCacheKey(path);

  if (method === "GET" && options.body === undefined) {
    const cached = getCache.get(key);
    if (cached && Date.now() - cached.at < GET_CACHE_TTL_MS) {
      return cached.value as T;
    }
    const existing = inflightGet.get(key);
    if (existing) return existing as Promise<T>;

    const promise = doApiRequest<T>(path, { ...options, method: "GET" })
      .then((value) => {
        getCache.set(key, { at: Date.now(), value });
        return value;
      })
      .finally(() => {
        if (inflightGet.get(key) === promise) inflightGet.delete(key);
      });

    inflightGet.set(key, promise);
    return promise;
  }

  const result = await doApiRequest<T>(path, { ...options, method: method as RequestOptions["method"] });
  clearApiCache();
  return result;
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

/* --------------------------------- reports -------------------------------- */

export type ReportRangeKey = "Today" | "This Week" | "This Month" | "This Year" | "Custom";

export type ReportRangeApi = {
  key: ReportRangeKey;
  label: string;
  from: string;
  to: string;
  fromInput: string;
  toInput: string;
  bucket: string;
};

export type ReportSummaryApi = {
  revenue: number;
  expenses: number;
  netProfit: number;
  marginPct: number;
  repairs: number;
  partsSold: number;
  outstanding: number;
  paymentsReceived: number;
  purchasesValue: number;
  invoiceCount: number;
  revenueChangePct: number | null;
  expensesChangePct: number | null;
};

export type ReportTrendApi = {
  labels: string[];
  revenue: number[];
  expenses: number[];
};

export type ReportStatusItemApi = { label: string; count: number; color: string };

export type ReportTopPartApi = { name: string; code: string; quantity: number; percent: number };

export type ReportRevenueSliceApi = {
  name: string;
  amount: number;
  percent: number;
  color: string;
};

export type ReportTableApi = { headers: string[]; rows: (string | number)[][] };

export type ReportTableKey =
  | "sales"
  | "repairs"
  | "inventory"
  | "purchases"
  | "payments"
  | "expenses";

export type ReportVisibilityApi = {
  revenue: boolean;
  sales: boolean;
  repairs: boolean;
  inventory: boolean;
  purchases: boolean;
  payments: boolean;
  expenses: boolean;
};

/** Full payload of `GET /reports` for one reporting period. */
export type ReportPayloadApi = {
  generatedAt: string;
  range: ReportRangeApi;
  summary: ReportSummaryApi;
  trend: ReportTrendApi;
  jobStatus: { total: number; items: ReportStatusItemApi[] };
  topParts: ReportTopPartApi[];
  serviceRevenue: ReportRevenueSliceApi[];
  tables: Record<ReportTableKey, ReportTableApi>;
  visibility: ReportVisibilityApi;
};

export type ReportPeriod = "Daily" | "Weekly" | "Monthly";
export type ReportKind = "profit" | "daily-profit" | "direct-sales" | "repair-jobs" | "payments" | "expenses" | "sales-repairs" | "attendance";

export type ReportHubCardApi = {
  kind: ReportKind;
  title: string;
  description: string;
  primary: { label: string; value: number; kind: "money" | "number" | "percent" };
  secondary: { label: string; value: number; kind: "money" | "number" | "percent" };
};

export type ReportHubPayloadApi = {
  period: ReportPeriod;
  range: ReportRangeApi;
  cards: ReportHubCardApi[];
};

export type ReportDetailCardApi = { label: string; value: number; kind: "money" | "number" | "percent"; note: string };

export type ReportSectionApi = { title: string; headers: string[]; rows: (string | number)[][] };

export type ReportDetailPayloadApi = {
  kind: ReportKind;
  title: string;
  description: string;
  period: ReportPeriod;
  range: ReportRangeApi;
  cards: ReportDetailCardApi[];
  trend: { labels: string[]; primary: number[]; secondary: number[]; primaryLabel: string; secondaryLabel: string };
  table: { headers: string[]; rows: (string | number)[][] };
  sections?: ReportSectionApi[];
};

export type DailyProfitCostSourceApi = "PURCHASE_AVG_TO_DATE" | "CURRENT_PURCHASE_PRICE_ASSUMED";

export type DailyProfitPartRowApi = {
  date: string;
  source: "DIRECT_SALE" | "REPAIR_JOB";
  reference: string;
  partCode: string;
  partName: string;
  condition: "BRAND_NEW" | "RECONDITIONED";
  quantity: number;
  sellingPrice: number;
  costPrice: number;
  totalSellingValue: number;
  totalCostValue: number;
  profit: number;
  costSource: DailyProfitCostSourceApi;
};

export type DailyProfitRepairChargeRowApi = {
  date: string;
  jobId: string;
  invoiceCode: string;
  customer: string;
  vehicle: string;
  labourCharges: number;
  otherRepairCharges: number;
  totalRepairCharges: number;
};

export type DailyProfitExpenseRowApi = {
  date: string;
  expenseId: string;
  category: string;
  description: string;
  amount: number;
  status: string;
};

export type DailyProfitDayRowApi = {
  date: string;
  partProfit: number;
  repairCharges: number;
  expenses: number;
  netDailyProfit: number;
};

export type DailyProfitPayloadApi = {
  from: string;
  to: string;
  generatedAt: string;
  basis: { partProfit: string; repairCharges: string; expenses: string; cost: string; note: string };
  summary: {
    totalPartProfit: number;
    totalRepairCharges: number;
    totalExpenses: number;
    netDailyProfit: number;
    sparePartsSellingValue: number;
    sparePartsCostValue: number;
    totalLabourCharges: number;
    totalOtherRepairCharges: number;
    totalDiscountApplied: number;
    costFallbackCount: number;
  };
  partRows: DailyProfitPartRowApi[];
  repairChargeRows: DailyProfitRepairChargeRowApi[];
  expenseRows: DailyProfitExpenseRowApi[];
  dailyRows: DailyProfitDayRowApi[];
};
