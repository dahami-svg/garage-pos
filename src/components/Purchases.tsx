import { FormEvent, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Banknote,
  Boxes,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  CreditCard,
  Edit3,
  Eye,
  Filter,
  MoreHorizontal,
  PackageCheck,
  Plus,
  Printer,
  Search,
  ShoppingCart,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import {
  apiRequest,
  type PurchaseApi,
  type PurchaseNextCodeApi,
  type PurchasePartApi,
  type SupplierApi,
} from "../lib/api";
import { formatDisplayDate } from "../lib/dateFormat";
import { DateInput } from "./DateInput";

type Status = "Paid" | "Partially Paid" | "Unpaid" | "Draft" | "Received" | "Cancelled";
type PurchaseType = "SUPPLIER" | "DIRECT_BUY";
type Purchase = {
  numericId: string;
  id: string;
  purchaseType: PurchaseType;
  supplierId: string;
  supplier: string;
  phone: string;
  reference: string;
  invoiceNumber: string;
  date: string;
  due: string;
  items: number;
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  status: Status;
  received: boolean;
  notes: string;
  lines: Line[];
};
type Line = {
  partId: string;
  code: string;
  name: string;
  category: string;
  brand: string;
  condition: "Brand New" | "Reconditioned";
  qty: number;
  cost: number;
  selling: number;
  rack: string;
};
type Mode = "list" | "form" | "details";
type SupplierSource = "existing" | "new";
type PartPickerMode = "search" | "new";
type NewSupplierDraft = {
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
};
type NewPartDraft = {
  name: string;
  code: string;
  category: string;
  brand: string;
  condition: Line["condition"];
  qty: number;
  cost: number;
  selling: number;
  rack: string;
  minimumStock: number;
};

const lkr = (n: number) => `LKR ${Math.round(n).toLocaleString("en-LK")}`;

function todayInSriLanka() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function formatDate(value: string) {
  if (!value) return "—";
  return formatDisplayDate(value);
}

function conditionCode(condition: Line["condition"]) {
  return condition === "Reconditioned" ? "RECONDITIONED" : "BRAND_NEW";
}

function blankSupplier(): NewSupplierDraft {
  return { name: "", contactPerson: "", phone: "", email: "", address: "" };
}

function blankPart(): NewPartDraft {
  return {
    name: "",
    code: "",
    category: "",
    brand: "",
    condition: "Brand New",
    qty: 1,
    cost: 0,
    selling: 0,
    rack: "",
    minimumStock: 0,
  };
}

function mapPurchase(row: PurchaseApi): Purchase {
  const paymentStatus = String(row.paymentStatus ?? "").toUpperCase();
  const purchaseStatus = String(row.purchaseStatus ?? "").toUpperCase();
  const status: Status =
    purchaseStatus === "CANCELLED"
      ? "Cancelled"
      : purchaseStatus === "DRAFT"
        ? "Draft"
        : paymentStatus === "PAID"
          ? "Paid"
          : paymentStatus === "PARTIAL"
            ? "Partially Paid"
            : "Unpaid";
  return {
    numericId: row.numericId,
    id: row.id,
    purchaseType: row.purchaseType === "DIRECT_BUY" ? "DIRECT_BUY" : "SUPPLIER",
    supplierId: row.supplierId,
    supplier: row.supplier,
    phone: row.supplierPhone,
    reference: row.reference || row.id,
    invoiceNumber: row.invoiceNumber || "",
    date: row.date,
    due: row.dueDate,
    items: (row.items ?? []).reduce((sum, item) => sum + Number(item.quantity ?? 0), 0),
    subtotal: Number(row.subtotal ?? 0),
    discount: Number(row.discount ?? 0),
    total: Number(row.total ?? 0),
    paid: Number(row.paid ?? 0),
    status,
    received: Boolean(row.received),
    notes: row.notes ?? "",
    lines: (row.items ?? []).map((item) => ({
      partId: item.partId,
      code: item.code,
      name: item.name,
      category: item.category,
      brand: item.brand ?? "",
      condition: item.condition === "RECONDITIONED" ? "Reconditioned" : "Brand New",
      qty: Number(item.quantity ?? 0),
      cost: Number(item.unitCost ?? 0),
      selling: Number(item.sellingPrice ?? 0),
      rack: item.rackNumber ?? "",
    })),
  };
}

function dateMatchesFilter(value: string, filter: string) {
  if (!value) return filter === "This Month";
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1, day));
  const today = todayInSriLanka();
  const [ty, tm, td] = today.split("-").map(Number);
  const todayDate = new Date(Date.UTC(ty, tm - 1, td));
  if (filter === "Today") return value.slice(0, 10) === today;
  if (filter === "This Week") {
    const diff = (todayDate.getTime() - target.getTime()) / 86_400_000;
    return diff >= 0 && diff < 7;
  }
  if (filter === "Last Month") {
    const lastMonth = new Date(Date.UTC(ty, tm - 2, 1));
    return (
      target.getUTCFullYear() === lastMonth.getUTCFullYear() &&
      target.getUTCMonth() === lastMonth.getUTCMonth()
    );
  }
  return target.getUTCFullYear() === ty && target.getUTCMonth() === tm - 1;
}

export default function Purchases({ notify }: { notify: (m: string) => void }) {
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierApi[]>([]);
  const [catalog, setCatalog] = useState<PurchasePartApi[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [supplierLoadError, setSupplierLoadError] = useState("");
  const [savingSupplier, setSavingSupplier] = useState(false);
  const [partLoadError, setPartLoadError] = useState("");
  const [mode, setMode] = useState<Mode>("list");
  const [selectedId, setSelectedId] = useState("");
  const [search, setSearch] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("All Suppliers");
  const [date, setDate] = useState("This Month");
  const [menu, setMenu] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [formPurchaseType, setFormPurchaseType] = useState<PurchaseType>("SUPPLIER");
  const [formSupplierId, setFormSupplierId] = useState("");
  const [supplierSource, setSupplierSource] = useState<SupplierSource>("existing");
  const [newSupplier, setNewSupplier] = useState<NewSupplierDraft>(blankSupplier());
  const [formReference, setFormReference] = useState("");
  const [formInvoice, setFormInvoice] = useState("");
  const [formDate, setFormDate] = useState(todayInSriLanka());
  const [formDueDate, setFormDueDate] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [discount, setDiscount] = useState(0);
  const [paid, setPaid] = useState(0);
  const [notes, setNotes] = useState("");
  const [partSearch, setPartSearch] = useState("");
  const [partPickerOpen, setPartPickerOpen] = useState(false);
  const [partMode, setPartMode] = useState<PartPickerMode>("search");
  const [newPart, setNewPart] = useState<NewPartDraft>(blankPart());
  const [creatingPart, setCreatingPart] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmReceive, setConfirmReceive] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);

  const selected = purchases.find((x) => x.numericId === selectedId) ?? purchases[0] ?? null;
  const subtotal = lines.reduce((s, x) => s + x.qty * x.cost, 0);
  const total = Math.max(0, subtotal - discount);
  const balance = Math.max(0, total - paid);

  const partResults = useMemo(() => {
    const term = partSearch.trim().toLowerCase();
    if (!term) return catalog.slice(0, 10);
    return catalog
      .filter((part) =>
        `${part.name} ${part.code} ${part.brand} ${part.category}`.toLowerCase().includes(term),
      )
      .slice(0, 12);
  }, [catalog, partSearch]);

  const filtered = useMemo(
    () =>
      purchases.filter(
        (x) =>
          [x.id, x.supplier, x.reference, x.invoiceNumber].some((v) =>
            String(v ?? "").toLowerCase().includes(search.toLowerCase()),
          ) &&
          (supplierFilter === "All Suppliers" || x.supplier === supplierFilter) &&
          dateMatchesFilter(x.date, date),
      ),
    [purchases, search, supplierFilter, date],
  );

  async function loadPurchases(preferredId?: string) {
    try {
      const res = await apiRequest<{ data: PurchaseApi[] }>("/purchases");
      const rows = (res.data ?? []).map(mapPurchase);
      setPurchases((current) => {
        // Keep an optimistically-saved row if the refreshed list doesn't
        // include it yet (avoids bouncing the user back to the list on Vercel).
        if (preferredId && !rows.some((row) => row.numericId === preferredId)) {
          const optimistic = current.find((row) => row.numericId === preferredId);
          if (optimistic) return [optimistic, ...rows];
        }
        return rows;
      });
      setSelectedId((current) => {
        if (preferredId) {
          const exists =
            rows.some((row) => row.numericId === preferredId) || current === preferredId;
          if (exists) return preferredId;
        }
        if (current && rows.some((row) => row.numericId === current)) return current;
        return rows[0]?.numericId ?? preferredId ?? "";
      });
      setLoadError("");
    } catch (error) {
      setLoadError((error as Error).message);
    }
  }

  async function loadSuppliers() {
    try {
      const res = await apiRequest<{ data: SupplierApi[] }>("/purchases/suppliers");
      setSuppliers(res.data ?? []);
      setSupplierLoadError("");
    } catch (error) {
      setSupplierLoadError((error as Error).message);
    }
  }

  async function loadParts() {
    try {
      const res = await apiRequest<{ data: PurchasePartApi[] }>("/purchases/parts");
      setCatalog(res.data ?? []);
      setPartLoadError("");
    } catch (error) {
      setPartLoadError((error as Error).message);
    }
  }

  async function loadNextReference() {
    try {
      const res = await apiRequest<{ data: PurchaseNextCodeApi }>("/purchases/next-code");
      setFormReference(res.data.purchaseCode);
      setFormInvoice(res.data.invoiceNumber);
    } catch {
      /* reference preview is optional; the backend generates it on save */
    }
  }

  /** Creates the supplier draft and selects it, so the DB is updated immediately. */
  async function createSupplierFromDraft() {
    const name = newSupplier.name.trim();
    const phone = newSupplier.phone.trim();
    if (!name) throw new Error("Enter the new supplier's name");
    if (!phone) throw new Error("Enter the new supplier's phone number");

    const res = await apiRequest<{ data: SupplierApi }>("/purchases/suppliers", {
      method: "POST",
      body: {
        name,
        contactPerson: newSupplier.contactPerson.trim(),
        phone,
        email: newSupplier.email.trim(),
        address: newSupplier.address.trim(),
      },
    });
    await loadSuppliers();
    setFormSupplierId(res.data.id);
    setSupplierSource("existing");
    setNewSupplier(blankSupplier());
    notify(`Supplier ${res.data.name} added and selected`);
    return res.data.id;
  }

  async function saveNewSupplier() {
    if (savingSupplier) return;
    setSavingSupplier(true);
    try {
      await createSupplierFromDraft();
    } catch (error) {
      notify((error as Error).message);
    } finally {
      setSavingSupplier(false);
    }
  }

  useEffect(() => {
    setLoading(true);
    void Promise.all([loadPurchases(), loadSuppliers(), loadParts()]).finally(() =>
      setLoading(false),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function openDetails(purchase: Purchase) {
    setSelectedId(purchase.numericId);
    setMenu(null);
    setMode("details");
    window.scrollTo(0, 0);
  }

  function openForm(purchase?: Purchase, purchaseType: PurchaseType = "SUPPLIER") {
    setMenu(null);
    setPartSearch("");
    setPartPickerOpen(false);
    setPartMode("search");
    setNewPart(blankPart());
    setNewSupplier(blankSupplier());
    // Refresh reference data so suppliers/parts added elsewhere appear here.
    void loadSuppliers();
    void loadParts();
    if (purchase) {
      setEditingId(purchase.numericId);
      setSelectedId(purchase.numericId);
      setFormPurchaseType(purchase.purchaseType);
      setFormSupplierId(purchase.supplierId);
      setSupplierSource("existing");
      setFormReference(purchase.reference);
      setFormInvoice(purchase.invoiceNumber);
      setFormDate(purchase.date || todayInSriLanka());
      setFormDueDate(purchase.due || "");
      setLines(purchase.lines.map((line) => ({ ...line })));
      setDiscount(purchase.discount);
      setPaid(purchase.paid);
      setNotes(purchase.notes);
    } else {
      setEditingId(null);
      setFormPurchaseType(purchaseType);
      setFormSupplierId(suppliers[0]?.id ?? "");
      setSupplierSource(suppliers.length ? "existing" : "new");
      setFormReference("");
      setFormInvoice("");
      setFormDate(todayInSriLanka());
      setFormDueDate("");
      setLines([]);
      setDiscount(0);
      setPaid(0);
      setNotes("");
      void loadNextReference();
    }
    setMode("form");
    window.scrollTo(0, 0);
  }

  function addPart(part: PurchasePartApi) {
    const condition: Line["condition"] =
      part.condition === "RECONDITIONED" ? "Reconditioned" : "Brand New";
    setLines((current) => {
      const index = current.findIndex(
        (line) => line.partId === part.numericId && line.condition === condition,
      );
      if (index >= 0) {
        return current.map((line, i) =>
          i === index ? { ...line, qty: line.qty + 1 } : line,
        );
      }
      return [
        ...current,
        {
          partId: part.numericId,
          code: part.code,
          name: part.name,
          category: part.category,
          brand: part.brand,
          condition,
          qty: 1,
          cost: Number(part.purchasePrice ?? 0),
          selling: Number(part.sellingPrice ?? 0),
          rack: condition === "Reconditioned" ? part.reconRack ?? "" : part.newRack ?? "",
        },
      ];
    });
    setPartSearch("");
    setPartPickerOpen(false);
  }

  async function addNewPart() {
    if (creatingPart) return;
    if (!newPart.name.trim()) {
      notify("Part name is required");
      return;
    }
    if (!Number.isInteger(newPart.qty) || newPart.qty <= 0) {
      notify("Quantity must be a positive whole number");
      return;
    }
    if (!Number.isFinite(newPart.cost) || newPart.cost < 0) {
      notify("Unit cost cannot be negative");
      return;
    }
    if (!Number.isFinite(newPart.selling) || newPart.selling < 0) {
      notify("Selling price cannot be negative");
      return;
    }

    setCreatingPart(true);
    try {
      const res = await apiRequest<{ data: PurchasePartApi }>("/purchases/parts", {
        method: "POST",
        body: {
          name: newPart.name.trim(),
          code: newPart.code.trim() || undefined,
          category: newPart.category.trim(),
          brand: newPart.brand.trim(),
          purchasePrice: newPart.cost,
          sellingPrice: newPart.selling,
          minimumStock: Math.max(0, Math.trunc(newPart.minimumStock || 0)),
          condition: conditionCode(newPart.condition),
          rackNo: newPart.rack.trim() || undefined,
          supplierId: formSupplierId || undefined,
        },
      });
      const created = res.data;
      setCatalog((current) =>
        [...current, created].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setLines((current) => [
        ...current,
        {
          partId: created.numericId,
          code: created.code,
          name: created.name,
          category: created.category,
          brand: created.brand,
          condition: newPart.condition,
          qty: newPart.qty,
          cost: newPart.cost,
          selling: newPart.selling,
          rack: newPart.rack.trim(),
        },
      ]);
      notify(`${created.code} created and added to the purchase`);
      setNewPart(blankPart());
      setPartMode("search");
      setPartPickerOpen(false);
    } catch (error) {
      notify((error as Error).message);
    } finally {
      setCreatingPart(false);
    }
  }

  function updateLine(index: number, patch: Partial<Line>) {
    setLines((current) => current.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  }

  function removeLine(index: number) {
    setLines((current) => current.filter((_, i) => i !== index));
  }

  async function savePurchase(receiveNow: boolean) {
    if (submitting) return;
    if (formPurchaseType !== "DIRECT_BUY") {
      if (supplierSource === "existing" && !formSupplierId) {
        notify("Please select a supplier");
        return;
      }
      if (supplierSource === "new" && !newSupplier.name.trim()) {
        notify("Enter the new supplier's name");
        return;
      }
      if (supplierSource === "new" && !newSupplier.phone.trim()) {
        notify("Enter the new supplier's phone number");
        return;
      }
    }
    if (!formDate) {
      notify("Purchase date is required");
      return;
    }
    if (lines.length === 0) {
      notify("Add at least one spare part");
      return;
    }
    if (lines.some((line) => !Number.isInteger(line.qty) || line.qty <= 0)) {
      notify("Quantity must be a positive whole number");
      return;
    }
    if (lines.some((line) => !Number.isFinite(line.cost) || line.cost < 0)) {
      notify("Unit cost cannot be negative");
      return;
    }

    setSubmitting(true);
    try {
      let supplierId = formSupplierId;
      if (formPurchaseType !== "DIRECT_BUY" && supplierSource === "new") {
        setSavingSupplier(true);
        try {
          supplierId = await createSupplierFromDraft();
        } finally {
          setSavingSupplier(false);
        }
      }

      const payload = {
        purchaseType: formPurchaseType,
        ...(formPurchaseType === "DIRECT_BUY" ? {} : { supplierId }),
        date: formDate,
        dueDate: formDueDate || undefined,
        discount,
        paidAmount: Math.min(total, Math.max(0, paid)),
        notes,
        receiveNow,
        status: receiveNow ? "RECEIVED" : "DRAFT",
        items: lines.map((line) => ({
          partId: line.partId,
          condition: conditionCode(line.condition),
          quantity: line.qty,
          unitCost: line.cost,
          sellingPrice: line.selling,
          rackNumber: line.rack.trim() || undefined,
        })),
      };
      const res = editingId
        ? await apiRequest<{ data: PurchaseApi }>(`/purchases/${editingId}`, {
          method: "PATCH",
          body: payload,
        })
        : await apiRequest<{ data: PurchaseApi }>("/purchases", { method: "POST", body: payload });
      const saved = mapPurchase(res.data);
      // Show the saved purchase immediately; do not depend on a follow-up list
      // fetch (which can fail on Vercel) or the user gets bounced to the list.
      setPurchases((current) => {
        const index = current.findIndex((row) => row.numericId === saved.numericId);
        if (index === -1) return [saved, ...current];
        return current.map((row) => (row.numericId === saved.numericId ? saved : row));
      });
      setSelectedId(saved.numericId);
      setMode("details");
      void loadPurchases(saved.numericId);
      notify(
        editingId
          ? `${saved.id} updated successfully`
          : receiveNow
            ? `${saved.id} saved, received and inventory stock increased`
            : `${saved.id} saved as pending receive`,
      );
    } catch (error) {
      notify((error as Error).message || "Unable to save purchase.");
    } finally {
      setSubmitting(false);
    }
  }

  async function receive() {
    if (!selected || submitting) return;
    setSubmitting(true);
    try {
      const res = await apiRequest<{ data: PurchaseApi; message?: string }>(
        `/purchases/${selected.numericId}/receive`,
        { method: "POST" },
      );
      const saved = mapPurchase(res.data);
      setPurchases((current) =>
        current.map((row) => (row.numericId === saved.numericId ? saved : row)),
      );
      setSelectedId(saved.numericId);
      void loadPurchases(saved.numericId);
      notify(res.message ?? "Purchase received and inventory updated");
    } catch (error) {
      notify((error as Error).message);
    } finally {
      setSubmitting(false);
      setConfirmReceive(false);
    }
  }

  async function recordPayment(amount: number, method: string, reference: string) {
    if (!selected || submitting) return;
    const outstanding = selected.total - selected.paid;
    if (!Number.isFinite(amount) || amount <= 0) {
      notify("Payment amount must be greater than zero");
      return;
    }
    if (amount > outstanding + 0.001) {
      notify(`Payment must not exceed the outstanding balance of ${lkr(outstanding)}`);
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ data: PurchaseApi }>(
        `/purchases/${selected.numericId}/payments`,
        { method: "POST", body: { amount, method, reference } },
      );
      const saved = mapPurchase(res.data);
      setPurchases((current) =>
        current.map((row) => (row.numericId === saved.numericId ? saved : row)),
      );
      setSelectedId(saved.numericId);
      void loadPurchases(saved.numericId);
      notify(`${lkr(amount)} supplier payment recorded`);
      setPaymentOpen(false);
    } catch (error) {
      notify((error as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  if (mode === "form")
    return (
      <main className="dashboard repair-page finance-page">
        <div className="repair-subheader">
          <button
            className="back-button"
            onClick={() => setMode(editingId && selected ? "details" : "list")}
          >
            <ArrowLeft size={17} />
          </button>
          <div>
            <span>
              Purchases / {editingId ? selected?.id ?? "Purchase" : formPurchaseType === "DIRECT_BUY" ? "New Direct Buy" : "New Purchase"}
            </span>
            <h2>
              {editingId
                ? "Edit Purchase"
                : formPurchaseType === "DIRECT_BUY"
                  ? "Create Direct Buy"
                  : "Create Purchase"}
            </h2>
            <p>
              {formPurchaseType === "DIRECT_BUY"
                ? "Record parts bought directly from a shop, including cost, payment and receiving details."
                : "Record supplier items, costs, payment and receiving details."}
            </p>
          </div>
          <span className="draft-indicator">
            {formPurchaseType === "DIRECT_BUY" ? "Direct Buy" : "Supplier Purchase"} ·{" "}
            {editingId ? selected?.id ?? "Purchase" : formReference || "Auto-generated"} ·{" "}
            {editingId ? selected?.status ?? "Draft" : "Draft"}
          </span>
        </div>
        <form
          id="purchase-form"
          className="finance-form"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            void savePurchase(false);
          }}
        >
          <div>
            <section className="form-card">
              <div className="form-card-title">
                <span>
                  <Truck size={19} />
                </span>
                <div>
                  <h3>{formPurchaseType === "DIRECT_BUY" ? "Direct Buy Reference" : "Supplier & Reference"}</h3>
                  <p>
                    {formPurchaseType === "DIRECT_BUY"
                      ? "Record parts bought directly from a shop. No supplier selection needed."
                      : "Purchase source and invoice dates."}
                  </p>
                </div>
              </div>
              <div className="form-grid form-grid-3">
                <div className="job-field">
                  <span>Purchase Type</span>
                  <div className="segmented-toggle">
                    <button
                      type="button"
                      className={formPurchaseType === "SUPPLIER" ? "active" : ""}
                      onClick={() => setFormPurchaseType("SUPPLIER")}
                      disabled={!!editingId}
                      title={editingId ? "Purchase type cannot be changed when editing" : undefined}
                    >
                      Supplier Purchase
                    </button>
                    <button
                      type="button"
                      className={formPurchaseType === "DIRECT_BUY" ? "active" : ""}
                      onClick={() => setFormPurchaseType("DIRECT_BUY")}
                      disabled={!!editingId}
                      title={editingId ? "Purchase type cannot be changed when editing" : undefined}
                    >
                      Direct Buy
                    </button>
                  </div>
                </div>
                {formPurchaseType !== "DIRECT_BUY" && (
                  <>
                    <div className="job-field">
                      <span>
                        Supplier Type <em>*</em>
                      </span>
                      <div className="segmented-toggle">
                        <button
                          type="button"
                          className={supplierSource === "existing" ? "active" : ""}
                          onClick={() => setSupplierSource("existing")}
                        >
                          Existing Supplier
                        </button>
                        <button
                          type="button"
                          className={supplierSource === "new" ? "active" : ""}
                          onClick={() => setSupplierSource("new")}
                        >
                          New Supplier
                        </button>
                      </div>
                    </div>
                    {supplierSource === "existing" ? (
                      <Field label="Supplier" required>
                        <span className="job-select-wrap">
                          <select
                            value={formSupplierId}
                            onChange={(event) => setFormSupplierId(event.target.value)}
                          >
                            <option value="">
                              {suppliers.length ? "Select supplier" : "No suppliers yet — use New Supplier"}
                            </option>
                            {suppliers.map((supplier) => (
                              <option key={supplier.id} value={supplier.id}>
                                {supplier.name}
                              </option>
                            ))}
                          </select>
                          <ChevronDown size={14} />
                        </span>
                      </Field>
                    ) : (
                      <Field label="Supplier Name" required>
                        <input
                          value={newSupplier.name}
                          onChange={(event) =>
                            setNewSupplier((current) => ({ ...current, name: event.target.value }))
                          }
                          placeholder="Registered supplier or company name"
                        />
                      </Field>
                    )}
                    {supplierSource === "new" && (
                      <>
                        <Field label="Contact Person">
                          <input
                            value={newSupplier.contactPerson}
                            onChange={(event) =>
                              setNewSupplier((current) => ({
                                ...current,
                                contactPerson: event.target.value,
                              }))
                            }
                            placeholder="Primary contact"
                          />
                        </Field>
                        <Field label="Phone Number" required>
                          <input
                            value={newSupplier.phone}
                            onChange={(event) =>
                              setNewSupplier((current) => ({ ...current, phone: event.target.value }))
                            }
                            placeholder="011 234 5678"
                          />
                        </Field>
                        <Field label="Email">
                          <input
                            type="email"
                            value={newSupplier.email}
                            onChange={(event) =>
                              setNewSupplier((current) => ({ ...current, email: event.target.value }))
                            }
                            placeholder="supplier@example.com"
                          />
                        </Field>
                        <Field label="Address" wide>
                          <input
                            value={newSupplier.address}
                            onChange={(event) =>
                              setNewSupplier((current) => ({ ...current, address: event.target.value }))
                            }
                            placeholder="Street, city and district"
                          />
                        </Field>
                        <div className="supplier-new-actions">
                          <button
                            type="button"
                            disabled={savingSupplier}
                            onClick={() => void saveNewSupplier()}
                          >
                            <Plus size={14} />
                            {savingSupplier ? "Adding supplier…" : "Add Supplier Now"}
                          </button>
                          <small>
                            This saves the supplier to the database immediately. If you skip it, the
                            supplier is still created when you save the purchase.
                          </small>
                        </div>
                      </>
                    )}
                    {supplierSource === "existing" && supplierLoadError && (
                      <div className="supplier-load-error">
                        <span>Supplier list could not load: {supplierLoadError}</span>
                        <button type="button" onClick={() => void loadSuppliers()}>
                          Retry
                        </button>
                      </div>
                    )}
                    {supplierSource === "existing" && !supplierLoadError && suppliers.length === 0 && (
                      <div className="supplier-load-error">
                        <span>No suppliers in the database yet. Switch to “New Supplier” to add one.</span>
                      </div>
                    )}
                  </>
                )}
                <Field label="Purchase Reference">
                  <input
                    readOnly
                    value={editingId ? selected?.id ?? "" : formReference || "Auto-generated"}
                    placeholder="Auto-generated"
                  />
                </Field>
                <Field label="Invoice Number">
                  <input
                    readOnly
                    value={
                      editingId
                        ? selected?.invoiceNumber || "—"
                        : formInvoice || "Auto-generated"
                    }
                    placeholder="Auto-generated"
                  />
                </Field>
                <Field label="Purchase Date" required>
                  <DateInput required value={formDate} onChange={setFormDate} />
                </Field>
                <Field label="Due Date">
                  <DateInput value={formDueDate} onChange={setFormDueDate} />
                </Field>
              </div>
            </section>
            <section className="form-card purchase-items">
              <div className="form-card-title">
                <span>
                  <Boxes size={19} />
                </span>
                <div>
                  <h3>Purchased Spare Parts</h3>
                  <p>
                    Add existing inventory parts or create a new spare part; stock changes only
                    when received.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPartSearch("");
                    setPartMode("search");
                    setPartPickerOpen((open) => !open);
                  }}
                >
                  <Plus size={14} /> Add Part
                </button>
              </div>
              {partPickerOpen && (
                <div className="purchase-part-search">
                  <div className="purchase-part-tabs">
                    <button
                      type="button"
                      className={partMode === "search" ? "active" : ""}
                      onClick={() => setPartMode("search")}
                    >
                      <Search size={13} /> Existing Part
                    </button>
                    <button
                      type="button"
                      className={partMode === "new" ? "active" : ""}
                      onClick={() => setPartMode("new")}
                    >
                      <Plus size={13} /> New Part
                    </button>
                  </div>
                  {partMode === "search" ? (
                    <>
                      <label className="job-search">
                        <Search size={15} />
                        <input
                          autoFocus
                          value={partSearch}
                          onChange={(event) => setPartSearch(event.target.value)}
                          placeholder="Search spare parts by name, code or brand..."
                        />
                        {partSearch && (
                          <button type="button" onClick={() => setPartSearch("")}>
                            <X size={13} />
                          </button>
                        )}
                      </label>
                      <div className="purchase-part-results">
                        {partResults.length === 0 ? (
                          <div className="purchase-part-empty">
                            {partLoadError ? (
                              <>
                                <span>Unable to load inventory parts: {partLoadError}</span>
                                <button type="button" onClick={() => void loadParts()}>
                                  Retry
                                </button>
                              </>
                            ) : catalog.length === 0 ? (
                              "No spare parts in inventory yet. Use “New Part” to create the first one."
                            ) : (
                              "No matching spare parts. Try another search or create a new part."
                            )}
                          </div>
                        ) : (
                          partResults.map((part) => (
                            <button
                              key={part.numericId}
                              type="button"
                              onClick={() => addPart(part)}
                            >
                              <span className="purchase-part-main">
                                <b>{part.name}</b>
                                <small>
                                  {part.code} · {part.brand || part.category || "Spare part"}
                                </small>
                              </span>
                              <span className="purchase-part-stock">
                                New {part.newQty} · Recon {part.reconQty}
                              </span>
                              <span className="purchase-part-price">
                                {lkr(part.purchasePrice)}
                              </span>
                            </button>
                          ))
                        )}
                        <div className="purchase-part-create">
                          <button type="button" onClick={() => setPartMode("new")}>
                            <Plus size={13} /> Add a new spare part
                          </button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="purchase-new-part">
                      <div className="form-grid form-grid-3">
                        <Field label="Part Name" required>
                          <input
                            autoFocus
                            value={newPart.name}
                            onChange={(event) =>
                              setNewPart((current) => ({ ...current, name: event.target.value }))
                            }
                            placeholder="e.g. Front brake pad set"
                          />
                        </Field>
                        <Field label="Part Code">
                          <input
                            value={newPart.code}
                            onChange={(event) =>
                              setNewPart((current) => ({ ...current, code: event.target.value }))
                            }
                            placeholder="Auto-generated"
                          />
                        </Field>
                        <Field label="Category">
                          <input
                            value={newPart.category}
                            onChange={(event) =>
                              setNewPart((current) => ({ ...current, category: event.target.value }))
                            }
                            placeholder="e.g. Brakes"
                          />
                        </Field>
                        <Field label="Brand">
                          <input
                            value={newPart.brand}
                            onChange={(event) =>
                              setNewPart((current) => ({ ...current, brand: event.target.value }))
                            }
                            placeholder="e.g. Toyota Genuine"
                          />
                        </Field>
                        <Field label="Condition">
                          <span className="job-select-wrap">
                            <select
                              value={newPart.condition}
                              onChange={(event) =>
                                setNewPart((current) => ({
                                  ...current,
                                  condition: event.target.value as Line["condition"],
                                }))
                              }
                            >
                              <option>Brand New</option>
                              <option>Reconditioned</option>
                            </select>
                            <ChevronDown size={14} />
                          </span>
                        </Field>
                        <Field label="Quantity" required>
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={newPart.qty}
                            onChange={(event) =>
                              setNewPart((current) => ({
                                ...current,
                                qty: Number(event.target.value),
                              }))
                            }
                          />
                        </Field>
                        <Field label="Unit Cost (LKR)" required>
                          <input
                            type="number"
                            min="0"
                            value={newPart.cost}
                            onChange={(event) =>
                              setNewPart((current) => ({
                                ...current,
                                cost: Number(event.target.value),
                              }))
                            }
                          />
                        </Field>
                        <Field label="Selling Price (LKR)">
                          <input
                            type="number"
                            min="0"
                            value={newPart.selling}
                            onChange={(event) =>
                              setNewPart((current) => ({
                                ...current,
                                selling: Number(event.target.value),
                              }))
                            }
                          />
                        </Field>
                        <Field label="Rack">
                          <input
                            value={newPart.rack}
                            onChange={(event) =>
                              setNewPart((current) => ({ ...current, rack: event.target.value }))
                            }
                            placeholder="e.g. A-01"
                          />
                        </Field>
                        <Field label="Minimum Stock">
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={newPart.minimumStock}
                            onChange={(event) =>
                              setNewPart((current) => ({
                                ...current,
                                minimumStock: Number(event.target.value),
                              }))
                            }
                          />
                        </Field>
                      </div>
                      <p className="purchase-new-part-hint">
                        The part is added to inventory with zero stock. Stock increases only when
                        this purchase is received.
                      </p>
                      <div className="purchase-new-part-actions">
                        <button
                          type="button"
                          onClick={() => {
                            setNewPart(blankPart());
                            setPartMode("search");
                          }}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="primary-action"
                          disabled={creatingPart}
                          onClick={() => void addNewPart()}
                        >
                          <Plus size={14} /> {creatingPart ? "Creating…" : "Create & Add Part"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
              <div className="table-scroll">
                <table className="invoice-lines-table purchase-lines">
                  <thead>
                    <tr>
                      <th>Part / Code</th>
                      <th>Category</th>
                      <th>Condition</th>
                      <th>Quantity</th>
                      <th>Unit Cost</th>
                      <th>Rack</th>
                      <th>Line Total</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((line, i) => (
                      <tr key={`${line.partId}-${line.condition}-${i}`}>
                        <td>
                          <b>{line.name}</b>
                          <small>
                            {line.code}
                            {line.brand ? ` · ${line.brand}` : ""}
                          </small>
                        </td>
                        <td>{line.category || "—"}</td>
                        <td>
                          <select
                            value={line.condition}
                            onChange={(event) =>
                              updateLine(i, {
                                condition: event.target.value as Line["condition"],
                              })
                            }
                          >
                            <option>Brand New</option>
                            <option>Reconditioned</option>
                          </select>
                        </td>
                        <td>
                          <input
                            className="quantity-input"
                            type="number"
                            min="1"
                            step="1"
                            value={line.qty}
                            onChange={(event) =>
                              updateLine(i, { qty: Number(event.target.value) })
                            }
                          />
                        </td>
                        <td>
                          <div className="price-input">
                            <span>LKR</span>
                            <input
                              type="number"
                              min="0"
                              value={line.cost}
                              onChange={(event) =>
                                updateLine(i, { cost: Number(event.target.value) })
                              }
                            />
                          </div>
                        </td>
                        <td>
                          <input
                            value={line.rack}
                            placeholder="Rack"
                            onChange={(event) => updateLine(i, { rack: event.target.value })}
                          />
                        </td>
                        <td>
                          <b>{lkr(line.qty * line.cost)}</b>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="remove-line"
                            onClick={() => removeLine(i)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {lines.length === 0 && (
                      <tr>
                        <td colSpan={8} className="no-jobs">
                          <Boxes size={22} />
                          <b>No spare parts added</b>
                          <span>
                            Use “Add Part” to pick an inventory part or create a brand new one.
                          </span>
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
                  <CreditCard size={19} />
                </span>
                <div>
                  <h3>Payment & Notes</h3>
                  <p>Record an initial full or partial supplier payment.</p>
                </div>
              </div>
              <div className="form-grid form-grid-3">
                <Field label="Discount (LKR)">
                  <input
                    type="number"
                    min="0"
                    value={discount}
                    onChange={(event) => setDiscount(Number(event.target.value))}
                  />
                </Field>
                <Field label="Payment Amount (LKR)">
                  <input
                    type="number"
                    min="0"
                    max={total}
                    value={paid}
                    onChange={(event) =>
                      setPaid(Math.min(total, Math.max(0, Number(event.target.value))))
                    }
                  />
                </Field>
                <Field label="Balance">
                  <input disabled value={lkr(balance)} />
                </Field>
                <Field label="Notes" wide>
                  <textarea
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Delivery, warranty and payment notes..."
                  />
                </Field>
              </div>
            </section>
          </div>
          <aside className="invoice-summary-aside">
            <article className="detail-card">
              <div className="detail-card-title">
                <h3>Purchase Summary</h3>
              </div>
              <div className="invoice-calculation">
                <div>
                  <span>Items</span>
                  <b>{lines.reduce((s, x) => s + x.qty, 0)} units</b>
                </div>
                <div>
                  <span>Subtotal</span>
                  <b>{lkr(subtotal)}</b>
                </div>
                <div>
                  <span>Discount</span>
                  <b className="discount-copy">− {lkr(discount)}</b>
                </div>
                <div className="grand-total">
                  <span>Total Purchase</span>
                  <strong>{lkr(total)}</strong>
                </div>
                <div>
                  <span>Payment</span>
                  <b className="paid-copy">{lkr(paid)}</b>
                </div>
                <div>
                  <span>Balance</span>
                  <b className="balance-copy">{lkr(balance)}</b>
                </div>
              </div>
            </article>
            <div className="stock-deduction-note purchase-stock-note">
              <PackageCheck size={17} />
              <div>
                <b>Stock receiving</b>
                <p>
                  Selecting parts never changes stock. “Save &amp; Receive to Inventory” adds the
                  quantities by condition; “Save (Pending Receive)” keeps the purchase without
                  changing stock.
                </p>
              </div>
            </div>
          </aside>
        </form>
        <div className="form-actions">
          <button
            type="button"
            disabled={submitting}
            onClick={() => setMode(editingId && selected ? "details" : "list")}
          >
            Cancel
          </button>
          <button type="button" disabled={submitting} onClick={() => void savePurchase(false)}>
            {submitting ? "Saving…" : "Save (Pending Receive)"}
          </button>
          <button
            className="primary-action"
            type="button"
            disabled={submitting}
            onClick={() => void savePurchase(true)}
          >
            <PackageCheck size={15} /> {submitting ? "Saving…" : "Save & Receive to Inventory"}
          </button>
        </div>
      </main>
    );

  if (mode === "details") {
    if (!selected) {
      return (
        <main className="dashboard repair-page finance-page">
          <div className="repair-subheader">
            <button className="back-button" onClick={() => setMode("list")}>
              <ArrowLeft size={17} />
            </button>
            <div>
              <span>Purchases</span>
              <h2>Purchase details unavailable</h2>
              <p>{loadError || "The saved purchase could not be loaded. Go back to Purchase Management and open it from the list."}</p>
            </div>
          </div>
        </main>
      );
    }
    return (
      <main className="dashboard repair-page finance-page">
        <div className="repair-subheader detail-header">
          <button className="back-button" onClick={() => setMode("list")}>
            <ArrowLeft size={17} />
          </button>
          <div>
            <span>Purchases / {selected.id}</span>
            <h2>
              {selected.id}{" "}
              {selected.purchaseType === "DIRECT_BUY" && (
                <span className="payment-status draft" style={{ marginRight: 6 }}>
                  <i />
                  Direct Buy
                </span>
              )}
              <PurchaseStatus status={selected.status} />
            </h2>
            <p>
              {selected.supplier} · Reference {selected.reference} · Invoice{" "}
              {selected.invoiceNumber || "—"}
            </p>
          </div>
          <div className="detail-actions">
            <button onClick={() => notify("Purchase sent to printer")}>
              <Printer size={15} /> Print
            </button>
            <button onClick={() => openForm(selected)}>
              <Edit3 size={15} /> Edit
            </button>
            {selected.status !== "Cancelled" && selected.total > selected.paid && (
              <button className="primary-action" onClick={() => setPaymentOpen(true)}>
                <Banknote size={15} /> Record Payment
              </button>
            )}
          </div>
        </div>
        <section className="purchase-detail-grid">
          <div>
            <article className="detail-card">
              <div className="detail-card-title">
                <div>
                  <h3>Purchase Items</h3>
                  <p>Parts received from {selected.supplier}</p>
                </div>
              </div>
              <table className="customer-history-table">
                <thead>
                  <tr>
                    <th>Part</th>
                    <th>Code</th>
                    <th>Category</th>
                    <th>Condition</th>
                    <th>Qty.</th>
                    <th>Unit Cost</th>
                    <th>Rack</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.lines.map((line, i) => (
                    <tr key={`${line.partId}-${line.condition}-${i}`}>
                      <td>
                        <b>{line.name}</b>
                        {line.brand && <small>{line.brand}</small>}
                      </td>
                      <td>
                        <button className="inventory-code">{line.code}</button>
                      </td>
                      <td>{line.category || "—"}</td>
                      <td>
                        <span
                          className={`condition-badge ${line.condition === "Brand New" ? "new" : "recon"
                            }`}
                        >
                          {line.condition}
                        </span>
                      </td>
                      <td>{line.qty}</td>
                      <td>{lkr(line.cost)}</td>
                      <td>{line.rack || "—"}</td>
                      <td>
                        <b>{lkr(line.qty * line.cost)}</b>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </article>
            <article className="detail-card finance-notes">
              <div className="detail-card-title">
                <h3>Purchase Notes</h3>
              </div>
              <p>{selected.notes || "No notes recorded for this purchase."}</p>
            </article>
          </div>
          <aside>
            <article className="detail-card">
              <div className="detail-card-title">
                <h3>{selected.purchaseType === "DIRECT_BUY" ? "Source" : "Supplier"}</h3>
              </div>
              <div className="purchase-supplier">
                <span>
                  <Truck size={22} />
                </span>
                <b>{selected.purchaseType === "DIRECT_BUY" ? "Direct Buy (Shop)" : selected.supplier}</b>
                <small>
                  {selected.purchaseType === "DIRECT_BUY"
                    ? "Bought directly from a shop (no supplier record required)"
                    : selected.phone || "No phone recorded"}
                </small>
                <p>
                  {selected.reference} · {selected.invoiceNumber || "No invoice number"}
                </p>
              </div>
            </article>
            <article className="detail-card">
              <div className="detail-card-title">
                <h3>Cost Summary</h3>
              </div>
              <div className="invoice-calculation">
                <div>
                  <span>Subtotal</span>
                  <b>{lkr(selected.subtotal)}</b>
                </div>
                <div>
                  <span>Discount</span>
                  <b>− {lkr(selected.discount)}</b>
                </div>
                <div className="grand-total">
                  <span>Total</span>
                  <strong>{lkr(selected.total)}</strong>
                </div>
                <div>
                  <span>Paid</span>
                  <b className="paid-copy">{lkr(selected.paid)}</b>
                </div>
                <div>
                  <span>Balance</span>
                  <b className="balance-copy">{lkr(Math.max(0, selected.total - selected.paid))}</b>
                </div>
              </div>
            </article>
            {!selected.received && selected.status !== "Cancelled" && (
              <button
                className="receive-purchase"
                disabled={submitting}
                onClick={() => setConfirmReceive(true)}
              >
                <PackageCheck size={16} /> Receive Purchase into Stock
              </button>
            )}
          </aside>
        </section>
        {(confirmReceive || paymentOpen) && (
          <PurchaseModal
            receive={confirmReceive}
            purchase={selected}
            busy={submitting}
            close={() => {
              setConfirmReceive(false);
              setPaymentOpen(false);
            }}
            receiveAction={() => void receive()}
            pay={(amount, method, reference) => void recordPayment(amount, method, reference)}
          />
        )}
      </main>
    );
  }

  const totalValue = purchases.reduce((s, x) => s + x.total, 0);
  const supplierOptions = ["All Suppliers", ...new Set(purchases.map((x) => x.supplier))];
  return (
    <main className="dashboard repair-page finance-page">
      <div className="repair-header">
        <div>
          <h2>Purchase Management</h2>
          <p>Manage supplier purchases, direct shop buys, receiving and outstanding balances.</p>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button className="new-job-button" style={{ background: "#0f766e" }} onClick={() => openForm(undefined, "DIRECT_BUY")}>
            <Plus size={16} /> Direct Buy
          </button>
          <button className="new-job-button" onClick={() => openForm(undefined, "SUPPLIER")}>
            <Plus size={16} /> Create Purchase
          </button>
        </div>
      </div>
      <section className="repair-summary">
        {[
          ["Total Purchases", purchases.length, "All records", ShoppingCart, "blue"],
          [
            "Pending Payments",
            purchases.filter((x) => x.total > x.paid && x.status !== "Cancelled").length,
            lkr(
              purchases.reduce(
                (s, x) => s + (x.status === "Cancelled" ? 0 : Math.max(0, x.total - x.paid)),
                0,
              ),
            ),
            Clock3,
            "orange",
          ],
          [
            "Completed Purchases",
            purchases.filter((x) => x.received || x.status === "Paid").length,
            "Paid or received",
            CheckCircle2,
            "green",
          ],
          ["Total Purchase Value", lkr(totalValue), "All purchases", CircleDollarSign, "violet"],
        ].map(([a, b, c, I, t]) => {
          const Icon = I as typeof ShoppingCart;
          return (
            <article key={a as string}>
              <span className={t as string}>
                <Icon size={20} />
              </span>
              <div>
                <small>{a as string}</small>
                <strong>{b as string | number}</strong>
                <p>{c as string}</p>
              </div>
            </article>
          );
        })}
      </section>
      <section className="panel entity-panel">
        <div className="purchase-filters">
          <label className="job-search">
            <Search size={15} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search purchase, supplier, reference or invoice..."
            />
          </label>
          <FilterSelect
            label="Supplier"
            value={supplierFilter}
            set={setSupplierFilter}
            options={supplierOptions}
          />
          <FilterSelect
            label="Date"
            value={date}
            set={setDate}
            options={["This Month", "Today", "This Week", "Last Month"]}
          />
          <button
            className="filter-button"
            onClick={() => {
              setSearch("");
              setSupplierFilter("All Suppliers");
              setDate("This Month");
            }}
          >
            <Filter size={15} />
          </button>
        </div>
        <div className="repair-table-heading">
          <div>
            <h3>Purchase Register</h3>
            <p>Showing {filtered.length} purchases</p>
          </div>
        </div>
        <div className="table-scroll">
          <table className="repair-table purchase-table">
            <thead>
              <tr>
                <th>Purchase ID</th>
                <th>Supplier</th>
                <th>Reference / Invoice</th>
                <th>Date</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((purchase) => (
                <tr key={purchase.numericId}>
                  <td>
                    <button className="inventory-code" onClick={() => openDetails(purchase)}>
                      {purchase.id}
                    </button>
                    {purchase.purchaseType === "DIRECT_BUY" && (
                      <small style={{ display: "block", marginTop: 4, color: "#0f766e", fontWeight: 600 }}>
                        Direct Buy
                      </small>
                    )}
                  </td>
                  <td>
                    <b>{purchase.supplier}</b>
                    <small>{purchase.phone || "—"}</small>
                  </td>
                  <td>
                    <b>{purchase.reference}</b>
                    <small>{purchase.invoiceNumber || "—"}</small>
                  </td>
                  <td>{formatDate(purchase.date)}</td>
                  <td>{purchase.items} items</td>
                  <td>
                    <b>{lkr(purchase.total)}</b>
                    <small>{lkr(Math.max(0, purchase.total - purchase.paid))} balance</small>
                  </td>
                  <td>
                    <PurchaseStatus status={purchase.status} />
                  </td>
                  <td className="action-cell">
                    <button
                      className="row-menu"
                      onClick={() =>
                        setMenu(menu === purchase.numericId ? null : purchase.numericId)
                      }
                    >
                      <MoreHorizontal size={17} />
                    </button>
                    {menu === purchase.numericId && (
                      <div className="job-actions-menu">
                        <button onClick={() => openDetails(purchase)}>
                          <Eye size={14} /> View Purchase
                        </button>
                        <button onClick={() => openForm(purchase)}>
                          <Edit3 size={14} /> Edit
                        </button>
                        <button onClick={() => notify("Purchase printed")}>
                          <Printer size={14} /> Print
                        </button>
                        {purchase.total > purchase.paid && purchase.status !== "Cancelled" && (
                          <button
                            onClick={() => {
                              setSelectedId(purchase.numericId);
                              setPaymentOpen(true);
                              setMenu(null);
                            }}
                          >
                            <Banknote size={14} /> Record Payment
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={8} className="no-jobs">
                    <ShoppingCart size={24} />
                    <b>{loading ? "Loading purchases…" : loadError ? "Unable to load purchases" : "No purchases found"}</b>
                    <span>
                      {loadError || "Try changing or resetting the filters."}
                    </span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="repair-pagination">
          <span>
            Showing {filtered.length ? 1 : 0}–{filtered.length} of {filtered.length} purchases
          </span>
          <div>
            <button disabled aria-label="Previous page"><ChevronLeft size={14} /></button>
            <button className="active">1</button>
            <button disabled aria-label="Next page"><ChevronRight size={14} /></button>
          </div>
        </div>
      </section>
      {paymentOpen && selected && (
        <PurchaseModal
          receive={false}
          purchase={selected}
          busy={submitting}
          close={() => setPaymentOpen(false)}
          receiveAction={() => { }}
          pay={(amount, method, reference) => void recordPayment(amount, method, reference)}
        />
      )}
    </main>
  );
}

function Field({
  label,
  required,
  wide,
  children,
}: {
  label: string;
  required?: boolean;
  wide?: boolean;
  children: ReactNode;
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

function FilterSelect({
  label,
  value,
  set,
  options,
}: {
  label: string;
  value: string;
  set: (x: string) => void;
  options: string[];
}) {
  return (
    <label>
      <span>{label}</span>
      <select value={value} onChange={(event) => set(event.target.value)}>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
      <ChevronDown size={13} />
    </label>
  );
}

function PurchaseStatus({ status }: { status: Status }) {
  const cls =
    status === "Paid" || status === "Received"
      ? "paid"
      : status === "Partially Paid"
        ? "partial"
        : status === "Unpaid"
          ? "unpaid"
          : status === "Cancelled"
            ? "unpaid"
            : "draft";
  return (
    <span className={`payment-status ${cls}`}>
      <i />
      {status}
    </span>
  );
}

function PurchaseModal({
  receive,
  purchase,
  busy,
  close,
  receiveAction,
  pay,
}: {
  receive: boolean;
  purchase: Purchase;
  busy: boolean;
  close: () => void;
  receiveAction: () => void;
  pay: (amount: number, method: string, reference: string) => void;
}) {
  const outstanding = Math.max(0, purchase.total - purchase.paid);
  const [amount, setAmount] = useState(outstanding);
  const [method, setMethod] = useState("CASH");
  const [reference, setReference] = useState("");
  return (
    <div className="modal-backdrop" onMouseDown={close}>
      <div className="modal-card sales-modal" onMouseDown={(event) => event.stopPropagation()}>
        <button className="modal-close" onClick={close}>
          <X size={18} />
        </button>
        <span className="modal-icon">
          {receive ? <PackageCheck size={22} /> : <Banknote size={22} />}
        </span>
        <h3>{receive ? "Receive Purchase" : "Record Supplier Payment"}</h3>
        <p>
          {purchase.id} · {purchase.supplier}
        </p>
        {receive ? (
          <div className="receive-warning">
            <Boxes size={16} />
            <p>
              Confirm all quantities were checked. Brand New and Reconditioned stock balances will
              increase separately.
            </p>
          </div>
        ) : (
          <div className="form-grid">
            <Field label="Outstanding Balance">
              <input disabled value={lkr(outstanding)} />
            </Field>
            <Field label="Payment Amount" required>
              <input
                type="number"
                min="1"
                max={outstanding}
                value={amount}
                onChange={(event) => setAmount(Number(event.target.value))}
              />
            </Field>
            <Field label="Payment Method">
              <span className="job-select-wrap">
                <select value={method} onChange={(event) => setMethod(event.target.value)}>
                  <option value="CASH">Cash</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CARD">Card</option>
                  <option value="OTHER">Other</option>
                </select>
                <ChevronDown size={14} />
              </span>
            </Field>
            <Field label="Reference">
              <input
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                placeholder="Transaction reference"
              />
            </Field>
          </div>
        )}
        <div className="modal-actions">
          <button onClick={close} disabled={busy}>
            Cancel
          </button>
          <button
            disabled={busy}
            onClick={() => (receive ? receiveAction() : pay(amount, method, reference))}
          >
            {busy ? "Please wait…" : receive ? "Confirm Receiving" : "Record Payment"}
          </button>
        </div>
      </div>
    </div>
  );
}
