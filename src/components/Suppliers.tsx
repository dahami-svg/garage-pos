import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  apiRequest,
  type SupplierDetailApi,
  type SupplierRecordApi,
} from "../lib/api";
import {
  ArrowLeft,
  Banknote,
  Boxes,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  CreditCard,
  Edit3,
  Eye,
  FileText,
  Filter,
  Mail,
  MapPin,
  MoreHorizontal,
  PackagePlus,
  Phone,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  Truck,
  User,
  X,
} from "lucide-react";
import { formatDisplayDate } from "../lib/dateFormat";
import { DateInput } from "./DateInput";

type Supplier = SupplierRecordApi;
type Mode = "list" | "form" | "details";
type Tab = "Overview" | "Purchase History" | "Supplied Parts" | "Payments";
const lkr = (n: number) => `LKR ${n.toLocaleString("en-LK")}`;

export default function Suppliers({ notify }: { notify: (m: string) => void }) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState<SupplierDetailApi | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [mode, setMode] = useState<Mode>("list");
  const [selectedId, setSelectedId] = useState("");
  const [tab, setTab] = useState<Tab>("Overview");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All Statuses");
  const [category, setCategory] = useState("All Categories");
  const [menu, setMenu] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [deactivate, setDeactivate] = useState(false);
  const [payment, setPayment] = useState(false);

  const selected = suppliers.find((x) => x.id === selectedId) ?? suppliers[0] ?? null;
  const filtered = useMemo(
    () =>
      suppliers.filter(
        (x) =>
          [x.company, x.contact, x.phone, x.code].some((v) =>
            v.toLowerCase().includes(search.toLowerCase()),
          ) &&
          (status === "All Statuses" || x.status === status) &&
          (category === "All Categories" || x.categories.includes(category)),
      ),
    [suppliers, search, status, category],
  );
  const categoryOptions = useMemo(() => {
    const found = new Set<string>();
    suppliers.forEach((s) => s.categories.forEach((c) => found.add(c)));
    return ["All Categories", ...[...found].sort()];
  }, [suppliers]);

  async function loadSuppliers(preferredId?: string) {
    try {
      const res = await apiRequest<{ data: Supplier[] }>("/suppliers");
      const rows = res.data ?? [];
      setSuppliers(rows);
      setLoadError("");
      setSelectedId((current) => {
        const next = preferredId ?? current;
        if (next && rows.some((row) => row.id === next)) return next;
        return rows[0]?.id ?? "";
      });
    } catch (error) {
      setLoadError((error as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function loadDetail(id: string) {
    setDetailLoading(true);
    try {
      const res = await apiRequest<{ data: SupplierDetailApi }>(`/suppliers/${id}`);
      setDetail(res.data);
    } catch (error) {
      notify((error as Error).message);
    } finally {
      setDetailLoading(false);
    }
  }

  useEffect(() => {
    void loadSuppliers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openDetails = (s: Supplier) => {
    setSelectedId(s.id);
    setTab("Overview");
    setMenu(null);
    setMode("details");
    setDetail(null);
    void loadDetail(s.id);
    window.scrollTo(0, 0);
  };
  const openForm = (s?: Supplier) => {
    if (s) setSelectedId(s.id);
    setEditing(!!s);
    setMenu(null);
    setMode("form");
    window.scrollTo(0, 0);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const fd = new FormData(e.currentTarget as HTMLFormElement);
    const text = (key: string) => String(fd.get(key) ?? "").trim();
    const payload = {
      company: text("company"),
      contactPerson: text("contactPerson"),
      phone: text("phone"),
      email: text("email"),
      address: text("address"),
      registrationNumber: text("registrationNumber"),
      categories: text("categories"),
      paymentTerms: text("paymentTerms"),
      notes: text("notes"),
    };
    if (!payload.company) {
      notify("Company name is required");
      return;
    }
    if (!payload.phone) {
      notify("Phone number is required");
      return;
    }

    setSaving(true);
    try {
      if (editing && selected) {
        await apiRequest(`/suppliers/${selected.id}`, { method: "PATCH", body: payload });
        await loadSuppliers(selected.id);
        notify(`${payload.company} updated successfully`);
        setMode("details");
        void loadDetail(selected.id);
      } else {
        const res = await apiRequest<{ data: Supplier }>("/suppliers", {
          method: "POST",
          body: payload,
        });
        await loadSuppliers(res.data.id);
        notify("New supplier added successfully");
        setMode("list");
      }
      window.scrollTo(0, 0);
    } catch (error) {
      notify((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const markInactive = async () => {
    if (!selected) return;
    try {
      await apiRequest(`/suppliers/${selected.id}/status`, {
        method: "PATCH",
        body: { active: false },
      });
      setDeactivate(false);
      await loadSuppliers(selected.id);
      void loadDetail(selected.id);
      notify(`${selected.company} marked inactive`);
    } catch (error) {
      notify((error as Error).message);
    }
  };

  if (mode === "form")
    return (
      <main className="dashboard repair-page entity-page">
        <div className="repair-subheader">
          <button className="back-button" onClick={() => setMode(editing ? "details" : "list")}>
            <ArrowLeft size={17} />
          </button>
          <div>
            <span>Suppliers / {editing ? selected?.code ?? "Supplier" : "New Supplier"}</span>
            <h2>{editing ? "Edit Supplier" : "Add New Supplier"}</h2>
            <p>Record company, contact, supply and payment information.</p>
          </div>
          <span className="draft-indicator">
            {editing ? selected?.code ?? "Supplier" : "Automatic ID · SUP-####"}
          </span>
        </div>
        <form className="job-form" onSubmit={save}>
          <section className="form-card">
            <div className="form-card-title">
              <span>
                <Building2 size={19} />
              </span>
              <div>
                <h3>Company Information</h3>
                <p>Supplier identity and primary contact.</p>
              </div>
            </div>
            <div className="form-grid form-grid-3">
              <Field label="Supplier ID">
                <input disabled value={editing ? selected?.code ?? "" : "Auto-generated"} />
              </Field>
              <Field label="Company Name" required>
                <input
                  required
                  name="company"
                  defaultValue={editing ? selected?.company ?? "" : ""}
                  placeholder="Registered company name"
                />
              </Field>
              <Field label="Contact Person">
                <input
                  name="contactPerson"
                  defaultValue={editing ? selected?.contact ?? "" : ""}
                  placeholder="Primary contact"
                />
              </Field>
              <Field label="Phone Number" required>
                <input
                  required
                  name="phone"
                  defaultValue={editing ? selected?.phone ?? "" : ""}
                  placeholder="011 234 5678"
                />
              </Field>
              <Field label="Email">
                <input
                  type="email"
                  name="email"
                  defaultValue={editing ? selected?.email ?? "" : ""}
                  placeholder="supplier@example.com"
                />
              </Field>
              <Field label="Registration No.">
                <input
                  name="registrationNumber"
                  defaultValue={editing ? selected?.reg ?? "" : ""}
                  placeholder="PV-00000"
                />
              </Field>
              <Field label="Address" wide>
                <input
                  name="address"
                  defaultValue={editing ? selected?.address ?? "" : ""}
                  placeholder="Street, city and district"
                />
              </Field>
            </div>
          </section>
          <section className="form-card">
            <div className="form-card-title">
              <span>
                <Boxes size={19} />
              </span>
              <div>
                <h3>Supply & Payment Details</h3>
                <p>Categories, account terms and internal notes.</p>
              </div>
            </div>
            <div className="form-grid">
              <Field label="Supplied Categories">
                <input
                  name="categories"
                  defaultValue={editing ? selected?.categories.join(", ") ?? "" : ""}
                  placeholder="e.g. Engine Parts, Filters, Brakes"
                />
              </Field>
              <Field label="Payment Terms">
                <Select name="paymentTerms" defaultValue={editing ? selected?.terms || "30 Days" : "30 Days"}>
                  {["Cash on Delivery", "7 Days", "14 Days", "30 Days", "60 Days"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Notes" wide>
                <textarea
                  name="notes"
                  defaultValue={editing ? selected?.notes ?? "" : ""}
                  placeholder="Warranty, delivery and account notes..."
                />
              </Field>
            </div>
          </section>
          <div className="form-actions">
            <button type="button" onClick={() => setMode(editing ? "details" : "list")}>
              Cancel
            </button>
            <button className="primary-action" type="submit" disabled={saving}>
              <CheckCircle2 size={15} />{" "}
              {saving ? "Saving…" : editing ? "Save Changes" : "Save Supplier"}
            </button>
          </div>
        </form>
      </main>
    );

  if (mode === "details" && selected)
    return (
      <main className="dashboard repair-page entity-page">
        <div className="repair-subheader detail-header">
          <button className="back-button" onClick={() => setMode("list")}>
            <ArrowLeft size={17} />
          </button>
          <div>
            <span>Suppliers / {selected.code}</span>
            <h2>
              {selected.company}{" "}
              <span className={`entity-status ${selected.status.toLowerCase()}`}>
                {selected.status}
              </span>
            </h2>
            <p>{selected.code} · {selected.lastPurchase ? `Last purchase ${formatDisplayDate(selected.lastPurchase)}` : "No purchases yet"}</p>
          </div>
          <div className="detail-actions">
            <button onClick={() => setPayment(true)}>
              <Banknote size={15} /> Record Payment
            </button>
            {/*<button onClick={() => notify(`Create a purchase for ${selected.company} from the Purchases page`)}>
              <ShoppingCart size={15} /> Create Purchase
            </button>*/}
            <button className="primary-action" onClick={() => openForm(selected)}>
              <Edit3 size={15} /> Edit Supplier
            </button>
          </div>
        </div>
        <section className="supplier-hero">
          <span>
            <Building2 size={28} />
          </span>
          <div>
            <small>SUPPLIER COMPANY</small>
            <h3>{selected.company}</h3>
            <p>{selected.categories.join(" · ") || "No categories recorded"}</p>
          </div>
          <dl>
            <div>
              <dt>Total Purchases</dt>
              <dd>{selected.purchases}</dd>
            </div>
            <div>
              <dt>Purchase Value</dt>
              <dd>{lkr(selected.purchaseValue)}</dd>
            </div>
            <div>
              <dt>Outstanding</dt>
              <dd className={selected.outstanding ? "balance-copy" : ""}>
                {lkr(selected.outstanding)}
              </dd>
            </div>
            <div>
              <dt>Payment Terms</dt>
              <dd>{selected.terms || "—"}</dd>
            </div>
          </dl>
        </section>
        <section className="panel customer-tabs-card">
          <nav className="customer-tabs">
            {(["Overview", "Purchase History", "Supplied Parts", "Payments"] as Tab[]).map((x) => (
              <button className={tab === x ? "active" : ""} onClick={() => setTab(x)} key={x}>
                {x}
              </button>
            ))}
          </nav>
          <div className="customer-tab-content">
            {tab === "Overview" && (
              <div className="supplier-overview">
                <article>
                  <div className="customer-tab-heading">
                    <div>
                      <h3>Company Details</h3>
                      <p>Business and contact information</p>
                    </div>
                  </div>
                  <dl className="supplier-info">
                    <Info icon={Building2} label="Company" value={selected.company} />
                    <Info icon={User} label="Contact Person" value={selected.contact || "—"} />
                    <Info icon={Phone} label="Phone" value={selected.phone || "—"} />
                    <Info icon={Mail} label="Email" value={selected.email || "—"} />
                    <Info icon={MapPin} label="Address" value={selected.address || "—"} />
                    <Info icon={FileText} label="Registration No." value={selected.reg || "—"} />
                  </dl>
                </article>
                <article>
                  <div className="customer-tab-heading">
                    <div>
                      <h3>Account Information</h3>
                      <p>Supply and payment preferences</p>
                    </div>
                  </div>
                  <div className="supplier-account">
                    <span>Supplied Categories</span>
                    <div>
                      {selected.categories.length ? (
                        selected.categories.map((x) => <b key={x}>{x}</b>)
                      ) : (
                        <small>No categories recorded</small>
                      )}
                    </div>
                    <span>Payment Terms</span>
                    <strong>{selected.terms || "—"}</strong>
                    <span>Internal Notes</span>
                    <p>{selected.notes || "—"}</p>
                    {selected.status === "Active" ? (
                      <button onClick={() => setDeactivate(true)}>
                        <Trash2 size={13} /> Mark Supplier Inactive
                      </button>
                    ) : (
                      <button
                        onClick={async () => {
                          try {
                            await apiRequest(`/suppliers/${selected.id}/status`, {
                              method: "PATCH",
                              body: { active: true },
                            });
                            await loadSuppliers(selected.id);
                            notify(`${selected.company} reactivated`);
                          } catch (error) {
                            notify((error as Error).message);
                          }
                        }}
                      >
                        <CheckCircle2 size={13} /> Reactivate Supplier
                      </button>
                    )}
                  </div>
                </article>
              </div>
            )}
            {tab === "Purchase History" && (
              <TabTable
                title="Purchase History"
                subtitle="Purchase orders issued to this supplier"
                headers={["Purchase Order", "Date", "Items", "Total", "Paid", "Status"]}
                rows={(detail?.purchases ?? []).map((x) => [
                  x.code,
                  x.date,
                  x.items,
                  lkr(x.total),
                  lkr(x.paid),
                  x.status,
                ])}
                emptyLabel={detailLoading ? "Loading purchase history…" : "No purchases recorded yet."}
                notify={notify}
              />
            )}
            {tab === "Supplied Parts" && (
              <TabTable
                title="Supplied Parts"
                subtitle="Inventory items sourced from this supplier"
                headers={[
                  "Part Code",
                  "Part Name",
                  "Category",
                  "Condition",
                  "Purchase Price",
                  "Last Purchased",
                ]}
                rows={(detail?.parts ?? []).map((x) => [
                  x.code,
                  x.name,
                  x.category,
                  x.condition,
                  lkr(x.purchasePrice),
                  x.lastPurchased ? formatDisplayDate(x.lastPurchased) : "—",
                ])}
                emptyLabel={detailLoading ? "Loading supplied parts…" : "No parts received from this supplier yet."}
                notify={notify}
              />
            )}
            {tab === "Payments" && (
              <TabTable
                title="Supplier Payments"
                subtitle="Payments made against purchase orders"
                headers={["Date", "Reference", "Purchase Order", "Method", "Amount", "Status"]}
                rows={(detail?.payments ?? []).map((x) => [
                  x.date,
                  x.reference,
                  x.purchase,
                  x.method,
                  lkr(x.amount),
                  "Paid",
                ])}
                emptyLabel={detailLoading ? "Loading payments…" : "No payments recorded for this supplier yet."}
                notify={notify}
              />
            )}
          </div>
        </section>
        {(deactivate || payment) && (
          <SupplierModal
            payment={payment}
            supplier={selected}
            close={() => {
              setPayment(false);
              setDeactivate(false);
            }}
            confirm={
              payment
                ? () => {
                  setPayment(false);
                  notify(`Payment recorded for ${selected.company}`);
                }
                : markInactive
            }
          />
        )}
      </main>
    );

  const outstanding = suppliers.reduce((s, x) => s + x.outstanding, 0),
    purchasesTotal = suppliers.reduce((s, x) => s + x.purchaseValue, 0);
  return (
    <main className="dashboard repair-page entity-page">
      <div className="repair-header">
        <div>
          <h2>Supplier Management</h2>
          <p>Manage vendors, purchases, supplied parts and account balances.</p>
        </div>
        <button className="new-job-button" onClick={() => openForm()}>
          <Plus size={16} /> Add Supplier
        </button>
      </div>
      <section className="repair-summary">
        {[
          ["Total Suppliers", suppliers.length, "Registered vendors", Truck, "blue"],
          [
            "Active Suppliers",
            suppliers.filter((x) => x.status === "Active").length,
            "Currently trading",
            CheckCircle2,
            "green",
          ],
          [
            "Total Purchases",
            lkr(purchasesTotal),
            "Lifetime purchase value",
            ShoppingCart,
            "violet",
          ],
          ["Outstanding Payments", lkr(outstanding), "Supplier balances due", CreditCard, "orange"],
        ].map(([a, b, c, I, t]) => {
          const SummaryIcon = I as typeof Truck;
          return (
            <article key={a as string}>
              <span className={t as string}>
                <SummaryIcon size={20} />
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
        <div className="supplier-filters">
          <label className="job-search">
            <Search size={15} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search company, contact or phone..."
            />
            {search && (
              <button onClick={() => setSearch("")}>
                <X size={13} />
              </button>
            )}
          </label>
          <FilterSelect
            label="Status"
            value={status}
            set={setStatus}
            options={["All Statuses", "Active", "Inactive"]}
          />
          <FilterSelect
            label="Category"
            value={category}
            set={setCategory}
            options={categoryOptions}
          />
          <button
            className="filter-button"
            onClick={() => {
              setSearch("");
              setStatus("All Statuses");
              setCategory("All Categories");
            }}
          >
            <Filter size={15} />
          </button>
        </div>
        <div className="repair-table-heading">
          <div>
            <h3>Supplier Directory</h3>
            <p>Showing {filtered.length} suppliers</p>
          </div>
          {loadError && (
            <button className="supplier-retry" onClick={() => void loadSuppliers()}>
              Retry loading suppliers
            </button>
          )}
        </div>
        {loadError && (
          <div className="supplier-load-error">
            <span>Supplier list could not load: {loadError}</span>
            <button type="button" onClick={() => void loadSuppliers()}>
              Retry
            </button>
          </div>
        )}
        <div className="table-scroll">
          <table className="repair-table supplier-table">
            <thead>
              <tr>
                <th>Supplier ID</th>
                <th>Company</th>
                <th>Contact Person</th>
                <th>Phone</th>
                <th>Categories</th>
                <th>Purchases</th>
                <th>Outstanding Balance</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td className="supplier-table-empty" colSpan={9}>
                    {loading
                      ? "Loading suppliers…"
                      : loadError
                        ? "Unable to load suppliers from the database."
                        : suppliers.length === 0
                          ? "No suppliers yet. Click “Add Supplier” to create the first one."
                          : "No suppliers match your filters."}
                  </td>
                </tr>
              )}
              {filtered.map((s) => (
                <tr key={s.id}>
                  <td>
                    <button className="inventory-code" onClick={() => openDetails(s)}>
                      {s.code}
                    </button>
                  </td>
                  <td>
                    <span className="supplier-company">
                      <i>
                        <Building2 size={17} />
                      </i>
                      <b>{s.company}</b>
                    </span>
                  </td>
                  <td>
                    <b>{s.contact}</b>
                    <small>{s.email}</small>
                  </td>
                  <td>{s.phone}</td>
                  <td>
                    <div className="category-tags">
                      {s.categories.slice(0, 2).map((x) => (
                        <span key={x}>{x}</span>
                      ))}
                      {s.categories.length > 2 && <span>+{s.categories.length - 2}</span>}
                    </div>
                  </td>
                  <td>
                    <b>{lkr(s.purchaseValue)}</b>
                    <small>{s.purchases} orders</small>
                  </td>
                  <td>
                    <b className={s.outstanding ? "balance-copy" : ""}>{lkr(s.outstanding)}</b>
                  </td>
                  <td>
                    <span className={`entity-status ${s.status.toLowerCase()}`}>
                      <i />
                      {s.status}
                    </span>
                  </td>
                  <td className="action-cell">
                    <button
                      className="row-menu"
                      onClick={() => setMenu(menu === s.id ? null : s.id)}
                    >
                      <MoreHorizontal size={17} />
                    </button>
                    {menu === s.id && (
                      <div className="job-actions-menu">
                        <button onClick={() => openDetails(s)}>
                          <Eye size={14} /> View Supplier
                        </button>
                        <button onClick={() => openForm(s)}>
                          <Edit3 size={14} /> Edit Supplier
                        </button>
                        {/*<button onClick={() => notify("Purchase workflow opened")}>
                          <PackagePlus size={14} /> Create Purchase
                        </button>*/}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="repair-pagination">
          <span>
            Showing {filtered.length === 0 ? 0 : `1–${filtered.length}`} of {filtered.length}{" "}
            suppliers
          </span>
          <div>
            <button disabled aria-label="Previous page"><ChevronLeft size={14} /></button>
            <button className="active">1</button>
            <button disabled aria-label="Next page"><ChevronRight size={14} /></button>
          </div>
        </div>
      </section>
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
  children: React.ReactNode;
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
  name,
  defaultValue,
  children,
}: {
  name?: string;
  defaultValue: string;
  children: React.ReactNode;
}) {
  return (
    <span className="job-select-wrap">
      <select name={name} defaultValue={defaultValue}>
        {children}
      </select>
      <ChevronDown size={14} />
    </span>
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
      <select value={value} onChange={(e) => set(e.target.value)}>
        {options.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      <ChevronDown size={13} />
    </label>
  );
}
function Info({ icon: I, label, value }: { icon: typeof Truck; label: string; value: string }) {
  return (
    <div>
      <dt>
        <I size={14} />
        {label}
      </dt>
      <dd>{value}</dd>
    </div>
  );
}
function TabTable({
  title,
  subtitle,
  headers,
  rows,
  emptyLabel,
  notify,
}: {
  title: string;
  subtitle: string;
  headers: string[];
  rows: (string | number)[][];
  emptyLabel?: string;
  notify: (m: string) => void;
}) {
  return (
    <div>
      <div className="customer-tab-heading">
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
      </div>
      <div className="table-scroll">
        <table className="customer-history-table">
          <thead>
            <tr>
              {headers.map((x) => (
                <th key={x}>{x}</th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && emptyLabel && (
              <tr>
                <td className="supplier-table-empty" colSpan={headers.length + 1}>
                  {emptyLabel}
                </td>
              </tr>
            )}
            {rows.map((row, i) => (
              <tr key={i}>
                {row.map((x, j) => (
                  <td key={j}>
                    {j === 0 ? (
                      <button className="inventory-code">{x}</button>
                    ) : j === row.length - 1 ? (
                      <span className="entity-status active">{x}</span>
                    ) : (
                      <b>{x}</b>
                    )}
                  </td>
                ))}
                <td>
                  <button className="row-menu" onClick={() => notify(`${row[0]} opened`)}>
                    <Eye size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
function SupplierModal({
  payment,
  supplier,
  close,
  confirm,
}: {
  payment: boolean;
  supplier: Supplier;
  close: () => void;
  confirm: () => void;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={close}>
      <div className="modal-card sales-modal" onMouseDown={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={close}>
          <X size={18} />
        </button>
        <span className={`modal-icon ${payment ? "" : "customer-warning"}`}>
          {payment ? <Banknote size={22} /> : <Trash2 size={22} />}
        </span>
        <h3>{payment ? "Record Supplier Payment" : "Mark Supplier Inactive?"}</h3>
        {payment ? (
          <>
            <p>
              {supplier.company} · Outstanding {lkr(supplier.outstanding)}
            </p>
            <div className="form-grid">
              <Field label="Amount (LKR)" required>
                <input
                  type="number"
                  max={supplier.outstanding}
                  defaultValue={supplier.outstanding}
                />
              </Field>
              <Field label="Payment Date" required>
                <DateInput defaultValue="2026-05-24" />
              </Field>
              <Field label="Method" required>
                <Select defaultValue="Bank Transfer">
                  <option>Cash</option>
                  <option>Cheque</option>
                  <option>Bank Transfer</option>
                </Select>
              </Field>
              <Field label="Reference">
                <input placeholder="Transaction reference" />
              </Field>
            </div>
          </>
        ) : (
          <p>
            This supplier will be hidden from new purchases. Existing parts, purchases and payment
            history will remain available.
          </p>
        )}
        <div className="modal-actions">
          <button onClick={close}>Cancel</button>
          <button onClick={confirm}>{payment ? "Record Payment" : "Mark Inactive"}</button>
        </div>
      </div>
    </div>
  );
}
