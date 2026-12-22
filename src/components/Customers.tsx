import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BriefcaseBusiness,
  CalendarDays,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  CreditCard,
  Edit3,
  Eye,
  FileText,
  Filter,
  Mail,
  MapPin,
  MoreHorizontal,
  Phone,
  Plus,
  ReceiptText,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { API_URL } from "../lib/api";

type Customer = {
  numericId: string;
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

type CustomerForm = {
  name: string;
  phone: string;
  altPhone: string;
  email: string;
  address: string;
  city: string;
  type: "Individual" | "Business";
  notes: string;
};

type Mode = "list" | "form" | "details";
type Tab = "Overview" | "Vehicles" | "Repair History" | "Invoices" | "Payments";

function customerFromApi(row: any): Customer {
  return {
    numericId: String(row?.numericId ?? ""),
    id: String(row?.id ?? ""),
    name: String(row?.name ?? ""),
    initials: String(row?.initials ?? ""),
    phone: String(row?.phone ?? ""),
    altPhone: String(row?.altPhone ?? ""),
    email: String(row?.email ?? ""),
    address: String(row?.address ?? ""),
    city: String(row?.city ?? ""),
    registered: String(row?.registered ?? ""),
    type: row?.type === "Business" ? "Business" : "Individual",
    status: row?.status === "Inactive" ? "Inactive" : "Active",
    vehicles: Number(row?.vehicles ?? 0),
    jobs: Number(row?.jobs ?? 0),
    spent: Number(row?.spent ?? 0),
    outstanding: Number(row?.outstanding ?? 0),
    notes: String(row?.notes ?? ""),
    color: String(row?.color ?? "#2563eb"),
  };
}

function parseRegistered(value: string): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function sameMonth(value: string, reference: Date): boolean {
  const parsed = parseRegistered(value);
  if (!parsed) return false;
  return (
    parsed.getFullYear() === reference.getFullYear() &&
    parsed.getMonth() === reference.getMonth()
  );
}

function sameYear(value: string, reference: Date): boolean {
  const parsed = parseRegistered(value);
  return Boolean(parsed && parsed.getFullYear() === reference.getFullYear());
}

type CustomerVehicle = {
  id?: string;
  reg: string;
  vehicle: string;
  year: string;
  type: string;
  color: string;
  mileage: string;
  jobs: number;
  lastVisit: string;
};

type CustomerRepair = {
  id: string;
  numericId?: string;
  vehicle: string;
  date: string;
  service: string;
  status: string;
  cost: number;
};

type CustomerInvoice = {
  number: string;
  numericId?: string;
  date: string;
  total: number;
  paid: number;
  balance: number;
  status: string;
};

type CustomerPayment = {
  date: string;
  invoice: string;
  amount: number;
  method: string;
  reference: string;
  status: string;
};

type CustomerDetail = {
  vehiclesList: CustomerVehicle[];
  repairHistory: CustomerRepair[];
  invoices: CustomerInvoice[];
  payments: CustomerPayment[];
};

const emptyDetail: CustomerDetail = {
  vehiclesList: [],
  repairHistory: [],
  invoices: [],
  payments: [],
};

const emptyForm: CustomerForm = {
  name: "",
  phone: "",
  altPhone: "",
  email: "",
  address: "",
  city: "",
  type: "Individual",
  notes: "",
};

const formatLkr = (value: number) => `LKR ${value.toLocaleString("en-LK")}`;

function Field({
  label,
  required,
  wide,
  children,
  hint,
}: {
  label: string;
  required?: boolean;
  wide?: boolean;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className={`job-field ${wide ? "wide" : ""}`}>
      <span>
        {label} {required && <em>*</em>}
      </span>
      {children}
      {hint && <small className="field-hint">{hint}</small>}
    </label>
  );
}

function Select({
  value,
  onChange,
  children,
}: {
  value: string;
  onChange: React.ChangeEventHandler<HTMLSelectElement>;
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

function CustomerStatus({ status }: { status: Customer["status"] }) {
  return (
    <span className={`customer-status ${status.toLowerCase()}`}>
      <i />
      {status}
    </span>
  );
}

type CustomersProps = {
  notify: (message: string) => void;
  can: (permissionKey: string) => boolean;
  roles: string[];
};

export default function Customers({ notify, can, roles }: CustomersProps) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [mode, setMode] = useState<Mode>("list");
  const [selectedId, setSelectedId] = useState("");
  const [activeTab, setActiveTab] = useState<Tab>("Overview");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Statuses");
  const [dateFilter, setDateFilter] = useState("All Registration Dates");
  const [page, setPage] = useState(1);
  const [actionId, setActionId] = useState<string | null>(null);
  const [deactivateId, setDeactivateId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<CustomerForm>(emptyForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState<CustomerDetail>(emptyDetail);
  const [loadingDetail, setLoadingDetail] = useState(false);

  async function loadCustomers() {
    setLoadingCustomers(true);
    setLoadError("");
    try {
      const res = await fetch(`${API_URL}/customers`, { credentials: "include" });
      const data = await res.json().catch(() => null);
      if (res.status === 401) {
        setLoadError("Your session expired. Sign in again to load customers.");
        return;
      }
      if (!res.ok || !data?.success) {
        setLoadError(data?.message || "Unable to load customers.");
        return;
      }
      const rows: Customer[] = (Array.isArray(data.data) ? data.data : []).map(customerFromApi);
      setCustomers(rows);
      setSelectedId((current) =>
        rows.some((customer) => customer.id === current) ? current : rows[0]?.id ?? "",
      );
    } catch {
      setLoadError("Unable to reach the server to load customers.");
    } finally {
      setLoadingCustomers(false);
    }
  }

  useEffect(() => {
    void loadCustomers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Module access is already enforced by App.tsx; these flags gate actions.
  const canManageCustomers = can("customers.view");
  const canManageSensitiveCustomers =
    canManageCustomers &&
    (roles.includes("Administrator") || roles.includes("Manager"));
  const canCreateRepair = can("repairs.view");
  const canManageVehicles = can("vehicles.view");

  const selected = customers.find((customer) => customer.id === selectedId) ?? customers[0];
  const filteredCustomers = useMemo(() => {
    const term = search.toLowerCase().trim();
    const now = new Date();
    return customers.filter((customer) => {
      const searchMatch = [customer.name, customer.phone, customer.email].some((value) =>
        value.toLowerCase().includes(term),
      );
      const statusMatch = statusFilter === "All Statuses" || customer.status === statusFilter;
      const dateMatch =
        dateFilter === "All Registration Dates" ||
        (dateFilter === "This Month" && sameMonth(customer.registered, now)) ||
        (dateFilter === "This Year" && sameYear(customer.registered, now)) ||
        (dateFilter === "Before 2026" &&
          (parseRegistered(customer.registered)?.getFullYear() ?? 0) < 2026);
      return searchMatch && statusMatch && dateMatch;
    });
  }, [customers, search, statusFilter, dateFilter]);
  const pageSize = 5;
  const pageCount = Math.max(1, Math.ceil(filteredCustomers.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const visibleCustomers = filteredCustomers.slice((safePage - 1) * pageSize, safePage * pageSize);

  const loadCustomerDetail = async (customer: Customer) => {
    if (!customer?.numericId) {
      setDetail(emptyDetail);
      return;
    }
    setLoadingDetail(true);
    try {
      const res = await fetch(`${API_URL}/customers/${customer.numericId}/detail`, {
        credentials: "include",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setDetail(emptyDetail);
        return;
      }
      const d = data.data ?? {};
      setDetail({
        vehiclesList: Array.isArray(d.vehiclesList) ? d.vehiclesList : [],
        repairHistory: Array.isArray(d.repairHistory) ? d.repairHistory : [],
        invoices: Array.isArray(d.invoices) ? d.invoices : [],
        payments: Array.isArray(d.payments) ? d.payments : [],
      });
    } catch {
      setDetail(emptyDetail);
    } finally {
      setLoadingDetail(false);
    }
  };

  const openDetails = (customer: Customer) => {
    setSelectedId(customer.id);
    setActionId(null);
    setActiveTab("Overview");
    setDetail(emptyDetail);
    setMode("details");
    void loadCustomerDetail(customer);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openForm = (customer?: Customer) => {
    setEditing(!!customer);
    setActionId(null);
    setFormErrors({});
    if (customer) {
      setSelectedId(customer.id);
      setForm({
        name: customer.name,
        phone: customer.phone,
        altPhone: customer.altPhone,
        email: customer.email,
        address: customer.address,
        city: customer.city,
        type: customer.type,
        notes: customer.notes,
      });
    } else {
      setForm(emptyForm);
    }
    setMode("form");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const validateForm = () => {
    const errors: Record<string, string> = {};
    const phonePattern = /^(?:0|\+94)\d{9}$/;
    const compactPhone = form.phone.replace(/\s/g, "");
    const compactAlt = form.altPhone.replace(/\s/g, "");
    if (!form.name.trim()) errors.name = "Full name is required";
    if (!phonePattern.test(compactPhone)) errors.phone = "Enter a valid Sri Lankan phone number";
    if (compactAlt && !phonePattern.test(compactAlt))
      errors.altPhone = "Enter a valid alternative phone number";
    if (form.email.trim() && !form.email.includes("@")) errors.email = "Enter a valid email address";
    setFormErrors(errors);
    return !Object.keys(errors).length;
  };

  const saveCustomer = async (event: FormEvent, addAnother = false) => {
    event.preventDefault();
    if (saving || !validateForm()) return;
    setSaving(true);
    setFormErrors((current) => ({ ...current, _form: "" }));
    try {
      const payload = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        altPhone: form.altPhone.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        type: form.type,
        notes: form.notes.trim(),
      };
      const res = await fetch(
        editing ? `${API_URL}/customers/${selected?.numericId}` : `${API_URL}/customers`,
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setFormErrors((current) => ({
          ...current,
          _form: data?.message || "Unable to save the customer.",
        }));
        return;
      }
      const saved = customerFromApi(data.data);
      setCustomers((items) =>
        editing
          ? items.map((customer) => (customer.id === saved.id ? saved : customer))
          : [saved, ...items],
      );
      notify(editing ? `${saved.name} updated successfully` : `${saved.name} added successfully`);
      if (addAnother) {
        setForm(emptyForm);
        setFormErrors({});
        return;
      }
      setSelectedId(saved.id);
      setMode("details");
    } catch {
      setFormErrors((current) => ({
        ...current,
        _form: "Unable to reach the server. Please try again.",
      }));
    } finally {
      setSaving(false);
    }
  };

  const deactivateCustomer = async () => {
    if (!deactivateId || saving) return;
    const customer = customers.find((item) => item.id === deactivateId);
    if (!customer) {
      setDeactivateId(null);
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`${API_URL}/customers/${customer.numericId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: "Inactive" }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        notify(data?.message || "Unable to deactivate the customer.");
        return;
      }
      const updated = customerFromApi(data.data);
      setCustomers((items) =>
        items.map((item) => (item.id === updated.id ? updated : item)),
      );
      setDeactivateId(null);
      setActionId(null);
      notify(`${updated.name} deactivated`);
    } catch {
      notify("Unable to reach the server.");
    } finally {
      setSaving(false);
    }
  };

  if (mode === "form") {
    const update = (key: keyof CustomerForm, value: string) => {
      setForm((current) => ({ ...current, [key]: value }));
      setFormErrors((errors) => ({ ...errors, [key]: "" }));
    };
    return (
      <main className="dashboard repair-page customer-page">
        <div className="repair-subheader">
          <button className="back-button" onClick={() => setMode(editing ? "details" : "list")}>
            <ArrowLeft size={17} />
          </button>
          <div>
            <span>Customers / {editing ? selected.id : "New Customer"}</span>
            <h2>{editing ? "Edit Customer" : "Add New Customer"}</h2>
            <p>
              {editing
                ? "Update the customer’s contact and account information."
                : "Create a customer profile for vehicles, jobs and billing."}
            </p>
          </div>
          <span className="draft-indicator">
            {editing ? selected.id : "Auto-generated"} ·{" "}
            {editing ? "Editing" : "Automatic ID"}
          </span>
        </div>
        <form className="job-form customer-form" onSubmit={(event) => saveCustomer(event)}>
          {formErrors._form && (
            <div className="login-error" role="alert">
              <span>{formErrors._form}</span>
            </div>
          )}
          <section className="form-card">
            <div className="form-card-title">
              <span>
                <Users size={19} />
              </span>
              <div>
                <h3>Customer Information</h3>
                <p>Basic account and contact details.</p>
              </div>
            </div>
            <div className="form-grid form-grid-3">
              <Field label="Customer ID">
                <input
                  value={editing ? selected.id : "Auto-generated"}
                  disabled
                />
              </Field>
              <Field label="Full Name" required>
                <input
                  className={formErrors.name ? "input-error" : ""}
                  value={form.name}
                  onChange={(event) => update("name", event.target.value)}
                  placeholder="Customer or business name"
                />
                {formErrors.name && <small className="error-copy">{formErrors.name}</small>}
              </Field>
              <Field label="Customer Type" required>
                <Select value={form.type} onChange={(event) => update("type", event.target.value)}>
                  <option>Individual</option>
                  <option>Business</option>
                </Select>
              </Field>
              <Field label="Phone Number" required hint="Use 07X XXX XXXX or +94 format">
                <input
                  className={formErrors.phone ? "input-error" : ""}
                  value={form.phone}
                  onChange={(event) => update("phone", event.target.value)}
                  placeholder="077 123 4567"
                />
                {formErrors.phone && <small className="error-copy">{formErrors.phone}</small>}
              </Field>
              <Field label="Alternative Phone">
                <input
                  className={formErrors.altPhone ? "input-error" : ""}
                  value={form.altPhone}
                  onChange={(event) => update("altPhone", event.target.value)}
                  placeholder="Optional phone number"
                />
                {formErrors.altPhone && <small className="error-copy">{formErrors.altPhone}</small>}
              </Field>
              <Field label="Email Address" >
                <input
                  className={formErrors.email ? "input-error" : ""}
                  type="email"
                  value={form.email}
                  onChange={(event) => update("email", event.target.value)}
                  placeholder="customer@email.com"
                />
                {formErrors.email && <small className="error-copy">{formErrors.email}</small>}
              </Field>
              <Field label="Address" wide>
                <input
                  className={formErrors.address ? "input-error" : ""}
                  value={form.address}
                  onChange={(event) => update("address", event.target.value)}
                  placeholder="House number and street"
                />
                {formErrors.address && <small className="error-copy">{formErrors.address}</small>}
              </Field>
              <Field label="City" >
                <input
                  className={formErrors.city ? "input-error" : ""}
                  value={form.city}
                  onChange={(event) => update("city", event.target.value)}
                  placeholder="e.g. galle"
                />
                {formErrors.city && <small className="error-copy">{formErrors.city}</small>}
              </Field>
              <Field label="Notes" wide>
                <textarea
                  value={form.notes}
                  onChange={(event) => update("notes", event.target.value)}
                  placeholder="Preferences, account terms or internal notes..."
                />
              </Field>
            </div>
          </section>
          <div className="form-actions">
            <button type="button" onClick={() => setMode(editing ? "details" : "list")} disabled={saving}>
              Cancel
            </button>
            {!editing && (
              <button
                type="button"
                onClick={(event) => saveCustomer(event as unknown as FormEvent, true)}
                disabled={saving}
              >
                <UserPlus size={15} /> Save & Add Another
              </button>
            )}
            <button className="primary-action" type="submit" disabled={saving}>
              <CheckCircle2 size={15} />{" "}
              {saving ? "Saving…" : editing ? "Save Changes" : "Save Customer"}
            </button>
          </div>
        </form>
      </main>
    );
  }

  if (mode === "details") {
    return (
      <main className="dashboard repair-page customer-page">
        <div className="repair-subheader detail-header customer-detail-header">
          <button className="back-button" onClick={() => setMode("list")}>
            <ArrowLeft size={17} />
          </button>
          <div>
            <span>Customers / {selected.id}</span>
            <h2>
              {selected.name} <CustomerStatus status={selected.status} />
            </h2>
            <p>
              Customer since {selected.registered} · {selected.type} account
            </p>
          </div>
          <div className="detail-actions">
            {canManageVehicles && (
              <button onClick={() => notify(`Adding a vehicle for ${selected.name}`)}>
                <Car size={15} /> Add Vehicle
              </button>
            )}
            {canCreateRepair && (
              <button onClick={() => notify(`New repair job started for ${selected.name}`)}>
                <Wrench size={15} /> Create Repair Job
              </button>
            )}
            {canManageCustomers && (
              <button className="primary-action" onClick={() => openForm(selected)}>
                <Edit3 size={15} /> Edit Customer
              </button>
            )}
          </div>
        </div>

        <section className="customer-profile-card">
          <div
            className="customer-profile-avatar"
            style={{ background: `${selected.color}15`, color: selected.color }}
          >
            {selected.initials}
          </div>
          <div className="customer-profile-copy">
            <div>
              <h3>{selected.name}</h3>
              <span className={`customer-type ${selected.type.toLowerCase()}`}>
                {selected.type === "Business" ? (
                  <BriefcaseBusiness size={12} />
                ) : (
                  <Users size={12} />
                )}
                {selected.type}
              </span>
            </div>
            <p>{selected.id}</p>
            <div className="customer-contact-row">
              <span>
                <Phone size={14} /> {selected.phone}
              </span>
              <span>
                <Mail size={14} /> {selected.email}
              </span>
              <span>
                <MapPin size={14} /> {selected.address}, {selected.city}
              </span>
            </div>
          </div>
          <div className="customer-registered">
            <CalendarDays size={17} />
            <span>Registered</span>
            <b>{selected.registered}</b>
          </div>
        </section>

        <section className="customer-detail-summary">
          {[
            {
              label: "Total Vehicles",
              value: selected.vehicles,
              note: "Registered vehicles",
              icon: Car,
              tone: "blue",
            },
            {
              label: "Total Repair Jobs",
              value: selected.jobs,
              note: "All service visits",
              icon: Wrench,
              tone: "violet",
            },
            {
              label: "Total Spent",
              value: formatLkr(selected.spent),
              note: "Lifetime value",
              icon: CircleDollarSign,
              tone: "green",
            },
            {
              label: "Outstanding Payments",
              value: formatLkr(selected.outstanding),
              note: selected.outstanding ? "Payment due" : "Account settled",
              icon: CreditCard,
              tone: selected.outstanding ? "orange" : "cyan",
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

        <section className="panel customer-tabs-card">
          <nav className="customer-tabs" aria-label="Customer details">
            {(["Overview", "Vehicles", "Repair History", "Invoices", "Payments"] as Tab[]).map(
              (tab) => (
                <button
                  className={activeTab === tab ? "active" : ""}
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                >
                  {tab}
                  {tab === "Vehicles" && <span>{selected.vehicles}</span>}
                  {tab === "Repair History" && <span>{selected.jobs}</span>}
                </button>
              ),
            )}
          </nav>
          <div className="customer-tab-content">
            {activeTab === "Overview" && <Overview customer={selected} detail={detail} loading={loadingDetail} />}
            {activeTab === "Vehicles" && <VehiclesTab vehicles={detail.vehiclesList} loading={loadingDetail} />}
            {activeTab === "Repair History" && <RepairTab repairs={detail.repairHistory} loading={loadingDetail} />}
            {activeTab === "Invoices" && <InvoicesTab invoices={detail.invoices} loading={loadingDetail} />}
            {activeTab === "Payments" && <PaymentsTab payments={detail.payments} loading={loadingDetail} />}
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="dashboard repair-page customer-page">
      <div className="repair-header customer-header">
        <div>
          <h2>Customer Management</h2>
          <p>Manage customer profiles, vehicles, repair history and account activity.</p>
        </div>
        {canManageCustomers && (
          <button className="new-job-button" onClick={() => openForm()}>
            <Plus size={16} /> Add New Customer
          </button>
        )}
      </div>
      <section className="repair-summary customer-summary">
        {[
          {
            label: "Total Customers",
            value: customers.length,
            note: "All registered accounts",
            icon: Users,
            tone: "blue",
          },
          {
            label: "Active Customers",
            value: customers.filter((item) => item.status === "Active").length,
            note: "Currently active",
            icon: UserCheck,
            tone: "green",
          },
          {
            label: "New This Month",
            value: customers.filter((item) => sameMonth(item.registered, new Date())).length,
            note: new Date().toLocaleDateString("en-GB", { month: "long", year: "numeric" }),
            icon: UserPlus,
            tone: "violet",
          },
          {
            label: "Pending Payments",
            value: customers.filter((item) => item.outstanding > 0).length,
            note: formatLkr(customers.reduce((sum, item) => sum + item.outstanding, 0)),
            icon: CreditCard,
            tone: "orange",
          },
        ].map(({ label, value, note, icon: Icon, tone }) => (
          <article key={label}>
            <span className={tone}>
              <Icon size={20} />
            </span>
            <div>
              <small>{label}</small>
              <strong>{value}</strong>
              <p>{note}</p>
            </div>
          </article>
        ))}
      </section>

      <section className="panel customer-panel">
        {loadError && (
          <div className="login-error" role="alert">
            <span>{loadError}</span>
            <button type="button" onClick={() => void loadCustomers()} disabled={loadingCustomers}>
              {loadingCustomers ? "Retrying…" : "Retry"}
            </button>
          </div>
        )}
        <div className="customer-filters">
          <label className="job-search">
            <Search size={15} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, phone number or email..."
            />
            {search && (
              <button onClick={() => setSearch("")}>
                <X size={13} />
              </button>
            )}
          </label>
          <label>
            <span>Customer Status</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option>All Statuses</option>
              <option>Active</option>
              <option>Inactive</option>
            </select>
            <ChevronDown size={13} />
          </label>
          <label>
            <span>Registration Date</span>
            <select value={dateFilter} onChange={(event) => setDateFilter(event.target.value)}>
              <option>All Registration Dates</option>
              <option>This Month</option>
              <option>This Year</option>
              <option>Before 2026</option>
            </select>
            <ChevronDown size={13} />
          </label>
          <button
            className="filter-button"
            onClick={() => {
              setSearch("");
              setStatusFilter("All Statuses");
              setDateFilter("All Registration Dates");
            }}
            title="Reset filters"
          >
            <Filter size={15} />
          </button>
        </div>
        <div className="repair-table-heading">
          <div>
            <h3>Customer Directory</h3>
            <p>
              {loadingCustomers
                ? "Loading customers…"
                : `Showing ${filteredCustomers.length} registered customers`}
            </p>
          </div>
          <button onClick={() => notify("Customer directory exported")}>
            <FileText size={14} /> Export
          </button>
        </div>
        <div className="table-scroll">
          <table className="repair-table customer-table">
            <thead>
              <tr>
                <th>Customer ID</th>
                <th>Name</th>
                <th>Phone</th>
                <th>Email</th>
                <th>Address</th>
                <th>Registered Date</th>
                <th>Total Vehicles</th>
                <th>Total Spent</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visibleCustomers.map((customer) => (
                <tr key={customer.id}>
                  <td>
                    <button className="inventory-code" onClick={() => openDetails(customer)}>
                      {customer.id}
                    </button>
                  </td>
                  <td>
                    <span className="customer-table-person">
                      <i style={{ background: `${customer.color}15`, color: customer.color }}>
                        {customer.initials}
                      </i>
                      <span>
                        <b>{customer.name}</b>
                        <small>{customer.type}</small>
                      </span>
                    </span>
                  </td>
                  <td>
                    <b>{customer.phone}</b>
                    {customer.altPhone && <small>{customer.altPhone}</small>}
                  </td>
                  <td>{customer.email}</td>
                  <td>
                    <b>{customer.address}</b>
                    <small>{customer.city}</small>
                  </td>
                  <td>{customer.registered}</td>
                  <td>
                    <span className="vehicle-count">
                      <Car size={13} /> {customer.vehicles}
                    </span>
                  </td>
                  <td>
                    <b>{formatLkr(customer.spent)}</b>
                    {customer.outstanding > 0 && (
                      <small className="outstanding-copy">
                        {formatLkr(customer.outstanding)} due
                      </small>
                    )}
                  </td>
                  {/*<td>
                    <CustomerStatus status={customer.status} />
                  </td>*/}
                  <td className="action-cell">
                    <button
                      className="row-menu"
                      onClick={() => setActionId(actionId === customer.id ? null : customer.id)}
                    >
                      <MoreHorizontal size={17} />
                    </button>
                    {actionId === customer.id && (
                      <div className="job-actions-menu customer-actions">
                        <button onClick={() => openDetails(customer)}>
                          <Eye size={14} /> View Customer
                        </button>
                        {canManageCustomers && (
                          <button onClick={() => openForm(customer)}>
                            <Edit3 size={14} /> Edit Customer
                          </button>
                        )}
                        {customer.status === "Active" && canManageSensitiveCustomers && (
                          <button className="danger" onClick={() => setDeactivateId(customer.id)}>
                            <Trash2 size={14} /> Deactivate
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {!filteredCustomers.length && (
                <tr>
                  <td colSpan={10} className="no-jobs">
                    <Users size={24} />
                    <b>{loadingCustomers ? "Loading customers…" : "No customers found"}</b>
                    <span>
                      {loadingCustomers
                        ? "Fetching customer records from the database."
                        : "Try changing or resetting the filters."}
                    </span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="repair-pagination">
          <span>
            Showing {filteredCustomers.length ? (safePage - 1) * pageSize + 1 : 0}–
            {Math.min(safePage * pageSize, filteredCustomers.length)} of {filteredCustomers.length}{" "}
            customers
          </span>
          <div>
            <button disabled={safePage === 1} onClick={() => setPage(safePage - 1)}>
              <ChevronLeft size={13} />
            </button>
            {Array.from({ length: pageCount }, (_, index) => index + 1).map((item) => (
              <button
                className={safePage === item ? "active" : ""}
                key={item}
                onClick={() => setPage(item)}
              >
                {item}
              </button>
            ))}
            <button disabled={safePage === pageCount} onClick={() => setPage(safePage + 1)}>
              <ChevronRight size={13} />
            </button>
          </div>
        </div>
      </section>

      {deactivateId && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={() => setDeactivateId(null)}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button className="modal-close" onClick={() => setDeactivateId(null)}>
              <X size={18} />
            </button>
            <span className="modal-icon customer-warning">
              <Trash2 size={22} />
            </span>
            <h3>Deactivate customer?</h3>
            <p>
              This customer will be unavailable for new jobs and invoices. Their vehicles and
              transaction history will be retained.
            </p>
            <div className="modal-actions">
              <button onClick={() => setDeactivateId(null)}>Cancel</button>
              <button className="danger-confirm" onClick={deactivateCustomer}>
                Deactivate Customer
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}


function Overview({
  customer,
  detail,
  loading,
}: {
  customer: Customer;
  detail: CustomerDetail;
  loading: boolean;
}) {
  const activity = [
    ...detail.repairHistory.slice(0, 2).map((job) => ({
      icon: Wrench,
      tone: "blue",
      title: `Repair job ${job.id} created`,
      text: `${job.service} for ${job.vehicle}`,
      when: job.date,
    })),
    ...detail.payments.slice(0, 2).map((p) => ({
      icon: CreditCard,
      tone: "green",
      title: "Payment received",
      text: `LKR ${p.amount.toLocaleString("en-LK")} for ${p.invoice}`,
      when: p.date,
    })),
  ].slice(0, 4);

  return (
    <div className="customer-overview-grid">
      <article className="customer-info-panel">
        <div className="customer-tab-heading">
          <div>
            <h3>Customer Information</h3>
            <p>Contact and account details</p>
          </div>
        </div>
        <dl>
          <div>
            <dt>
              <Users size={14} /> Full Name
            </dt>
            <dd>{customer.name}</dd>
          </div>
          <div>
            <dt>
              <Phone size={14} /> Primary Phone
            </dt>
            <dd>{customer.phone}</dd>
          </div>
          <div>
            <dt>
              <Phone size={14} /> Alternative Phone
            </dt>
            <dd>{customer.altPhone || "Not provided"}</dd>
          </div>
          <div>
            <dt>
              <Mail size={14} /> Email Address
            </dt>
            <dd>{customer.email || "Not provided"}</dd>
          </div>
          <div>
            <dt>
              <BriefcaseBusiness size={14} /> Customer Type
            </dt>
            <dd>{customer.type}</dd>
          </div>
          <div>
            <dt>
              <MapPin size={14} /> Address
            </dt>
            <dd>
              {[customer.address, customer.city].filter(Boolean).join(", ") || "Not provided"}
            </dd>
          </div>
        </dl>
        <div className="customer-notes">
          <span>Internal Notes</span>
          <p>{customer.notes || "No internal notes have been added."}</p>
        </div>
      </article>
      <article className="recent-activity-panel">
        <div className="customer-tab-heading">
          <div>
            <h3>Recent Activity</h3>
            <p>Latest customer interactions</p>
          </div>
        </div>
        <div className="activity-timeline">
          {loading ? (
            <div><div><b>Loading activity...</b></div></div>
          ) : activity.length === 0 ? (
            <div><div><b>No recent activity</b><p>Repairs and payments will appear here.</p></div></div>
          ) : (
            activity.map((item, i) => {
              const Icon = item.icon;
              return (
                <div key={i}>
                  <span className={item.tone}>
                    <Icon size={14} />
                  </span>
                  <div>
                    <b>{item.title}</b>
                    <p>{item.text}</p>
                    <small>{item.when || "-"}</small>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </article>
    </div>
  );
}

function VehiclesTab({ vehicles, loading }: { vehicles: CustomerVehicle[]; loading: boolean }) {
  return (
    <div>
      <div className="customer-tab-heading">
        <div>
          <h3>Registered Vehicles</h3>
          <p>Vehicles owned by this customer</p>
        </div>
      </div>
      {loading ? (
        <p>Loading vehicles...</p>
      ) : vehicles.length === 0 ? (
        <p>No vehicles registered for this customer.</p>
      ) : (
        <div className="customer-vehicle-grid">
          {vehicles.map((vehicle) => (
            <article key={vehicle.id ?? vehicle.reg}>
              <div className="vehicle-card-head">
                <span>
                  <Car size={22} />
                </span>
                <div>
                  <h4>{vehicle.vehicle}</h4>
                  <b>{vehicle.reg}</b>
                </div>
              </div>
              <dl>
                <div>
                  <dt>Year</dt>
                  <dd>{vehicle.year || "-"}</dd>
                </div>
                <div>
                  <dt>Type</dt>
                  <dd>{vehicle.type || "-"}</dd>
                </div>
                <div>
                  <dt>Colour</dt>
                  <dd>{vehicle.color || "-"}</dd>
                </div>
                <div>
                  <dt>Mileage</dt>
                  <dd>{vehicle.mileage || "-"}</dd>
                </div>
              </dl>
              <footer>
                <span>{vehicle.jobs} repair jobs</span>
                <span>Last visit: {vehicle.lastVisit || "-"}</span>
              </footer>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function RepairTab({ repairs, loading }: { repairs: CustomerRepair[]; loading: boolean }) {
  return (
    <div>
      <div className="customer-tab-heading">
        <div>
          <h3>Repair History</h3>
          <p>Service and repair jobs for all customer vehicles</p>
        </div>
      </div>
      <div className="table-scroll">
        <table className="customer-history-table">
          <thead>
            <tr>
              <th>Job ID</th>
              <th>Vehicle</th>
              <th>Repair Date</th>
              <th>Services</th>
              <th>Status</th>
              <th>Cost</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6}>Loading repair history...</td></tr>
            ) : repairs.length === 0 ? (
              <tr><td colSpan={6}>No repair history found.</td></tr>
            ) : (
              repairs.map((job) => (
                <tr key={job.numericId ?? job.id}>
                  <td><span className="inventory-code">{job.id}</span></td>
                  <td><span className="reg-plate">{job.vehicle}</span></td>
                  <td>{job.date || "-"}</td>
                  <td><b>{job.service}</b></td>
                  <td>
                    <span className={`job-status ${job.status === "Completed" ? "success" : "info"}`}>
                      <span />
                      {job.status}
                    </span>
                  </td>
                  <td><b>{formatLkr(job.cost)}</b></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function InvoicesTab({ invoices, loading }: { invoices: CustomerInvoice[]; loading: boolean }) {
  return (
    <div>
      <div className="customer-tab-heading">
        <div>
          <h3>Customer Invoices</h3>
          <p>Invoice totals and payment balances</p>
        </div>
      </div>
      <div className="table-scroll">
        <table className="customer-history-table">
          <thead>
            <tr>
              <th>Invoice Number</th>
              <th>Date</th>
              <th>Total</th>
              <th>Paid Amount</th>
              <th>Balance</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6}>Loading invoices...</td></tr>
            ) : invoices.length === 0 ? (
              <tr><td colSpan={6}>No invoices found.</td></tr>
            ) : (
              invoices.map((invoice) => {
                const balance = Number.isFinite(invoice.balance) ? invoice.balance : invoice.total - invoice.paid;
                return (
                  <tr key={invoice.numericId ?? invoice.number}>
                    <td><span className="inventory-code">{invoice.number}</span></td>
                    <td>{invoice.date || "-"}</td>
                    <td><b>{formatLkr(invoice.total)}</b></td>
                    <td className="paid-copy">{formatLkr(invoice.paid)}</td>
                    <td><b className={balance ? "balance-copy" : ""}>{formatLkr(balance)}</b></td>
                    <td>
                      <span className={`payment-status ${balance ? "partial" : "paid"}`}>
                        <i />
                        {balance ? (invoice.status || "Partially Paid") : "Paid"}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PaymentsTab({ payments, loading }: { payments: CustomerPayment[]; loading: boolean }) {
  return (
    <div>
      <div className="customer-tab-heading">
        <div>
          <h3>Payment History</h3>
          <p>Payments received from this customer</p>
        </div>
      </div>
      <div className="table-scroll">
        <table className="customer-history-table">
          <thead>
            <tr>
              <th>Payment Date</th>
              <th>Invoice</th>
              <th>Amount</th>
              <th>Method</th>
              <th>Reference</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6}>Loading payments...</td></tr>
            ) : payments.length === 0 ? (
              <tr><td colSpan={6}>No payments found.</td></tr>
            ) : (
              payments.map((payment) => (
                <tr key={payment.reference + payment.date + payment.amount}>
                  <td>{payment.date || "-"}</td>
                  <td><span className="inventory-code">{payment.invoice || "-"}</span></td>
                  <td><b className="paid-copy">{formatLkr(payment.amount)}</b></td>
                  <td>
                    <span className="payment-method">
                      <CreditCard size={13} /> {payment.method || "-"}
                    </span>
                  </td>
                  <td>{payment.reference || "-"}</td>
                  <td>
                    <span className="payment-status paid">
                      <i />
                      {payment.status || "Received"}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
