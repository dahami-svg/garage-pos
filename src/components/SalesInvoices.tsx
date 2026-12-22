import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Banknote,
  CalendarDays,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  Eye,
  FileCheck2,
  FileText,
  Filter,
  MoreHorizontal,
  Package,
  Plus,
  Printer,
  ReceiptText,
  Save,
  Search,
  ShoppingCart,
  Trash2,
  UserPlus,
  WalletCards,
  Wrench,
  X,
} from "lucide-react";
import { formatDisplayDate } from "../lib/dateFormat";
import { DateInput } from "./DateInput";

import { API_URL } from "../lib/api";

type InvoiceStatus = "PAID" | "PARTIAL" | "UNPAID" | "CANCELLED";
type Mode = "list" | "repair" | "direct" | "invoice" | "details";

type InvoiceLine = {
  id: string;
  partId: string | null;
  code: string;
  description: string;
  type: string;
  kind: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
};

type InvoicePayment = {
  id: string;
  code: string;
  date: string;
  amount: number;
  method: string;
  status: string;
  reference: string;
  notes: string;
  receivedBy: string;
};

type Invoice = {
  numericId: string;
  id: string;
  date: string;
  invoiceDate: string;
  createdAt: string;
  dueDate: string;
  customerId: string;
  customer: string;
  phone: string;
  address: string;
  vehicle: string;
  vehicleModel: string;
  type: string;
  subtotal: number;
  discount: number;
  additionalCharges: number;
  total: number;
  paid: number;
  balance: number;
  status: InvoiceStatus;
  statusLabel: string;
  method: string;
  notes: string;
  repairJobId: string | null;
  repairJobCode: string;
  repairJobStatus: string;
  repairJobStatusLabel: string;
  repairJobDescription: string;
  mechanic: string;
  saleId: string | null;
  saleCode: string;
  items: InvoiceLine[];
  payments: InvoicePayment[];
  createdAtText?: string;
};

type RepairJobOption = {
  numericId: string;
  id: string;
  customer: string;
  phone: string;
  reg: string;
  model: string;
  mechanic: string;
  status: string;
  statusCode: string;
  cost: number;
  createdAt: string;
  date: string;
  description: string;
  invoiceId: string | null;
  invoiceCode: string;
  invoiceStatus: string | null;
  invoiceStatusLabel: string;
};

type CustomerOption = {
  id: string;
  name: string;
  phone: string;
};

type PartOption = {
  id: string;
  code: string;
  name: string;
  category: string;
  brand: string;
  sellingPrice: number;
  newQty: number;
  reconQty: number;
};

type DirectLine = {
  partId: string;
  code: string;
  name: string;
  condition: "BRAND_NEW" | "RECONDITIONED";
  quantity: number;
  unitPrice: number;
  available: number;
};

const formatLkr = (value: number) => `LKR ${Math.round(value).toLocaleString("en-LK")}`;

/** Discount percentages offered in the invoice discount dropdown. */
const DISCOUNT_PRESETS = [5, 7, 10, 20];

/** Rounds to 2 decimals so the UI matches the backend's money rounding. */
function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Converts a percentage of the subtotal into an absolute LKR discount. */
function percentOfSubtotal(subtotal: number, percent: number): number {
  if (!percent || subtotal <= 0) return 0;
  return roundMoney((subtotal * percent) / 100);
}

function invoiceSubtotal(invoice: Invoice): number {
  return invoice.items.reduce((sum, line) => sum + line.subtotal, 0);
}

/**
 * Maps a stored LKR discount back onto a preset percentage. Discounts that do
 * not match a preset are kept as a custom amount so no value is lost on save.
 */
function resolveDiscount(amount: number, subtotal: number): { percent: number; custom: number } {
  if (!amount || amount <= 0) return { percent: 0, custom: 0 };
  const preset = DISCOUNT_PRESETS.find(
    (percent) => Math.abs(percentOfSubtotal(subtotal, percent) - amount) < 0.01,
  );
  return preset ? { percent: preset, custom: 0 } : { percent: 0, custom: amount };
}

const todayInput = () => {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60000).toISOString().slice(0, 10);
};

function matchesDate(invoice: Invoice, range: string): boolean {
  if (range === "All Time") return true;
  const value = invoice.createdAt || invoice.invoiceDate;
  if (!value) return true;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return true;
  const now = new Date();
  if (range === "Today") {
    return (
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate()
    );
  }
  if (range === "This Week") {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - start.getDay());
    return date >= start;
  }
  if (range === "Last Month") {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 1);
    return date >= start && date < end;
  }
  return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
}

function Field({
  label,
  required,
  children,
  wide,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <label className={`job-field ${wide ? "wide" : ""}`}>
      <span>
        {label} {required && <em>*</em>}
      </span>
      {children}
    </label>
  );
}

function Select({
  value,
  onChange,
  children,
}: {
  value?: string;
  onChange?: React.ChangeEventHandler<HTMLSelectElement>;
  children: React.ReactNode;
}) {
  return (
    <span className="job-select-wrap">
      <select value={value} onChange={onChange}>
        {children}
      </select>
      <ChevronDown size={14} />
    </span>
  );
}

function PaymentBadge({ status, label }: { status: InvoiceStatus; label?: string }) {
  const tone =
    status === "PAID"
      ? "paid"
      : status === "UNPAID"
        ? "unpaid"
        : status === "PARTIAL"
          ? "partial"
          : "draft";
  return (
    <span className={`payment-status ${tone}`}>
      <i />
      {label ?? status}
    </span>
  );
}

export default function SalesInvoices({
  notify,
  systemLogo = "",
  businessName = "CHAMAL AUTO PARTS",
}: {
  notify: (message: string) => void;
  systemLogo?: string;
  businessName?: string;
}) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [mode, setMode] = useState<Mode>("list");
  const [selectedId, setSelectedId] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All Types");
  const [statusFilter, setStatusFilter] = useState("All Statuses");
  const [dateFilter, setDateFilter] = useState("This Month");
  const [methodFilter, setMethodFilter] = useState("All Methods");
  const [actionInvoice, setActionInvoice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Invoice editor (adjustments) for a repair invoice.
  const [editing, setEditing] = useState<Invoice | null>(null);
  const [editorDiscountPercent, setEditorDiscountPercent] = useState(0);
  const [editorCustomDiscount, setEditorCustomDiscount] = useState(0);
  const [editorAdditional, setEditorAdditional] = useState(0);
  const [editorNotes, setEditorNotes] = useState("");

  // Payment modal.
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [paymentDate, setPaymentDate] = useState(todayInput());

  // Repair-job billing list.
  const [repairJobs, setRepairJobs] = useState<RepairJobOption[]>([]);
  const [repairJobsLoaded, setRepairJobsLoaded] = useState(false);
  const [repairSearch, setRepairSearch] = useState("");
  const [busyJob, setBusyJob] = useState<string | null>(null);
  const [draftJob, setDraftJob] = useState<RepairJobOption | null>(null);

  // Direct sales.
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [parts, setParts] = useState<PartOption[]>([]);
  const [lookupsLoaded, setLookupsLoaded] = useState(false);
  const [customerMode, setCustomerMode] = useState<"existing" | "new">("existing");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [walkInName, setWalkInName] = useState("");
  const [walkInPhone, setWalkInPhone] = useState("");
  const [selectedPartKey, setSelectedPartKey] = useState("");
  const [directLines, setDirectLines] = useState<DirectLine[]>([]);
  const [directDiscountPercent, setDirectDiscountPercent] = useState(0);
  const [directNotes, setDirectNotes] = useState("");
  const [directSubmitting, setDirectSubmitting] = useState(false);

  const selected = invoices.find((invoice) => invoice.numericId === selectedId) ?? invoices[0];

  const filteredInvoices = useMemo(() => {
    const term = search.trim().toLowerCase();
    return invoices.filter((invoice) => {
      const matchesSearch =
        !term ||
        [invoice.id, invoice.customer, invoice.phone, invoice.vehicle, invoice.repairJobCode].some(
          (value) => value?.toLowerCase().includes(term),
        );
      return (
        matchesSearch &&
        (typeFilter === "All Types" || invoice.type === typeFilter) &&
        (statusFilter === "All Statuses" || invoice.statusLabel === statusFilter) &&
        (methodFilter === "All Methods" || invoice.method === methodFilter) &&
        matchesDate(invoice, dateFilter)
      );
    });
  }, [invoices, search, typeFilter, statusFilter, methodFilter, dateFilter]);

  const filteredRepairJobs = useMemo(() => {
    const term = repairSearch.trim().toLowerCase();
    return repairJobs.filter((job) => {
      if (job.statusCode === "CANCELLED") return false;
      if (!term) return true;
      return [job.id, job.customer, job.phone, job.reg, job.description, job.mechanic].some((value) =>
        value?.toLowerCase().includes(term),
      );
    });
  }, [repairJobs, repairSearch]);

  const directSubtotal = directLines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
  const directDiscount = percentOfSubtotal(directSubtotal, directDiscountPercent);
  const directTotal = Math.max(0, directSubtotal - directDiscount);

  // Discount applied to the repair invoice currently open in the editor.
  const editorDiscount = editing
    ? Math.min(
      invoiceSubtotal(editing),
      editorDiscountPercent > 0
        ? percentOfSubtotal(invoiceSubtotal(editing), editorDiscountPercent)
        : editorCustomDiscount,
    )
    : 0;

  async function fetchInvoices(): Promise<Invoice[] | null> {
    const res = await fetch(`${API_URL}/sales/invoices`, { credentials: "include" });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      notify(data?.message || "Unable to load invoices.");
      return null;
    }
    return Array.isArray(data.data) ? (data.data as Invoice[]) : [];
  }

  async function loadInvoices() {
    const list = await fetchInvoices();
    if (list) {
      setInvoices(list);
      setSelectedId((current) => current || list[0]?.numericId || "");
    }
    setLoaded(true);
  }

  async function loadRepairJobs() {
    try {
      const res = await fetch(`${API_URL}/sales/repair-jobs`, { credentials: "include" });
      const data = await res.json().catch(() => null);
      if (res.ok && data.success) {
        setRepairJobs(Array.isArray(data.data) ? data.data : []);
      } else {
        notify(data.message || "Unable to load repair jobs.");
      }
    } catch {
      notify("Unable to reach the server. Please check the backend.");
    } finally {
      setRepairJobsLoaded(true);
    }
  }

  async function loadDirectLookups() {
    try {
      const [customersRes, partsRes] = await Promise.all([
        fetch(`${API_URL}/customers`, { credentials: "include" }),
        fetch(`${API_URL}/sales/parts`, { credentials: "include" }),
      ]);
      const customersData = await customersRes.json().catch(() => null);
      const partsData = await partsRes.json().catch(() => null);

      if (customersRes.ok && customersData?.success) {
        const rows = Array.isArray(customersData.data) ? customersData.data : [];
        setCustomers(
          rows.map((row: any) => ({
            id: row.numericId,
            name: row.name,
            phone: row.phone,
          })),
        );
      }
      if (partsRes.ok && partsData?.success) {
        const rows = (Array.isArray(partsData.data) ? (partsData.data as PartOption[]) : []).filter(
          (part) => Number(part.newQty || 0) > 0 || Number(part.reconQty || 0) > 0,
        );
        setParts(rows);
        const firstAvailable = rows
          .map((part) =>
            Number(part.newQty || 0) > 0
              ? `${part.id}::BRAND_NEW`
              : Number(part.reconQty || 0) > 0
                ? `${part.id}::RECONDITIONED`
                : "",
          )
          .find((key) => key);
        setSelectedPartKey((current) => {
          if (current && rows.some((p) => `${p.id}::BRAND_NEW` === current || `${p.id}::RECONDITIONED` === current)) return current;
          return firstAvailable || "";
        });
      }
    } catch {
      notify("Unable to load customer and part lists.");
    } finally {
      setLookupsLoaded(true);
    }
  }

  useEffect(() => {
    void loadInvoices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mode === "repair") void loadRepairJobs();
    if (mode === "direct" && !lookupsLoaded) void loadDirectLookups();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  function replaceInvoice(invoice: Invoice) {
    setInvoices((items) => {
      const exists = items.some((item) => item.numericId === invoice.numericId);
      return exists
        ? items.map((item) => (item.numericId === invoice.numericId ? invoice : item))
        : [invoice, ...items];
    });
    setSelectedId(invoice.numericId);
  }

  function openDetails(invoice: Invoice) {
    setSelectedId(invoice.numericId);
    setActionInvoice(null);
    setEditing(null);
    setMode("details");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function openInvoiceById(id: string) {
    const existing = invoices.find((invoice) => invoice.numericId === id);
    try {
      // Always reload from the API so repair invoices reflect the latest
      // billable parts/labour before the preview is shown.
      const res = await fetch(`${API_URL}/sales/invoices/${id}`, { credentials: "include" });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        replaceInvoice(data.data);
        openDetails(data.data);
        return;
      }
      if (existing) {
        openDetails(existing);
        return;
      }
      notify(data?.message || "Unable to load the invoice.");
    } catch {
      if (existing) {
        openDetails(existing);
        return;
      }
      notify("Unable to reach the server.");
    }
  }

  function openPayment(invoice = selected) {
    if (!invoice) return;
    if (invoice.status === "PAID") {
      notify(`${invoice.id} is already fully paid`);
      return;
    }
    if (invoice.status === "CANCELLED") {
      notify(`${invoice.id} is cancelled and cannot receive payments`);
      return;
    }
    setSelectedId(invoice.numericId);
    setPaymentAmount(Math.max(0, invoice.balance));
    setPaymentReference("");
    setPaymentNotes("");
    setPaymentDate(todayInput());
    setPaymentMethod(invoice.method || "Cash");
    setActionInvoice(null);
    setPaymentOpen(true);
  }

  async function recordPayment(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    if (paymentAmount <= 0 || paymentAmount > selected.balance) {
      notify(`Payment must be between LKR 1 and ${formatLkr(selected.balance)}`);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}/sales/invoices/${selected.numericId}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          amount: paymentAmount,
          method: paymentMethod,
          reference: paymentReference,
          notes: paymentNotes,
          date: paymentDate,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data.success) {
        notify(data.message || "Unable to record the payment.");
        return;
      }
      replaceInvoice(data.data);
      setPaymentOpen(false);
      notify(`${formatLkr(paymentAmount)} payment recorded for ${selected.id}`);
      await loadInvoices();
    } catch {
      notify("Unable to reach the server.");
    } finally {
      setBusy(false);
    }
  }

  function openRepairInvoiceEditor(invoice: Invoice, job?: RepairJobOption | null) {
    setEditing(invoice);
    setDraftJob(job ?? null);
    const loadedDiscount = resolveDiscount(invoice.discount, invoiceSubtotal(invoice));
    setEditorDiscountPercent(loadedDiscount.percent);
    setEditorCustomDiscount(loadedDiscount.custom);
    setEditorAdditional(invoice.additionalCharges);
    setEditorNotes(invoice.notes);
    setMode("invoice");
  }

  function discardDraftRepairInvoice() {
    // The backend creates/syncs a repair invoice record when starting billing.
    // If the user cancels before generating, keep the record but don't add it
    // to the visible invoices register; they can resume from the repair-jobs list.
    setEditing(null);
    setDraftJob(null);
    setEditorDiscountPercent(0);
    setEditorCustomDiscount(0);
    setEditorAdditional(0);
    setEditorNotes("");
    setMode("repair");
    void loadRepairJobs();
  }

  async function createRepairInvoice(job: RepairJobOption) {
    if (job.invoiceId) {
      await openInvoiceById(job.invoiceId);
      return;
    }
    setBusyJob(job.numericId);
    try {
      const res = await fetch(`${API_URL}/sales/invoices/repair-jobs/${job.numericId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        const errorMsg = data?.message || "Unable to create the repair invoice. Please ensure the repair job has labour items or issued parts.";
        notify(errorMsg);
        return;
      }
      const invoice = data.data as Invoice;
      // Open as a "repair invoice" draft first so the user can add discount /
      // additional charges before generating the final invoice in the register.
      openRepairInvoiceEditor(invoice, job);
      notify(`Repair invoice ${invoice.id} prepared for ${job.id}. Review charges, then generate the invoice.`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      console.error("Create repair invoice error:", err);
      notify("Unable to reach the server. Please check your connection.");
    } finally {
      setBusyJob(null);
    }
  }

  async function saveAdjustments(openAfter: boolean) {
    if (!editing) return;
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}/sales/invoices/${editing.numericId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          discount: editorDiscount,
          additionalCharges: editorAdditional,
          notes: editorNotes,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data.success) {
        notify(data.message || "Unable to save invoice adjustments.");
        return;
      }
      const saved = data.data as Invoice;
      if (openAfter) {
        // "Generate" - publish to the invoices register and open details.
        replaceInvoice(saved);
        setDraftJob(null);
        setEditing(saved);
        await loadRepairJobs();
        openDetails(saved);
        notify(`${saved.id} generated successfully.`);
      } else {
        // Save draft adjustments without adding to the register list.
        setEditing(saved);
        notify("Repair invoice draft saved.");
      }
    } catch {
      notify("Unable to reach the server.");
    } finally {
      setBusy(false);
    }
  }

  function addDirectPart() {
    const [partId, condition] = selectedPartKey.split("::") as [
      string,
      "BRAND_NEW" | "RECONDITIONED",
    ];
    const part = parts.find((item) => item.id === partId);
    if (!part) return;
    const available = condition === "BRAND_NEW" ? part.newQty : part.reconQty;
    if (available < 1) {
      notify(`${part.name} is out of ${condition === "BRAND_NEW" ? "brand new" : "reconditioned"} stock`);
      return;
    }
    setDirectLines((lines) => {
      const index = lines.findIndex(
        (line) => line.partId === partId && line.condition === condition,
      );
      if (index >= 0) {
        const next = [...lines];
        const line = next[index];
        if (line.quantity + 1 > available) {
          notify(`Only ${available} units are available for ${part.name}`);
          return lines;
        }
        next[index] = { ...line, quantity: line.quantity + 1 };
        return next;
      }
      return [
        ...lines,
        {
          partId,
          code: part.code,
          name: part.name,
          condition,
          quantity: 1,
          unitPrice: part.sellingPrice,
          available,
        },
      ];
    });
  }

  function updateDirectQuantity(index: number, value: number) {
    setDirectLines((lines) =>
      lines.map((line, lineIndex) => {
        if (lineIndex !== index) return line;
        const quantity = Math.max(1, Math.min(line.available, Math.floor(value) || 1));
        return { ...line, quantity };
      }),
    );
  }

  function updateDirectPrice(index: number, value: number) {
    setDirectLines((lines) =>
      lines.map((line, lineIndex) =>
        lineIndex === index ? { ...line, unitPrice: Math.max(0, value) } : line,
      ),
    );
  }

  async function createDirectSale(event: FormEvent) {
    event.preventDefault();
    if (!directLines.length) {
      notify("Add at least one part before generating the invoice.");
      return;
    }
    if (customerMode === "existing" && !selectedCustomerId) {
      notify("Please select a customer.");
      return;
    }
    if (customerMode === "new" && (!walkInName.trim() || !walkInPhone.trim())) {
      notify("Customer name and phone number are required.");
      return;
    }

    setDirectSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/sales`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ...(customerMode === "existing"
            ? { customerId: selectedCustomerId }
            : { customerName: walkInName.trim(), phone: walkInPhone.trim() }),
          items: directLines.map((line) => ({
            partId: line.partId,
            condition: line.condition,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
          })),
          discount: directDiscount,
          notes: directNotes,
          status: "COMPLETED",
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data.success) {
        notify(data.message || "Unable to create the direct sale invoice.");
        return;
      }

      const saleId = data.data?.numericId as string | undefined;
      const list = await fetchInvoices();
      if (list) {
        setInvoices(list);
        const invoice = saleId ? list.find((item) => item.saleId === saleId) : undefined;
        if (invoice) {
          openDetails(invoice);
          notify(`${invoice.id} created and stock deducted.`);
        } else {
          notify(`${data.data?.id ?? "Sale"} completed and stock deducted.`);
          setMode("list");
        }
      }
      setDirectLines([]);
      setDirectDiscountPercent(0);
      setDirectNotes("");
    } catch {
      notify("Unable to reach the server.");
    } finally {
      setDirectSubmitting(false);
    }
  }

  const totalInvoiced = invoices.reduce((sum, invoice) => sum + invoice.total, 0);
  const totalOutstanding = invoices.reduce(
    (sum, invoice) => sum + (invoice.status === "CANCELLED" ? 0 : invoice.balance),
    0,
  );

  function renderPaymentModal() {
    if (!paymentOpen || !selected) return null;
    const balance = selected.balance;
    return (
      <div
        className="modal-backdrop"
        role="presentation"
        onMouseDown={() => setPaymentOpen(false)}
      >
        <div
          className="modal-card sales-modal"
          role="dialog"
          aria-modal="true"
          onMouseDown={(event) => event.stopPropagation()}
        >
          <button className="modal-close" onClick={() => setPaymentOpen(false)}>
            <X size={18} />
          </button>
          <form onSubmit={recordPayment}>
            <span className="modal-icon">
              <Banknote size={23} />
            </span>
            <h3>Record Payment</h3>
            <p>
              {selected.id} | {selected.customer}
            </p>
            <div className="payment-balance">
              <div>
                <span>Invoice Total</span>
                <b>{formatLkr(selected.total)}</b>
              </div>
              <div>
                <span>Already Paid</span>
                <b>{formatLkr(selected.paid)}</b>
              </div>
              <div>
                <span>Outstanding</span>
                <strong>{formatLkr(balance)}</strong>
              </div>
            </div>
            <div className="form-grid">
              <Field label="Amount Paid (LKR)" required>
                <input
                  type="number"
                  min="1"
                  max={balance}
                  value={paymentAmount}
                  onChange={(event) => setPaymentAmount(Number(event.target.value))}
                  required
                />
              </Field>
              <Field label="Payment Date" required>
                <DateInput value={paymentDate} onChange={setPaymentDate} required />
              </Field>
              <Field label="Payment Method" required>
                <Select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}>
                  <option>Cash</option>
                  <option>Card</option>
                  <option>Bank Transfer</option>
                  <option>Cheque</option>
                  <option>Other</option>
                </Select>
              </Field>
              <Field label="Reference Number">
                <input
                  value={paymentReference}
                  onChange={(event) => setPaymentReference(event.target.value)}
                  placeholder="Receipt or transfer reference"
                />
              </Field>
              <Field label="Notes" wide>
                <textarea
                  value={paymentNotes}
                  onChange={(event) => setPaymentNotes(event.target.value)}
                  placeholder="Optional payment notes..."
                />
              </Field>
            </div>
            {paymentAmount > 0 && paymentAmount < balance && (
              <div className="partial-payment-note">
                <AlertCircle size={14} /> Partial payment: {formatLkr(balance - paymentAmount)} will
                remain outstanding.
              </div>
            )}
            <div className="modal-actions">
              <button type="button" onClick={() => setPaymentOpen(false)}>
                Cancel
              </button>
              <button type="submit" disabled={busy}>
                {busy ? "Saving..." : "Record Payment"}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  /* ------------------------------ Repair jobs ------------------------------ */

  if (mode === "repair") {
    return (
      <main className="dashboard repair-page sales-page">
        <div className="repair-subheader">
          <button className="back-button" onClick={() => setMode("list")}>
            <ArrowLeft size={17} />
          </button>
          <div>
            <span>Sales &amp; Invoices / Repair Billing</span>
            <h2>Billable Repair Jobs</h2>
            <p>Create an invoice from a repair job or open the invoice that already exists.</p>
          </div>
          <span className="draft-indicator">{filteredRepairJobs.length} jobs</span>
        </div>

        <section className="panel">
          <div className="sales-filters">
            <label className="job-search">
              <Search size={15} />
              <input
                value={repairSearch}
                onChange={(event) => setRepairSearch(event.target.value)}
                placeholder="Search job, customer, vehicle or mechanic..."
              />
              {repairSearch && (
                <button onClick={() => setRepairSearch("")}>
                  <X size={13} />
                </button>
              )}
            </label>
            <button className="filter-button" title="Refresh" onClick={() => void loadRepairJobs()}>
              <Filter size={15} />
            </button>
          </div>
          <div className="repair-table-heading">
            <div>
              <h3>Repair Jobs Ready for Billing</h3>
              <p>
                Showing {filteredRepairJobs.length} of {repairJobs.length} jobs
              </p>
            </div>
          </div>
          <div className="table-scroll">
            <table className="repair-table sales-table">
              <thead>
                <tr>
                  <th>Job ID</th>
                  <th>Customer</th>
                  <th>Vehicle</th>
                  <th>Description</th>
                  <th>Mechanic</th>
                  <th>Job Status</th>
                  <th>Estimated Cost</th>
                  <th>Created</th>
                  <th>Invoice</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filteredRepairJobs.map((job) => (
                  <tr key={job.numericId}>
                    <td>
                      <b>{job.id}</b>
                    </td>
                    <td>
                      <button className="inventory-code" onClick={() => void createRepairInvoice(job)}>
                        {job.customer}
                      </button>
                      <small>{job.phone}</small>
                    </td>
                    <td>
                      {job.reg ? <span className="reg-plate">{job.reg}</span> : "-"}
                      <small>{job.model}</small>
                    </td>
                    <td>{job.description || "-"}</td>
                    <td>{job.mechanic}</td>
                    <td>{job.status}</td>
                    <td>
                      <b>{formatLkr(job.cost)}</b>
                    </td>
                    <td>{job.date}</td>
                    <td>
                      {job.invoiceId ? (
                        <button
                          className="inventory-code"
                          onClick={() => void openInvoiceById(job.invoiceId as string)}
                        >
                          {job.invoiceCode}
                        </button>
                      ) : (
                        <span className="payment-status draft">
                          <i />
                          Not Invoiced
                        </span>
                      )}
                    </td>
                    <td className="action-cell">
                      {job.invoiceId ? (
                        <button
                          className="view-invoice-button"
                          onClick={() => void openInvoiceById(job.invoiceId as string)}
                        >
                          <Eye size={14} /> View Invoice
                        </button>
                      ) : (
                        <button
                          className="view-invoice-button"
                          onClick={() => void createRepairInvoice(job)}
                          disabled={busyJob === job.numericId}
                        >
                          <FilePlus2Icon /> {busyJob === job.numericId ? "Creating..." : "Create Invoice"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {!filteredRepairJobs.length && (
                  <tr>
                    <td colSpan={10} className="no-jobs">
                      <Wrench size={24} />
                      <b>{repairJobsLoaded ? "No repair jobs found" : "Loading repair jobs..."}</b>
                      <span>Newly created repair jobs appear here automatically.</span>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    );
  }

  /* --------------------------- Repair invoice editor ------------------------ */

  if (mode === "invoice" && editing) {
    const subtotal = invoiceSubtotal(editing);
    const total = Math.max(0, subtotal - editorDiscount + editorAdditional);
    return (
      <main className="dashboard repair-page sales-page">
        <div className="repair-subheader">
          <button className="back-button" onClick={() => setMode("repair")}>
            <ArrowLeft size={17} />
          </button>
          <div>
            <span>Sales &amp; Invoices / {editing.id}</span>
            <h2>
              {editing.id} <PaymentBadge status={editing.status} label={editing.statusLabel} />
            </h2>
            <p>Loaded from repair job {editing.repairJobCode || editing.repairJobId || "-"}.</p>
          </div>
          <span className="draft-indicator">{editing.statusLabel}</span>
        </div>

        <div className="invoice-create-layout">
          <div>
            <section className="form-card">
              <div className="form-card-title">
                <span>
                  <Wrench size={19} />
                </span>
                <div>
                  <h3>Repair Job Charges</h3>
                  <p>Parts and labour are loaded from the linked repair job.</p>
                </div>
              </div>
              <div className="loaded-job">
                <div>
                  <span>Customer</span>
                  <b>{editing.customer}</b>
                  <small>{editing.phone}</small>
                </div>
                <div>
                  <span>Vehicle</span>
                  <b>{editing.vehicleModel || "Vehicle"}</b>
                  <small>{editing.vehicle || "-"}</small>
                </div>
                <div>
                  <span>Job Status</span>
                  <b className="completed-copy">
                    <Check size={13} /> {editing.repairJobStatusLabel || "-"}
                  </b>
                  <small>{editing.mechanic || "Unassigned"}</small>
                </div>
                <div>
                  <span>Billable Items</span>
                  <b>{editing.items.length}</b>
                  <small>Synced automatically</small>
                </div>
              </div>
            </section>

            <section className="form-card invoice-items-card">
              <div className="form-card-title">
                <span>
                  <ReceiptText size={19} />
                </span>
                <div>
                  <h3>Services, Labour &amp; Parts</h3>
                  <p>Issued parts and recorded labour lines for this job.</p>
                </div>
              </div>
              <div className="table-scroll">
                <table className="invoice-lines-table">
                  <thead>
                    <tr>
                      <th>Item Description</th>
                      <th>Code / Type</th>
                      <th>Quantity</th>
                      <th>Unit Price</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {editing.items.map((line) => (
                      <tr key={line.id}>
                        <td>
                          <b>{line.description}</b>
                        </td>
                        <td>
                          <b>{line.code || "-"}</b>
                          <small>{line.kind}</small>
                        </td>
                        <td>{line.quantity}</td>
                        <td>{formatLkr(line.unitPrice)}</td>
                        <td>
                          <b>{formatLkr(line.subtotal)}</b>
                        </td>
                      </tr>
                    ))}
                    {!editing.items.length && (
                      <tr>
                        <td colSpan={5} className="empty-invoice-lines">
                          No billable items were found on this job.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="form-card">
              <div className="form-card-title">
                <span>
                  <CalendarDays size={19} />
                </span>
                <div>
                  <h3>Invoice Adjustments</h3>
                  <p>Pick a discount percentage - it is applied to the synced subtotal.</p>
                </div>
              </div>
              <div className="form-grid form-grid-3">
                <Field label="Discount">
                  <Select
                    value={
                      editorDiscountPercent > 0
                        ? String(editorDiscountPercent)
                        : editorCustomDiscount > 0
                          ? "custom"
                          : "0"
                    }
                    onChange={(event) => {
                      const value = event.target.value;
                      if (value === "custom") return;
                      setEditorDiscountPercent(Number(value) || 0);
                      setEditorCustomDiscount(0);
                    }}
                  >
                    <option value="0">No discount</option>
                    {DISCOUNT_PRESETS.map((percent) => (
                      <option key={percent} value={String(percent)}>
                        {percent}%
                      </option>
                    ))}
                    {editorCustomDiscount > 0 && (
                      <option value="custom">Custom - {formatLkr(editorCustomDiscount)}</option>
                    )}
                  </Select>
                  <small className="discount-hint">
                    Applies to the {formatLkr(invoiceSubtotal(editing))} subtotal ={" "}
                    <b>{formatLkr(editorDiscount)}</b>
                  </small>
                </Field>
                <Field label="Additional Charges (LKR)">
                  <input
                    min="0"
                    type="number"
                    value={editorAdditional}
                    onChange={(event) => setEditorAdditional(Math.max(0, Number(event.target.value)))}
                  />
                </Field>
                <Field label="Reference">
                  <input value={editing.repairJobCode || ""} readOnly />
                </Field>
                <Field label="Notes / Terms" wide>
                  <textarea
                    value={editorNotes}
                    onChange={(event) => setEditorNotes(event.target.value)}
                    placeholder="Optional invoice notes..."
                  />
                </Field>
              </div>
            </section>
          </div>

          <aside className="invoice-summary-aside">
            <article className="detail-card">
              <div className="detail-card-title">
                <h3>Invoice Summary</h3>
              </div>
              <div className="invoice-calculation">
                <div>
                  <span>Subtotal</span>
                  <b>{formatLkr(subtotal)}</b>
                </div>
                <div>
                  <span>Discount{editorDiscountPercent > 0 ? ` (${editorDiscountPercent}%)` : ""}</span>
                  <b className="discount-copy">- {formatLkr(editorDiscount)}</b>
                </div>
                <div>
                  <span>Additional Charges</span>
                  <b>+ {formatLkr(editorAdditional)}</b>
                </div>
                <div className="grand-total">
                  <span>Grand Total</span>
                  <strong>{formatLkr(total)}</strong>
                </div>
                <div>
                  <span>Paid</span>
                  <b>{formatLkr(editing.paid)}</b>
                </div>
                <div>
                  <span>Balance</span>
                  <b>{formatLkr(Math.max(0, total - editing.paid))}</b>
                </div>
              </div>
            </article>
          </aside>
        </div>

        <div className="form-actions invoice-form-actions">
          <button type="button" onClick={() => setMode("repair")}>
            Back to Jobs
          </button>
          <button type="button" onClick={() => openDetails(editing)}>
            <Eye size={15} /> Open Invoice
          </button>
          <button
            className="primary-action"
            type="button"
            onClick={() => void saveAdjustments(true)}
            disabled={busy}
          >
            <Save size={15} /> {busy ? "Saving..." : "Save & Open Invoice"}
          </button>
        </div>
      </main>
    );
  }

  /* ------------------------------- Direct sale ------------------------------ */

  if (mode === "direct") {
    return (
      <main className="dashboard repair-page sales-page">
        <div className="repair-subheader">
          <button className="back-button" onClick={() => setMode("list")}>
            <ArrowLeft size={17} />
          </button>
          <div>
            <span>Sales &amp; Invoices / New Invoice</span>
            <h2>Create Direct Sales Invoice</h2>
            <p>Sell spare parts directly with live condition-level stock validation.</p>
          </div>
          <span className="draft-indicator">Direct Sale</span>
        </div>

        <form onSubmit={createDirectSale}>
          <div className="invoice-create-layout">
            <div>
              <section className="form-card">
                <div className="form-card-title">
                  <span>
                    <UserPlus size={19} />
                  </span>
                  <div>
                    <h3>Customer Information</h3>
                    <p>Select an existing customer or register a walk-in customer.</p>
                  </div>
                </div>
                <div className="mode-tabs">
                  <button
                    className={customerMode === "existing" ? "active" : ""}
                    onClick={() => setCustomerMode("existing")}
                    type="button"
                  >
                    Existing Customer
                  </button>
                  <button
                    className={customerMode === "new" ? "active" : ""}
                    onClick={() => setCustomerMode("new")}
                    type="button"
                  >
                    New / Walk-in Customer
                  </button>
                </div>
                <div className="form-grid">
                  {customerMode === "existing" ? (
                    <Field label="Select Customer" required wide>
                      <Select
                        value={selectedCustomerId}
                        onChange={(event) => setSelectedCustomerId(event.target.value)}
                      >
                        <option value="">Select a customer...</option>
                        {customers.map((customer) => (
                          <option key={customer.id} value={customer.id}>
                            {customer.name} - {customer.phone}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  ) : (
                    <>
                      <Field label="Customer Name" required>
                        <input
                          value={walkInName}
                          onChange={(event) => setWalkInName(event.target.value)}
                          placeholder="Full name"
                        />
                      </Field>
                      <Field label="Phone Number" required>
                        <input
                          value={walkInPhone}
                          onChange={(event) => setWalkInPhone(event.target.value)}
                          placeholder="07X XXX XXXX"
                        />
                      </Field>
                    </>
                  )}
                </div>
              </section>

              <section className="form-card invoice-items-card">
                <div className="form-card-title">
                  <span>
                    <Package size={19} />
                  </span>
                  <div>
                    <h3>Spare Parts</h3>
                    <p>Add one or more available inventory items.</p>
                  </div>
                </div>
                <div className="part-selector">
                  <label>
                    <Search size={15} />
                    <select
                      value={selectedPartKey}
                      onChange={(event) => setSelectedPartKey(event.target.value)}
                    >
                      {parts.length === 0 && <option value="">No in-stock spare parts available</option>}
                      {parts.flatMap((part) => {
                        const options: Array<{ key: string; value: string; label: string }> = [];
                        if (Number(part.newQty || 0) > 0) {
                          options.push({
                            key: `${part.id}::BRAND_NEW`,
                            value: `${part.id}::BRAND_NEW`,
                            label: `${part.name} - ${part.code} - Brand New (${part.newQty} available)`,
                          });
                        }
                        if (Number(part.reconQty || 0) > 0) {
                          options.push({
                            key: `${part.id}::RECONDITIONED`,
                            value: `${part.id}::RECONDITIONED`,
                            label: `${part.name} - ${part.code} - Reconditioned (${part.reconQty} available)`,
                          });
                        }
                        return options.map((opt) => (
                          <option key={opt.key} value={opt.value}>
                            {opt.label}
                          </option>
                        ));
                      })}
                    </select>
                    <ChevronDown size={14} />
                  </label>
                  <button type="button" onClick={addDirectPart} disabled={!selectedPartKey}>
                    <Plus size={15} /> Add Part
                  </button>
                </div>
                <div className="table-scroll">
                  <table className="invoice-lines-table">
                    <thead>
                      <tr>
                        <th>Item Description</th>
                        <th>Code / Type</th>
                        <th>Condition</th>
                        <th>Available</th>
                        <th>Quantity</th>
                        <th>Unit Price</th>
                        <th>Total</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {directLines.map((line, index) => (
                        <tr key={`${line.partId}-${line.condition}`}>
                          <td>
                            <b>{line.name}</b>
                          </td>
                          <td>
                            <b>{line.code}</b>
                            <small>Part</small>
                          </td>
                          <td>
                            <span
                              className={`condition-badge ${line.condition === "BRAND_NEW" ? "new" : "recon"}`}
                            >
                              {line.condition === "BRAND_NEW" ? "Brand New" : "Reconditioned"}
                            </span>
                          </td>
                          <td>
                            <b className={line.available <= 2 ? "low-copy" : ""}>
                              {line.available} units
                            </b>
                          </td>
                          <td>
                            <input
                              className="quantity-input"
                              type="number"
                              min="1"
                              max={line.available}
                              value={line.quantity}
                              onChange={(event) => updateDirectQuantity(index, Number(event.target.value))}
                            />
                          </td>
                          <td>
                            <div className="price-input">
                              <span>LKR</span>
                              <input
                                type="number"
                                min="0"
                                value={line.unitPrice}
                                onChange={(event) => updateDirectPrice(index, Number(event.target.value))}
                              />
                            </div>
                          </td>
                          <td>
                            <b>{formatLkr(line.quantity * line.unitPrice)}</b>
                          </td>
                          <td>
                            <button
                              className="remove-line"
                              type="button"
                              onClick={() =>
                                setDirectLines((lines) => lines.filter((_, lineIndex) => lineIndex !== index))
                              }
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {!directLines.length && (
                        <tr>
                          <td colSpan={8} className="empty-invoice-lines">
                            Add a spare part to begin the invoice.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="form-card">
                <div className="form-card-title">
                  <span>
                    <CalendarDays size={19} />
                  </span>
                  <div>
                    <h3>Invoice Details</h3>
                    <p>Set the discount and any notes for this direct sale.</p>
                  </div>
                </div>
                <div className="form-grid">
                  <Field label="Discount">
                    <Select
                      value={String(directDiscountPercent)}
                      onChange={(event) => setDirectDiscountPercent(Number(event.target.value) || 0)}
                    >
                      <option value="0">No discount</option>
                      {DISCOUNT_PRESETS.map((percent) => (
                        <option key={percent} value={String(percent)}>
                          {percent}%
                        </option>
                      ))}
                    </Select>
                    <small className="discount-hint">
                      Applies to the {formatLkr(directSubtotal)} subtotal ={" "}
                      <b>{formatLkr(directDiscount)}</b>
                    </small>
                  </Field>
                  <Field label="Notes / Terms" wide>
                    <textarea
                      value={directNotes}
                      onChange={(event) => setDirectNotes(event.target.value)}
                      placeholder="Optional invoice notes..."
                    />
                  </Field>
                </div>
              </section>
            </div>

            <aside className="invoice-summary-aside">
              <article className="detail-card">
                <div className="detail-card-title">
                  <h3>Invoice Summary</h3>
                </div>
                <div className="invoice-calculation">
                  <div>
                    <span>Subtotal</span>
                    <b>{formatLkr(directSubtotal)}</b>
                  </div>
                  <div>
                    <span>Discount{directDiscountPercent > 0 ? ` (${directDiscountPercent}%)` : ""}</span>
                    <b className="discount-copy">- {formatLkr(directDiscount)}</b>
                  </div>
                  <div className="grand-total">
                    <span>Grand Total</span>
                    <strong>{formatLkr(directTotal)}</strong>
                  </div>
                </div>
              </article>
              <article className="stock-deduction-note">
                <AlertCircle size={17} />
                <div>
                  <b>Live inventory deduction</b>
                  <p>
                    Generating this invoice will deduct each item from its selected New or
                    Reconditioned stock balance.
                  </p>
                </div>
              </article>
            </aside>
          </div>

          <div className="form-actions invoice-form-actions">
            <button type="button" onClick={() => setMode("list")}>
              Cancel
            </button>
            <button
              className="primary-action"
              type="submit"
              disabled={directSubmitting || !directLines.length}
            >
              <FileCheck2 size={15} /> {directSubmitting ? "Generating..." : "Generate Invoice"}
            </button>
          </div>
        </form>
      </main>
    );
  }

  /* -------------------------------- Details -------------------------------- */

  if (mode === "details") {
    if (!selected) {
      return (
        <main className="dashboard repair-page sales-page">
          <div className="repair-subheader">
            <button className="back-button" onClick={() => setMode("list")}>
              <ArrowLeft size={17} />
            </button>
            <div>
              <span>Sales &amp; Invoices</span>
              <h2>Invoice not found</h2>
              <p>The invoice may have been removed. Return to the register.</p>
            </div>
          </div>
        </main>
      );
    }

    return (
      <main className="dashboard repair-page sales-page">
        <div className="repair-subheader detail-header no-print">
          <button className="back-button" onClick={() => setMode("list")}>
            <ArrowLeft size={17} />
          </button>
          <div>
            <span>
              Sales &amp; Invoices / {selected.id}
            </span>
            <h2>
              {selected.id} <PaymentBadge status={selected.status} label={selected.statusLabel} />
            </h2>
            <p>
              Issued on {selected.date}
              {selected.repairJobCode ? ` | Repair job ${selected.repairJobCode}` : ""}
            </p>
          </div>
          <div className="detail-actions">
            <button onClick={() => notify("PDF download prepared")}>
              <Download size={15} /> Download PDF
            </button>
            <button onClick={() => window.print()}>
              <Printer size={15} /> Print
            </button>
            {selected.status !== "PAID" && selected.status !== "CANCELLED" && (
              <button className="primary-action" onClick={() => openPayment(selected)}>
                <Banknote size={15} /> Record Payment
              </button>
            )}
          </div>
        </div>

        <div className="invoice-preview-wrap">
          <article className="a4-invoice">
            <header className="invoice-document-header">
              <div className="invoice-document-brand">
                <span className={systemLogo ? "invoice-document-logo has-logo" : "invoice-document-logo"}>
                  {systemLogo ? <img src={systemLogo} alt="Garage logo" className="invoice-document-logo-img" /> : <Wrench size={26} />}
                </span>
                <div>
                  <strong>{businessName}</strong>
                  <small>TRUSTED VEHICLE CARE</small>
                </div>
              </div>
              <div>
                <h1>INVOICE</h1>
                <b>{selected.id}</b>
              </div>
            </header>
            <section className="invoice-garage-details">
              <div>
                <b>{businessName}</b>
                <span>Wakwella, Sri Lanka</span>
                <span>076 681 1612</span>
                <span>service@autocare.lk</span>
              </div>
              <div>
                <span>Invoice Date</span>
                <b>{selected.date}</b>
                <span>Due Date</span>
                <b>{formatDisplayDate(selected.dueDate) || "-"}</b>
              </div>
            </section>
            <section className="invoice-bill-grid">
              <div>
                <small>BILL TO</small>
                <b>{selected.customer}</b>
                <span>{selected.phone || "-"}</span>
                <span>{selected.address || "-"}</span>
              </div>
              {selected.vehicle && (
                <div>
                  <small>VEHICLE DETAILS</small>
                  <b>{selected.vehicleModel || "Vehicle"}</b>
                  <span>Registration: {selected.vehicle}</span>
                  {selected.repairJobCode && <span>Repair Job: {selected.repairJobCode}</span>}
                </div>
              )}
            </section>
            <table className="invoice-document-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Description</th>
                  <th>Type</th>
                  <th>Qty.</th>
                  <th>Unit Price</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {selected.items.map((line, index) => (
                  <tr key={line.id}>
                    <td>{index + 1}</td>
                    <td>
                      <b>{line.description}</b>
                      <small>
                        {line.code}
                        {line.kind ? ` | ${line.kind}` : ""}
                      </small>
                    </td>
                    <td>{line.kind}</td>
                    <td>{line.quantity}</td>
                    <td>{formatLkr(line.unitPrice)}</td>
                    <td>
                      <b>{formatLkr(line.subtotal)}</b>
                    </td>
                  </tr>
                ))}
                {!selected.items.length && (
                  <tr>
                    <td colSpan={6}>No invoice items recorded.</td>
                  </tr>
                )}
              </tbody>
            </table>
            <section className="invoice-document-totals">
              <div>
                <b>Payment Information</b>
                <span>Method: {selected.method}</span>
                <span>
                  Reference:{" "}
                  {selected.payments.length
                    ? selected.payments[selected.payments.length - 1].reference || "-"
                    : "Not paid"}
                </span>
              </div>
              <dl>
                <div>
                  <dt>Subtotal</dt>
                  <dd>{formatLkr(selected.subtotal)}</dd>
                </div>
                <div>
                  <dt>Discount</dt>
                  <dd>- {formatLkr(selected.discount)}</dd>
                </div>
                <div>
                  <dt>Additional Charges</dt>
                  <dd>+ {formatLkr(selected.additionalCharges)}</dd>
                </div>
                <div className="document-total">
                  <dt>Total</dt>
                  <dd>{formatLkr(selected.total)}</dd>
                </div>
                <div>
                  <dt>Amount Paid</dt>
                  <dd className="paid-copy">{formatLkr(selected.paid)}</dd>
                </div>
                <div className="document-balance">
                  <dt>Balance Due</dt>
                  <dd>{formatLkr(selected.balance)}</dd>
                </div>
              </dl>
            </section>
            <section className="payment-history">
              <h3>Payment History</h3>
              {selected.payments.length ? (
                selected.payments.map((payment) => (
                  <div key={payment.id}>
                    <span>{payment.date}</span>
                    <b>{formatLkr(payment.amount)}</b>
                    <span>{payment.method}</span>
                    <span>{payment.code}</span>
                    <span>{payment.receivedBy || "System"}</span>
                  </div>
                ))
              ) : (
                <p>No payments recorded for this invoice.</p>
              )}
            </section>
            <section className="invoice-signatures">
              <div>
                <span />
                <b>Customer Signature</b>
                <small>Date</small>
              </div>
              <div>
                <span />
                <b>Authorized Signature</b>
                <small>{businessName}</small>
              </div>
            </section>
            <footer className="invoice-document-footer">
              <p>Thank you for choosing {businessName}. We appreciate your business.</p>
              {/*<span>
                Terms: Payment is due by the date shown above. Parts carry the supplier's stated
                warranty.
              </span>*/}
            </footer>
          </article>
        </div>
        {renderPaymentModal()}
      </main>
    );
  }

  /* --------------------------------- List ---------------------------------- */

  return (
    <main className="dashboard repair-page sales-page">
      <div className="repair-header sales-header">
        <div>
          <h2>Sales &amp; Invoices</h2>
          <p>Create invoices, collect payments and monitor outstanding customer balances.</p>
        </div>
        <div>
          <button onClick={() => setMode("direct")}>
            <ShoppingCart size={15} /> Direct Sales Invoice
          </button>
          <button className="new-job-button" onClick={() => setMode("repair")}>
            <Wrench size={15} /> Repair Invoice
          </button>
        </div>
      </div>
      <section className="inventory-summary sales-summary">
        {[
          {
            label: "Invoices",
            value: invoices.length,
            note: formatLkr(totalInvoiced) + " invoiced",
            icon: FileCheck2,
            tone: "blue",
          },
          {
            label: "Paid Invoices",
            value: invoices.filter((item) => item.status === "PAID").length,
            note: formatLkr(invoices.reduce((sum, item) => sum + item.paid, 0)),
            icon: FileCheck2,
            tone: "green",
          },
          {
            label: "Outstanding Invoices",
            value: invoices.filter((item) => item.status === "UNPAID" || item.status === "PARTIAL")
              .length,
            note: "Requires follow-up",
            icon: FileText,
            tone: "red",
          },
          {
            label: "Outstanding Amount",
            value: formatLkr(totalOutstanding),
            note: "Across active invoices",
            icon: WalletCards,
            tone: "orange",
          },
        ].map(({ label, value, note, icon: Icon, tone }) => (
          <article key={label}>
            <span className={tone}>
              <Icon size={19} />
            </span>
            <div>
              <small>{label}</small>
              <strong>{value}</strong>
              <p>{note}</p>
            </div>
          </article>
        ))}
      </section>
      <section className="panel">
        <div className="sales-filters">
          <label className="job-search">
            <Search size={15} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search invoice, customer, phone or job..."
            />
            {search && (
              <button onClick={() => setSearch("")}>
                <X size={13} />
              </button>
            )}
          </label>
          {[
            ["Invoice Type", typeFilter, setTypeFilter, ["All Types", "Repair Invoice", "Direct Sale"]],
            [
              "Payment Status",
              statusFilter,
              setStatusFilter,
              ["All Statuses", "Paid", "Unpaid", "Partially Paid", "Cancelled"],
            ],
            [
              "Date",
              dateFilter,
              setDateFilter,
              ["This Month", "Today", "This Week", "Last Month", "All Time"],
            ],
            [
              "Payment Method",
              methodFilter,
              setMethodFilter,
              ["All Methods", "Cash", "Card", "Bank Transfer", "Cheque", "Other"],
            ],
          ].map(([label, value, setter, options]) => (
            <label key={label as string}>
              <span>{label as string}</span>
              <select
                value={value as string}
                onChange={(event) =>
                  (setter as React.Dispatch<React.SetStateAction<string>>)(event.target.value)
                }
              >
                {(options as string[]).map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
              <ChevronDown size={13} />
            </label>
          ))}
          <button
            className="filter-button"
            title="Reset filters"
            onClick={() => {
              setSearch("");
              setTypeFilter("All Types");
              setStatusFilter("All Statuses");
              setDateFilter("This Month");
              setMethodFilter("All Methods");
            }}
          >
            <Filter size={15} />
          </button>
        </div>
        <div className="repair-table-heading">
          <div>
            <h3>Invoice Register</h3>
            <p>
              Showing {filteredInvoices.length} of {invoices.length} invoices
            </p>
          </div>
          <button onClick={() => void loadInvoices()}>
            <Download size={14} /> Refresh
          </button>
        </div>
        <div className="table-scroll">
          <table className="repair-table sales-table">
            <thead>
              <tr>
                <th>Invoice Number</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Vehicle Reg.</th>
                <th>Type</th>
                <th>Subtotal</th>
                <th>Discount</th>
                <th>Total</th>
                <th>Paid Amount</th>
                <th>Balance</th>
                <th>Payment Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filteredInvoices.map((invoice) => (
                <tr key={invoice.numericId}>
                  <td>
                    <button
                      className="inventory-code"
                      onClick={() => void openInvoiceById(invoice.numericId)}
                    >
                      {invoice.id}
                    </button>
                    {invoice.repairJobCode && <small>{invoice.repairJobCode}</small>}
                  </td>
                  <td>{invoice.date}</td>
                  <td>
                    <b>{invoice.customer}</b>
                    <small>{invoice.phone}</small>
                  </td>
                  <td>
                    {invoice.vehicle ? (
                      <span className="reg-plate">{invoice.vehicle}</span>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td>
                    <span className={`invoice-type ${invoice.type === "Direct Sale" ? "direct" : ""}`}>
                      {invoice.type === "Direct Sale" ? (
                        <ShoppingCart size={12} />
                      ) : (
                        <Wrench size={12} />
                      )}
                      {invoice.type}
                    </span>
                  </td>
                  <td>{formatLkr(invoice.subtotal)}</td>
                  <td>{invoice.discount ? formatLkr(invoice.discount) : "-"}</td>
                  <td>
                    <b>{formatLkr(invoice.total)}</b>
                  </td>
                  <td className="paid-copy">{formatLkr(invoice.paid)}</td>
                  <td>
                    <b className={invoice.balance > 0 ? "balance-copy" : ""}>
                      {formatLkr(invoice.balance)}
                    </b>
                  </td>
                  <td>
                    <PaymentBadge status={invoice.status} label={invoice.statusLabel} />
                  </td>
                  <td className="action-cell">
                    <button
                      className="row-menu"
                      onClick={() =>
                        setActionInvoice(actionInvoice === invoice.numericId ? null : invoice.numericId)
                      }
                    >
                      <MoreHorizontal size={17} />
                    </button>
                    {actionInvoice === invoice.numericId && (
                      <div className="job-actions-menu sales-actions">
                        <button onClick={() => void openInvoiceById(invoice.numericId)}>
                          <Eye size={14} /> View Invoice
                        </button>
                        <button onClick={() => notify(`${invoice.id} sent to printer`)}>
                          <Printer size={14} /> Print
                        </button>
                        <button onClick={() => notify(`${invoice.id} PDF download prepared`)}>
                          <Download size={14} /> Download PDF
                        </button>
                        {invoice.status !== "PAID" && invoice.status !== "CANCELLED" && (
                          <button onClick={() => openPayment(invoice)}>
                            <Banknote size={14} /> Record Payment
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {!filteredInvoices.length && (
                <tr>
                  <td colSpan={12} className="no-jobs">
                    <ReceiptText size={24} />
                    <b>{loaded ? "No invoices found" : "Loading invoices..."}</b>
                    <span>Create a repair invoice or a direct sales invoice to get started.</span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="repair-pagination">
          <span>
            Showing 1-{filteredInvoices.length} of {filteredInvoices.length} invoices
          </span>
          <div>
            <button disabled aria-label="Previous page"><ChevronLeft size={14} /></button>
            <button className="active">1</button>
            <button disabled aria-label="Next page"><ChevronRight size={14} /></button>
          </div>
        </div>
      </section>
      {renderPaymentModal()}
    </main>
  );
}

function FilePlus2Icon() {
  return <FileText size={14} />;
}
