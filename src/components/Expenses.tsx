import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Banknote,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Download,
  Edit3,
  Eye,
  FileText,
  Filter,
  ImagePlus,
  MoreHorizontal,
  Paperclip,
  Plus,
  ReceiptText,
  Search,
  Tag,
  Trash2,
  WalletCards,
  X,
} from "lucide-react";
import { DateInput } from "./DateInput";
import { apiRequest } from "../lib/api";
import { formatDisplayDate } from "../lib/dateFormat";

type Expense = {
  numericId: string;
  id: string;
  date: string;
  description: string;
  categoryId: string;
  category: string;
  amount: number;
  method: string;
  methodLabel: string;
  paidTo: string;
  reference: string;
  status: "PAID" | "PENDING";
  statusLabel: "Paid" | "Pending";
  receipt: string;
  notes: string;
  createdBy: string;
  createdAt: string;
};
type CategoryOption = { id: string; name: string };
type Mode = "list" | "form" | "details";

const DEFAULT_CATEGORIES = ["Rent", "Electricity", "Water", "Salaries", "Tools", "Maintenance", "Transport", "Meals", "Other"];

const lkr = (n: number) => `LKR ${Math.round(n).toLocaleString("en-LK")}`;

function todayIso() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
function toDateOnly(value: string) {
  return (value || "").slice(0, 10);
}
function displayDate(value: string) {
  if (!value) return "—";
  return formatDisplayDate(value);
}
function dateMatchesFilter(value: string, filter: string) {
  const d = toDateOnly(value);
  if (!d) return filter === "This Month";
  const [y, m, day] = d.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1, day));
  const [ty, tm, td] = todayIso().split("-").map(Number);
  const today = new Date(Date.UTC(ty, tm - 1, td));
  if (filter === "Today") return d === todayIso();
  if (filter === "This Week") {
    const diff = (today.getTime() - target.getTime()) / 86_400_000;
    return diff >= 0 && diff < 7;
  }
  if (filter === "Last Month") {
    const last = new Date(Date.UTC(ty, tm - 2, 1));
    return target.getUTCFullYear() === last.getUTCFullYear() && target.getUTCMonth() === last.getUTCMonth();
  }
  return target.getUTCFullYear() === ty && target.getUTCMonth() === tm - 1;
}
function methodLabel(v: string) {
  const m = String(v).toUpperCase();
  if (m === "CARD") return "Card";
  if (m === "BANK_TRANSFER") return "Bank Transfer";
  if (m === "CHEQUE") return "Cheque";
  if (m === "OTHER") return "Other";
  return "Cash";
}
function methodCode(v: string) {
  const m = String(v).trim().toLowerCase();
  if (m === "card") return "CARD";
  if (m === "bank transfer" || m === "bank_transfer") return "BANK_TRANSFER";
  if (m === "cheque") return "CHEQUE";
  if (m === "other") return "OTHER";
  return "CASH";
}
function statusLabel(v: string): "Paid" | "Pending" { return String(v).toUpperCase() === "PENDING" ? "Pending" : "Paid"; }

function mapExpense(row: any): Expense {
  const status = String(row.status ?? "PAID").toUpperCase() === "PENDING" ? "PENDING" : "PAID";
  return {
    numericId: String(row.numericId ?? row.id ?? ""),
    id: String(row.id ?? row.code ?? ""),
    date: toDateOnly(String(row.date ?? "")),
    description: String(row.description ?? ""),
    categoryId: String(row.categoryId ?? ""),
    category: String(row.category ?? ""),
    amount: Number(row.amount ?? 0),
    method: String(row.method ?? "CASH"),
    methodLabel: String(row.methodLabel ?? methodLabel(row.method)),
    paidTo: String(row.paidTo ?? ""),
    reference: String(row.reference ?? ""),
    status,
    statusLabel: statusLabel(status),
    receipt: String(row.receipt ?? ""),
    notes: String(row.notes ?? ""),
    createdBy: String(row.createdBy ?? ""),
    createdAt: String(row.createdAt ?? ""),
  };
}

type FormState = {
  date: string;
  category: string;
  description: string;
  amount: string;
  method: string;
  paidTo: string;
  reference: string;
  status: "PAID" | "PENDING";
  notes: string;
  receipt: string;
};
function blankForm(): FormState {
  return { date: todayIso(), category: "Meals", description: "", amount: "", method: "CASH", paidTo: "", reference: "", status: "PAID", notes: "", receipt: "" };
}

export default function Expenses({ notify }: { notify: (m: string) => void }) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<Mode>("list");
  const [selectedId, setSelectedId] = useState("");
  const [search, setSearch] = useState("");
  const [date, setDate] = useState("This Month");
  const [category, setCategory] = useState("All Categories");
  const [method, setMethod] = useState("All Methods");
  const [menu, setMenu] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [form, setForm] = useState<FormState>(blankForm());

  const selected = expenses.find((x) => x.numericId === selectedId) ?? expenses[0] ?? null;

  async function loadExpenses(preferredId?: string) {
    try {
      const res = await apiRequest<{ data: any[] }>("/expenses");
      const rows = (res.data ?? []).map(mapExpense);
      setExpenses(rows);
      setSelectedId((cur) => {
        if (preferredId && rows.some((r) => r.numericId === preferredId)) return preferredId;
        if (cur && rows.some((r) => r.numericId === cur)) return cur;
        return rows[0]?.numericId ?? "";
      });
      setLoadError("");
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }
  async function loadCategories() {
    try {
      const res = await apiRequest<{ data: CategoryOption[] }>("/expenses/categories");
      const rows = (res.data ?? []).map((r: any) => ({ id: String(r.id), name: String(r.name) }));
      // ensure Meals/Other present in UI even if DB empty
      const names = new Set(rows.map((r) => r.name.toLowerCase()));
      for (const n of DEFAULT_CATEGORIES) { if (!names.has(n.toLowerCase())) rows.push({ id: `local-${n}`, name: n }); }
      rows.sort((a, b) => a.name.localeCompare(b.name));
      setCategories(rows);
    } catch {
      setCategories(DEFAULT_CATEGORIES.map((n) => ({ id: `local-${n}`, name: n })));
    }
  }

  useEffect(() => {
    setLoading(true);
    void Promise.all([loadExpenses(), loadCategories()]).finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categoryOptions = useMemo(() => {
    const names = Array.from(new Set(categories.map((c) => c.name)));
    for (const n of DEFAULT_CATEGORIES) if (!names.some((x) => x.toLowerCase() === n.toLowerCase())) names.push(n);
    return names.sort((a, b) => a.localeCompare(b));
  }, [categories]);

  const filtered = useMemo(
    () =>
      expenses.filter(
        (x) =>
          [x.id, x.description, x.paidTo, x.category, x.reference].some((v) =>
            String(v).toLowerCase().includes(search.toLowerCase()),
          ) &&
          dateMatchesFilter(x.date, date) &&
          (category === "All Categories" || x.category === category) &&
          (method === "All Methods" || x.methodLabel === method),
      ),
    [expenses, search, date, category, method],
  );

  const openDetails = (x: Expense) => { setSelectedId(x.numericId); setMenu(null); setMode("details"); window.scrollTo(0, 0); };
  const openForm = (x?: Expense) => {
    if (x) {
      setEditingId(x.numericId);
      setSelectedId(x.numericId);
      setForm({ date: x.date || todayIso(), category: x.category || "Other", description: x.description, amount: String(x.amount || ""), method: x.method || "CASH", paidTo: x.paidTo, reference: x.reference, status: x.status, notes: x.notes, receipt: x.receipt });
    } else {
      setEditingId(null);
      setForm(blankForm());
    }
    setMenu(null);
    setMode("form");
    window.scrollTo(0, 0);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!form.description.trim()) { notify("Description is required."); return; }
    if (!form.category.trim()) { notify("Category is required."); return; }
    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount <= 0) { notify("Amount must be greater than zero."); return; }
    if (!form.paidTo.trim()) { notify("Paid To is required."); return; }
    setSaving(true);
    try {
      const payload = {
        date: form.date,
        category: form.category,
        description: form.description.trim(),
        amount,
        method: form.method,
        paidTo: form.paidTo.trim(),
        reference: form.reference.trim(),
        status: form.status,
        notes: form.notes.trim(),
        receipt: form.receipt.trim(),
      };
      const res = editingId
        ? await apiRequest<{ data: any }>(`/expenses/${editingId}`, { method: "PATCH", body: payload })
        : await apiRequest<{ data: any }>("/expenses", { method: "POST", body: payload });
      const saved = mapExpense(res.data);
      await Promise.all([loadExpenses(saved.numericId), loadCategories()]);
      setSelectedId(saved.numericId);
      setMode("details");
      notify(editingId ? `${saved.id} updated successfully` : "Expense added successfully");
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!selected || saving) return;
    setSaving(true);
    try {
      await apiRequest(`/expenses/${selected.numericId}`, { method: "DELETE" });
      setDeleteOpen(false);
      setMode("list");
      notify(`${selected.id} deleted successfully`);
      await loadExpenses();
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (mode === "form")
    return (
      <main className="dashboard repair-page finance-page">
        <div className="repair-subheader">
          <button className="back-button" onClick={() => setMode(editingId && selected ? "details" : "list")}>
            <ArrowLeft size={17} />
          </button>
          <div>
            <span>Expenses / {editingId ? selected?.id ?? "Expense" : "New Expense"}</span>
            <h2>{editingId ? "Edit Expense" : "Add Expense"}</h2>
            <p>Record garage operating costs and supporting receipts.</p>
          </div>
          <span className="draft-indicator">{editingId ? selected?.id ?? "Expense" : "New expense"}</span>
        </div>
        <form className="job-form" onSubmit={submit}>
          <section className="form-card">
            <div className="form-card-title">
              <span><WalletCards size={19} /></span>
              <div>
                <h3>Expense Information</h3>
                <p>Basic expense, payment and recipient details.</p>
              </div>
            </div>
            <div className="form-grid form-grid-3">
              <Field label="Expense ID">
                <input disabled value={editingId ? (selected?.id ?? "") : "Auto-generated"} />
              </Field>
              <Field label="Expense Date" required>
                <DateInput required value={form.date} onChange={(v) => setForm((f) => ({ ...f, date: v }))} />
              </Field>
              <Field label="Category" required>
                <span className="job-select-wrap">
                  <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}>
                    {categoryOptions.map((x) => (<option key={x} value={x}>{x}</option>))}
                  </select>
                  <ChevronDown size={14} />
                </span>
              </Field>
              <Field label="Description" wide required>
                <input required value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="Describe the expense" />
              </Field>
              <Field label="Amount (LKR)" required>
                <input required type="number" min="1" step="0.01" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} />
              </Field>
              <Field label="Payment Method" required>
                <span className="job-select-wrap">
                  <select value={form.method} onChange={(e) => setForm((f) => ({ ...f, method: e.target.value }))}>
                    <option value="CASH">Cash</option>
                    <option value="CARD">Card</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="OTHER">Other</option>
                  </select>
                  <ChevronDown size={14} />
                </span>
              </Field>
              <Field label="Paid To" required>
                <input required value={form.paidTo} onChange={(e) => setForm((f) => ({ ...f, paidTo: e.target.value }))} placeholder="Person or company" />
              </Field>
              <Field label="Reference Number">
                <input value={form.reference} onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))} placeholder="Invoice or transaction reference" />
              </Field>
              <Field label="Payment Status" required>
                <span className="job-select-wrap">
                  <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as "PAID" | "PENDING" }))}>
                    <option value="PAID">Paid</option>
                    <option value="PENDING">Pending</option>
                  </select>
                  <ChevronDown size={14} />
                </span>
              </Field>
              <Field label="Notes" wide>
                <textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Approval, purpose or internal notes..." />
              </Field>
            </div>
          </section>
          <section className="form-card">
            <div className="form-card-title">
              <span><Paperclip size={19} /></span>
              <div>
                <h3>Receipt Attachment</h3>
                <p>Attach a supplier invoice, bill or payment receipt.</p>
              </div>
            </div>
            <label className="upload-zone">
              <input type="file" accept="image/*,.pdf" onChange={(e) => setForm((f) => ({ ...f, receipt: e.target.files?.[0]?.name ?? f.receipt }))} />
              <span><ImagePlus size={23} /></span>
              <b>{form.receipt || "Drop receipt here or click to browse"}</b>
              <small>PNG, JPG or PDF (file name recorded)</small>
            </label>
            {form.receipt && (
              <div className="attachment-list">
                <span>
                  <FileText size={14} />
                  {form.receipt}
                  <button type="button" onClick={() => setForm((f) => ({ ...f, receipt: "" }))}><X size={13} /></button>
                </span>
              </div>
            )}
          </section>
          <div className="form-actions">
            <button type="button" disabled={saving} onClick={() => setMode(editingId && selected ? "details" : "list")}>Cancel</button>
            <button className="primary-action" type="submit" disabled={saving}>
              <CheckCircle2 size={15} /> {saving ? "Saving…" : editingId ? "Save Changes" : "Save Expense"}
            </button>
          </div>
        </form>
      </main>
    );

  if (mode === "details" && selected)
    return (
      <main className="dashboard repair-page finance-page">
        <div className="repair-subheader detail-header">
          <button className="back-button" onClick={() => setMode("list")}><ArrowLeft size={17} /></button>
          <div>
            <span>Expenses / {selected.id}</span>
            <h2>{selected.id} <ExpenseStatus status={selected.statusLabel} /></h2>
            <p>Recorded {displayDate(selected.date)} · {selected.category || "—"}</p>
          </div>
          <div className="detail-actions">
            <button onClick={() => notify(selected.receipt ? `Receipt: ${selected.receipt}` : "No receipt attached")}><Download size={15} /> Receipt</button>
            <button onClick={() => openForm(selected)}><Edit3 size={15} /> Edit Expense</button>
            <button className="danger-action" onClick={() => setDeleteOpen(true)}><Trash2 size={15} /> Delete</button>
          </div>
        </div>
        <section className="expense-detail-layout">
          <article className="detail-card expense-main">
            <header>
              <span className={`expense-category-icon ${selected.category.toLowerCase()}`}><WalletCards size={26} /></span>
              <div>
                <small>{selected.category || "Uncategorized"}</small>
                <h3>{selected.description}</h3>
                <p>{selected.id} · {displayDate(selected.date)}</p>
              </div>
              <strong>{lkr(selected.amount)}</strong>
            </header>
            <div className="expense-info-grid">
              <Info label="Paid To" value={selected.paidTo || "—"} />
              <Info label="Payment Method" value={selected.methodLabel || methodLabel(selected.method)} />
              <Info label="Reference Number" value={selected.reference || "—"} />
              <Info label="Payment Status" value={selected.statusLabel} />
            </div>
            <div className="expense-notes">
              <span>Notes</span>
              <p>{selected.notes || "No notes recorded."}</p>
            </div>
          </article>
          <aside>
            <article className="detail-card">
              <div className="detail-card-title"><h3>Receipt Attachment</h3></div>
              {selected.receipt ? (
                <div className="receipt-file">
                  <span><FileText size={23} /></span>
                  <b>{selected.receipt}</b>
                  <small>Recorded {displayDate(selected.date)}</small>
                  <button onClick={() => notify(`Receipt: ${selected.receipt}`)}><Eye size={13} /> View Receipt</button>
                </div>
              ) : (
                <div className="empty-receipt">
                  <Paperclip size={22} />
                  <b>No receipt attached</b>
                  <p>Edit this expense to add a receipt.</p>
                </div>
              )}
            </article>
            <article className="detail-card expense-audit">
              <div className="detail-card-title"><h3>Record Information</h3></div>
              <dl>
                <div><dt>Created By</dt><dd>{selected.createdBy || "—"}</dd></div>
                <div><dt>Created On</dt><dd>{selected.createdAt ? formatDisplayDate(selected.createdAt) : displayDate(selected.date)}</dd></div>
                <div><dt>Category</dt><dd>{selected.category || "—"}</dd></div>
              </dl>
            </article>
          </aside>
        </section>
        {deleteOpen && <DeleteExpense expense={selected} busy={saving} close={() => setDeleteOpen(false)} remove={() => void remove()} />}
      </main>
    );

  const total = expenses.reduce((s, x) => s + x.amount, 0);
  const thisMonthTotal = expenses.filter((x) => dateMatchesFilter(x.date, "This Month")).reduce((s, x) => s + x.amount, 0);
  const pending = expenses.filter((x) => x.status === "PENDING");
  const pendingTotal = pending.reduce((s, x) => s + x.amount, 0);

  return (
    <main className="dashboard repair-page finance-page">
      <div className="repair-header">
        <div>
          <h2>Expenses Management</h2>
          <p>Track workshop operating costs, bills and supporting receipts.</p>
        </div>
        <button className="new-job-button" onClick={() => openForm()}><Plus size={16} /> Add Expense</button>
      </div>
      <section className="repair-summary">
        {[
          ["Total Expenses", lkr(total), "All recorded expenses", WalletCards, "blue"],
          ["This Month", lkr(thisMonthTotal), "Current month", CalendarDays, "green"],
          ["Pending Expenses", pending.length, lkr(pendingTotal), Banknote, "orange"],
          ["Expense Categories", new Set(expenses.map((x) => x.category).filter(Boolean)).size || categoryOptions.length, "Active cost categories", Tag, "violet"],
        ].map(([a, b, c, I, t]) => {
          const Icon = I as typeof WalletCards;
          return (
            <article key={a as string}>
              <span className={t as string}><Icon size={20} /></span>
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
        <div className="expense-filters">
          <label className="job-search">
            <Search size={15} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search expense, description or payee..." />
          </label>
          <FilterSelect label="Date" value={date} set={setDate} options={["This Month", "Today", "This Week", "Last Month"]} />
          <FilterSelect label="Category" value={category} set={setCategory} options={["All Categories", ...categoryOptions]} />
          <FilterSelect label="Payment Method" value={method} set={setMethod} options={["All Methods", "Cash", "Card", "Bank Transfer", "Cheque", "Other"]} />
          <button className="filter-button" onClick={() => { setSearch(""); setDate("This Month"); setCategory("All Categories"); setMethod("All Methods"); }}><Filter size={15} /></button>
        </div>
        <div className="repair-table-heading">
          <div>
            <h3>Expense Register</h3>
            <p>Showing {filtered.length} expenses</p>
          </div>
        </div>
        <div className="table-scroll">
          <table className="repair-table expense-table">
            <thead>
              <tr>
                <th>Expense ID</th>
                <th>Date</th>
                <th>Description</th>
                <th>Category</th>
                <th>Amount</th>
                <th>Payment Method</th>
                <th>Paid To</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((x) => (
                <tr key={x.numericId}>
                  <td><button className="inventory-code" onClick={() => openDetails(x)}>{x.id}</button></td>
                  <td>{displayDate(x.date)}</td>
                  <td>
                    <b>{x.description}</b>
                    <small>{x.reference || "—"}</small>
                  </td>
                  <td><span className="expense-category"><Tag size={12} />{x.category || "—"}</span></td>
                  <td><b>{lkr(x.amount)}</b></td>
                  <td>{x.methodLabel}</td>
                  <td>{x.paidTo || "—"}</td>
                  <td><ExpenseStatus status={x.statusLabel} /></td>
                  <td className="action-cell">
                    <button className="row-menu" onClick={() => setMenu(menu === x.numericId ? null : x.numericId)}><MoreHorizontal size={17} /></button>
                    {menu === x.numericId && (
                      <div className="job-actions-menu">
                        <button onClick={() => openDetails(x)}><Eye size={14} /> View Expense</button>
                        <button onClick={() => openForm(x)}><Edit3 size={14} /> Edit Expense</button>
                        <button className="danger" onClick={() => { setSelectedId(x.numericId); setDeleteOpen(true); setMenu(null); }}><Trash2 size={14} /> Delete</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!filtered.length && (
          <div className="finance-empty">
            <WalletCards size={28} />
            <b>{loading ? "Loading expenses…" : loadError ? "Unable to load expenses" : "No expenses found"}</b>
            <p>{loadError || "Try changing the filters or add a new expense."}</p>
          </div>
        )}
        <div className="repair-pagination">
          <span>Showing {filtered.length ? 1 : 0}–{filtered.length} of {filtered.length} expenses</span>
          <div>
            <button disabled aria-label="Previous page"><ChevronLeft size={14} /></button>
            <button className="active">1</button>
            <button disabled aria-label="Next page"><ChevronRight size={14} /></button>
          </div>
        </div>
      </section>
      {deleteOpen && selected && <DeleteExpense expense={selected} busy={saving} close={() => setDeleteOpen(false)} remove={() => void remove()} />}
    </main>
  );
}

function Field({ label, required, wide, children }: { label: string; required?: boolean; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={`job-field ${wide ? "wide" : ""}`}>
      <span>{label} {required && <em>*</em>}</span>
      {children}
    </label>
  );
}
function FilterSelect({ label, value, set, options }: { label: string; value: string; set: (x: string) => void; options: string[] }) {
  return (
    <label>
      <span>{label}</span>
      <select value={value} onChange={(e) => set(e.target.value)}>
        {options.map((x) => (<option key={x}>{x}</option>))}
      </select>
      <ChevronDown size={13} />
    </label>
  );
}
function ExpenseStatus({ status }: { status: "Paid" | "Pending" }) {
  return <span className={`payment-status ${status === "Paid" ? "paid" : "partial"}`}><i />{status}</span>;
}
function Info({ label, value }: { label: string; value: string }) {
  return <div><span>{label}</span><b>{value}</b></div>;
}
function DeleteExpense({ expense, busy, close, remove }: { expense: Expense; busy: boolean; close: () => void; remove: () => void }) {
  return (
    <div className="modal-backdrop" onMouseDown={close}>
      <div className="modal-card" onMouseDown={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={close}><X size={18} /></button>
        <span className="modal-icon customer-warning"><Trash2 size={22} /></span>
        <h3>Delete expense?</h3>
        <p>{expense.id} — {expense.description} will be permanently removed. This action cannot be undone.</p>
        <div className="confirm-total"><span>Expense amount</span><strong className="balance-copy">{lkr(expense.amount)}</strong></div>
        <div className="modal-actions">
          <button onClick={close} disabled={busy}>Cancel</button>
          <button className="danger-confirm" onClick={remove} disabled={busy}>{busy ? "Deleting…" : "Delete Expense"}</button>
        </div>
      </div>
    </div>
  );
}
