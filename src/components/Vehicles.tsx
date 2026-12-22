import { FormEvent, useEffect, useMemo, useState } from "react";
import { SearchableSelect } from "./SearchableSelect";
import {
  ArrowLeft,
  Bike,
  CalendarDays,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  FileText,
  Filter,
  Fuel,
  MoreHorizontal,
  Palette,
  Plus,
  Search,
  Settings2,
  Truck,
  User,
  Wrench,
  X,
} from "lucide-react";

import { API_URL } from "../lib/api";

type Vehicle = {
  numericId: string;
  id: string;
  reg: string;
  customerId: string;
  customer: string;
  phone: string;
  type: string;
  brand: string;
  model: string;
  year: number | null;
  colour: string;
  fuel: string;
  chassis: string;
  engine: string;
  last: string;
  jobs: number;
};
type Mode = "list" | "form" | "details";
type Tab = "Overview" | "Repair History" | "Invoices";
type CustomerMode = "existing" | "new";

type CustomerOption = { id: string; name: string; phone?: string; email?: string };

const repairs = [
  { id: "JOB-0000", date: "—", service: "No repair history loaded", status: "Info", cost: 0 },
];
const invoices = [{ id: "INV-0000", date: "—", total: 0, balance: 0, status: "Info" }];
const lkr = (n: number) => `LKR ${n.toLocaleString("en-LK")}`;

function vehicleFromApi(row: any): Vehicle {
  return {
    numericId: String(row?.numericId ?? ""),
    id: String(row?.id ?? ""),
    reg: String(row?.reg ?? ""),
    customerId: String(row?.customerId ?? ""),
    customer: String(row?.customer ?? ""),
    phone: String(row?.phone ?? ""),
    type: String(row?.type ?? "Car"),
    brand: String(row?.brand ?? ""),
    model: String(row?.model ?? ""),
    year: row?.year == null || row?.year === "" ? null : Number(row.year),
    colour: String(row?.colour ?? ""),
    fuel: String(row?.fuel ?? ""),
    chassis: String(row?.chassis ?? ""),
    engine: String(row?.engine ?? ""),
    last: String(row?.last ?? ""),
    jobs: Number(row?.jobs ?? 0),
  };
}

export default function Vehicles({ notify }: { notify: (message: string) => void }) {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [mode, setMode] = useState<Mode>("list");
  const [selectedId, setSelectedId] = useState("");
  const [tab, setTab] = useState<Tab>("Overview");
  const [search, setSearch] = useState("");
  const [type, setType] = useState("All Types");
  const [brand, setBrand] = useState("All Brands");
  const [customer, setCustomer] = useState("All Customers");
  const [menu, setMenu] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");

  const [customerMode, setCustomerMode] = useState<CustomerMode>("existing");
  const [formCustomer, setFormCustomer] = useState("");
  const [formCustomerName, setFormCustomerName] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formReg, setFormReg] = useState("");
  const [formType, setFormType] = useState("Car");
  const [formBrand, setFormBrand] = useState("");
  const [formModel, setFormModel] = useState("");
  const [formYear, setFormYear] = useState<string>("");
  const [formColour, setFormColour] = useState("");
  const [formFuel, setFormFuel] = useState("Petrol");
  const [formChassis, setFormChassis] = useState("");
  const [formEngine, setFormEngine] = useState("");
  const [formNotes, setFormNotes] = useState("");

  const [customersList, setCustomersList] = useState<CustomerOption[]>([]);

  const selected = vehicles.find((v) => v.numericId === selectedId) ?? vehicles[0] ?? null;

  async function loadVehicles() {
    setLoading(true);
    setLoadError("");
    try {
      const res = await fetch(`${API_URL}/vehicles`, { credentials: "include" });
      const data = await res.json().catch(() => null);
      if (res.status === 401) {
        setLoadError("Your session expired. Sign in again to load vehicles.");
        return;
      }
      if (!res.ok || !data?.success) {
        setLoadError(data?.message || "Unable to load vehicles.");
        return;
      }
      const rows: Vehicle[] = (Array.isArray(data.data) ? data.data : []).map(vehicleFromApi);
      setVehicles(rows);
      setSelectedId((current) => (rows.some((v) => v.numericId === current) ? current : rows[0]?.numericId ?? ""));
    } catch {
      setLoadError("Unable to reach the server to load vehicles.");
    } finally {
      setLoading(false);
    }
  }

  async function loadCustomers() {
    try {
      const res = await fetch(`${API_URL}/repair-jobs/options`, { credentials: "include" });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.data?.customers)) {
        setCustomersList(data.data.customers);
        return;
      }
    } catch { }
    try {
      const res = await fetch(`${API_URL}/customers`, { credentials: "include" });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.data)) {
        const mapped = data.data.map((c: any) => ({
          id: String(c.numericId ?? c.id ?? ""),
          name: String(c.name ?? ""),
          phone: String(c.phone ?? ""),
          email: String(c.email ?? ""),
        }));
        setCustomersList(mapped);
      }
    } catch { }
  }

  useEffect(() => {
    void loadVehicles();
    void loadCustomers();
  }, []);

  const customerSelectOptions = useMemo(() => {
    const list = customersList.map((c) => ({
      label: c.name,
      value: c.id,
      detail: [c.phone, c.email].filter(Boolean).join(" • ") || undefined,
    }));
    list.sort((a, b) => {
      const aIsWalkIn = a.label.toLowerCase().includes("walk-in");
      const bIsWalkIn = b.label.toLowerCase().includes("walk-in");
      if (aIsWalkIn && !bIsWalkIn) return -1;
      if (!aIsWalkIn && bIsWalkIn) return 1;
      return a.label.localeCompare(b.label);
    });
    return list;
  }, [customersList]);

  const brandOptions = useMemo(
    () => ["All Brands", ...Array.from(new Set(vehicles.map((v) => v.brand).filter(Boolean))).sort()],
    [vehicles],
  );
  const customerOptions = useMemo(
    () => ["All Customers", ...Array.from(new Set(vehicles.map((v) => v.customer).filter(Boolean))).sort()],
    [vehicles],
  );

  const filtered = useMemo(
    () =>
      vehicles.filter((v) => {
        const term = search.toLowerCase();
        return (
          [v.reg, v.customer, v.brand, v.model].some((x) => String(x).toLowerCase().includes(term)) &&
          (brand === "All Brands" || v.brand === brand) &&
          (customer === "All Customers" || v.customer === customer) &&
          (type === "All Types" || v.type === type)
        );
      }),
    [vehicles, search, type, brand, customer],
  );

  const switchCustomerMode = (next: CustomerMode) => {
    if (editing) return;
    setCustomerMode(next);
    setFormError("");
    if (next === "new") {
      setFormCustomer("");
      setFormCustomerName("");
      setFormPhone("");
    } else {
      const first = customersList[0];
      setFormCustomer(first?.id ?? "");
      setFormCustomerName(first?.name ?? "");
      setFormPhone(first?.phone ?? "");
    }
  };

  const resetForm = (v?: Vehicle) => {
    setFormError("");
    if (v) {
      setCustomerMode("existing");
      setFormCustomer(v.customerId || "");
      setFormCustomerName(v.customer || "");
      setFormPhone(v.phone || "");
      setFormReg(v.reg || "");
      setFormType(v.type || "Car");
      setFormBrand(v.brand || "");
      setFormModel(v.model || "");
      setFormYear(v.year == null ? "" : String(v.year));
      setFormColour(v.colour || "");
      setFormFuel(v.fuel || "Petrol");
      setFormChassis(v.chassis || "");
      setFormEngine(v.engine || "");
      setFormNotes("");
    } else {
      setCustomerMode("existing");
      const first = customersList[0];
      setFormCustomer(first?.id ?? "");
      setFormCustomerName(first?.name ?? "");
      setFormPhone(first?.phone ?? "");
      setFormReg("");
      setFormType("Car");
      setFormBrand("");
      setFormModel("");
      setFormYear("");
      setFormColour("");
      setFormFuel("Petrol");
      setFormChassis("");
      setFormEngine("");
      setFormNotes("");
    }
  };

  const openDetails = (v: Vehicle) => {
    setSelectedId(v.numericId);
    setTab("Overview");
    setMenu(null);
    setMode("details");
    window.scrollTo(0, 0);
  };
  const openForm = (v?: Vehicle) => {
    if (v) {
      setSelectedId(v.numericId);
      resetForm(v);
    } else {
      resetForm();
    }
    setEditing(!!v);
    setMenu(null);
    setMode("form");
    window.scrollTo(0, 0);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setFormError("");
    if (customerMode === "existing" && !formCustomer) {
      setFormError("Please select a customer.");
      return;
    }
    if (customerMode === "new" && !formCustomerName.trim()) {
      setFormError("Customer name is required.");
      return;
    }
    if (customerMode === "new" && !formPhone.trim()) {
      setFormError("Customer phone number is required.");
      return;
    }
    if (!formReg.trim()) {
      setFormError("Registration number is required.");
      return;
    }
    if (!formBrand.trim()) {
      setFormError("Brand is required.");
      return;
    }

    setSaving(true);
    try {
      const payload: any = {
        registrationNumber: formReg.trim(),
        type: formType,
        brand: formBrand.trim(),
        model: formModel.trim(),
        year: formYear === "" ? null : Number(formYear),
        colour: formColour.trim(),
        fuel: formFuel,
        chassis: formChassis.trim(),
        engine: formEngine.trim(),
        notes: formNotes.trim(),
      };
      if (customerMode === "existing") {
        payload.customerId = formCustomer;
      } else {
        payload.customerName = formCustomerName.trim();
        payload.customerPhone = formPhone.trim();
      }

      const res = await fetch(
        editing && selected ? `${API_URL}/vehicles/${selected.numericId}` : `${API_URL}/vehicles`,
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setFormError(data?.message || "Unable to save vehicle.");
        return;
      }
      const saved = vehicleFromApi(data.data);
      setVehicles((items) => {
        const exists = items.some((v) => v.numericId === saved.numericId);
        if (exists) return items.map((v) => (v.numericId === saved.numericId ? saved : v));
        return [saved, ...items];
      });
      setSelectedId(saved.numericId);
      notify(editing ? `${saved.reg} updated successfully` : "Vehicle added successfully");
      // refresh customers so a newly-created customer appears next time
      if (customerMode === "new") void loadCustomers();
      setMode(editing ? "details" : "list");
    } catch {
      setFormError("Unable to reach the server. Please try again.");
    } finally {
      setSaving(false);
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
            <span>Vehicles / {editing && selected ? selected.reg : "New Vehicle"}</span>
            <h2>{editing ? "Edit Vehicle" : "Add New Vehicle"}</h2>
            <p>Register ownership, identification and technical information.</p>
          </div>
          <span className="draft-indicator">{editing && selected ? selected.reg : "New registration"}</span>
        </div>
        <form className="job-form" onSubmit={submit}>
          {formError && (
            <div className="login-error" role="alert">
              <span>{formError}</span>
            </div>
          )}

          <section className="form-card">
            <div className="form-card-title">
              <span>
                <User size={19} />
              </span>
              <div>
                <h3>Customer Information</h3>
                <p>Select an existing customer or register a new one for this vehicle.</p>
              </div>
            </div>

            {!editing && (
              <div className="form-grid">
                <div className="job-field wide">
                  <span>
                    Customer Type <em>*</em>
                  </span>
                  <div className="segmented-toggle">
                    <button
                      type="button"
                      className={customerMode === "existing" ? "active" : ""}
                      onClick={() => switchCustomerMode("existing")}
                    >
                      Existing Customer
                    </button>
                    <button
                      type="button"
                      className={customerMode === "new" ? "active" : ""}
                      onClick={() => switchCustomerMode("new")}
                    >
                      New Customer
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="form-grid form-grid-3">
              {customerMode === "existing" && !editing && (
                <div className="wide">
                  <SearchableSelect
                    label="Select Customer"
                    value={formCustomer}
                    onChange={(val) => {
                      setFormCustomer(val);
                      const matched = customersList.find((c) => String(c.id) === String(val));
                      if (matched) {
                        setFormCustomerName(matched.name);
                        setFormPhone(matched.phone ?? "");
                      }
                    }}
                    options={customerSelectOptions}
                    placeholder="Search customer by name or phone..."
                    required
                  />
                </div>
              )}

              <Field label="Customer Name" required>
                <input
                  required={customerMode === "new"}
                  value={formCustomerName}
                  disabled={editing || customerMode === "existing"}
                  onChange={(e) => setFormCustomerName(e.target.value)}
                  placeholder="Full name"
                  autoComplete="off"
                />
              </Field>
              <Field label="Phone Number" required>
                <input
                  required={customerMode === "new"}
                  value={formPhone}
                  disabled={editing || customerMode === "existing"}
                  onChange={(e) => setFormPhone(e.target.value)}
                  placeholder="07X XXX XXXX"
                  autoComplete="off"
                />
              </Field>
              {customerMode === "existing" && formCustomer && !editing && (
                <div className="supplier-new-actions wide">
                  <small>
                    Selected: <b>{formCustomerName || "Customer"}</b>
                    {formPhone ? ` | ${formPhone}` : ""}
                  </small>
                </div>
              )}
            </div>
          </section>

          <section className="form-card">
            <div className="form-card-title">
              <span>
                <Car size={19} />
              </span>
              <div>
                <h3>Vehicle Information</h3>
                <p>Fields marked with an asterisk are required.</p>
              </div>
            </div>
            <div className="form-grid form-grid-3">
              <Field label="Registration No." required>
                <input
                  required
                  value={formReg}
                  onChange={(e) => setFormReg(e.target.value)}
                  placeholder="e.g. CAA-4587"
                  pattern="[A-Za-z0-9 -]{3,30}"
                />
              </Field>
              <Field label="Vehicle Type" required>
                <Select value={formType} onChange={(e) => setFormType(e.target.value)}>
                  {["Car", "Van", "Lorry","jeep", "Other"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Brand" required>
                <input required value={formBrand} onChange={(e) => setFormBrand(e.target.value)} placeholder="e.g. Toyota" />
              </Field>
              <Field label="Model">
                <input value={formModel} onChange={(e) => setFormModel(e.target.value)} placeholder="e.g. Prius" />
              </Field>
              {/*<Field label="Manufactured Year">
                <input
                  type="number"
                  min="1900"
                  max="2100"
                  value={formYear}
                  onChange={(e) => setFormYear(e.target.value)}
                  placeholder="e.g. 2018"
                />
              </Field>
              <Field label="Colour">
                <input value={formColour} onChange={(e) => setFormColour(e.target.value)} placeholder="Vehicle colour" />
              </Field>
              <Field label="Fuel Type">
                <Select value={formFuel} onChange={(e) => setFormFuel(e.target.value)}>
                  {["Petrol", "Diesel", "Hybrid", "Electric", "Other"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Chassis No.">
                <input value={formChassis} onChange={(e) => setFormChassis(e.target.value)} placeholder="Chassis / VIN number" />
              </Field>
              <Field label="Engine No.">
                <input value={formEngine} onChange={(e) => setFormEngine(e.target.value)} placeholder="Engine number" />
              </Field>*/}
              <Field label="Notes" wide>
                <textarea value={formNotes} onChange={(e) => setFormNotes(e.target.value)} placeholder="Condition, accessories or customer requests..." />
              </Field>
            </div>
          </section>

          <div className="form-actions">
            <button type="button" onClick={() => setMode(editing ? "details" : "list")} disabled={saving}>
              Cancel
            </button>
            <button className="primary-action" type="submit" disabled={saving}>
              <CheckCircle2 size={15} /> {saving ? "Saving..." : editing ? "Save Changes" : "Save Vehicle"}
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
            <span>Vehicles / {selected.reg}</span>
            <h2>
              {[selected.brand, selected.model].filter(Boolean).join(" ") || "Vehicle"}{" "}
              <span className="entity-status active">Active</span>
            </h2>
            <p>
              {selected.reg} • {selected.type}
            </p>
          </div>
          <div className="detail-actions">
            <button onClick={() => notify(`Estimate workflow started for ${selected.reg}`)}>
              <FileText size={15} /> Create Estimate
            </button>
            <button onClick={() => notify(`Repair job started for ${selected.reg}`)}>
              <Wrench size={15} /> Create Repair Job
            </button>
            <button className="primary-action" onClick={() => openForm(selected)}>
              <Edit3 size={15} /> Edit Vehicle
            </button>
          </div>
        </div>
        <section className="entity-hero">
          <span className="entity-hero-icon">
            <Car size={34} />
          </span>
          <div>
            <small>{selected.type}</small>
            <h3>{[selected.brand, selected.model].filter(Boolean).join(" ") || "Vehicle"}</h3>
            <p>{selected.reg}</p>
          </div>
          <dl>
            <div>
              <dt>Owner</dt>
              <dd>{selected.customer || "—"}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>{selected.phone || "—"}</dd>
            </div>
            <div>
              <dt>Last Service</dt>
              <dd>{selected.last || "—"}</dd>
            </div>
            <div>
              <dt>Total Jobs</dt>
              <dd>{selected.jobs}</dd>
            </div>
          </dl>
        </section>
        <section className="panel customer-tabs-card">
          <nav className="customer-tabs">
            {(["Overview", "Repair History", "Invoices"] as Tab[]).map((x) => (
              <button className={tab === x ? "active" : ""} onClick={() => setTab(x)} key={x}>
                {x}
              </button>
            ))}
          </nav>
          <div className="customer-tab-content">
            {tab === "Overview" && (
              <div className="entity-overview">
                <article>
                  <div className="customer-tab-heading">
                    <div>
                      <h3>Vehicle Specifications</h3>
                      <p>Registration and technical information</p>
                    </div>
                  </div>
                  <dl className="entity-specs">
                    <Spec icon={Car} label="Registration" value={selected.reg} />
                    <Spec icon={Settings2} label="Brand / Model" value={[selected.brand, selected.model].filter(Boolean).join(" ") || "—"} />
                    {/*<Spec icon={CalendarDays} label="Manufactured Year" value={selected.year ? String(selected.year) : "—"} />
                    <Spec icon={Palette} label="Colour" value={selected.colour || "—"} />
                    <Spec icon={Fuel} label="Fuel Type" value={selected.fuel || "—"} />
                    <Spec icon={FileText} label="Chassis Number" value={selected.chassis || "—"} />
                    <Spec icon={Settings2} label="Engine Number" value={selected.engine || "—"} />*/}
                  </dl>
                </article>
                <article>
                  <div className="customer-tab-heading">
                    <div>
                      <h3>Owner Information</h3>
                      <p>Registered customer</p>
                    </div>
                  </div>
                  <div className="owner-card">
                    <span>
                      <User size={23} />
                    </span>
                    <h4>{selected.customer || "—"}</h4>
                    <p>{selected.phone || "—"}</p>
                  </div>
                </article>
              </div>
            )}
            {tab === "Repair History" && <HistoryTable rows={repairs as any} type="repair" notify={notify} />}
            {tab === "Invoices" && <HistoryTable rows={invoices as any} type="invoice" notify={notify} />}
          </div>
        </section>
      </main>
    );

  const total = vehicles.length;
  const carCount = vehicles.filter((v) => v.type === "Car").length;
  const bikeCount = vehicles.filter((v) => v.type === "Motorbike").length;
  const threeWheelCount = vehicles.filter((v) => v.type === "Three-Wheeler").length;

  return (
    <main className="dashboard repair-page entity-page">
      <div className="repair-header">
        <div>
          <h2>Vehicle Management</h2>
          <p>Register vehicles and review their complete garage history.</p>
        </div>
        <button className="new-job-button" onClick={() => openForm()}>
          <Plus size={16} /> Add Vehicle
        </button>
      </div>
      <section className="repair-summary">
        {[
          ["Total Vehicles", String(total), "All registered vehicles", Car, "blue"],
          ["Cars", String(carCount), total ? `${Math.round((carCount / total) * 100)}% of fleet` : "—", Car, "green"],
          ["Motorbikes", String(bikeCount), total ? `${Math.round((bikeCount / total) * 100)}% of fleet` : "—", Bike, "violet"],
          ["Three-Wheelers", String(threeWheelCount), total ? `${Math.round((threeWheelCount / total) * 100)}% of fleet` : "—", Truck, "orange"],
        ].map(([label, value, note, Icon, tone]) => (
          <article key={label as string}>
            <span className={tone as string}>
              <Icon size={20} />
            </span>
            <div>
              <small>{label as string}</small>
              <strong>{value as string}</strong>
              <p>{note as string}</p>
            </div>
          </article>
        ))}
      </section>
      <section className="panel entity-panel">
        <div className="entity-filters">
          <label className="job-search">
            <Search size={15} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search registration or customer..." />
            {search && (
              <button onClick={() => setSearch("")}>
                <X size={13} />
              </button>
            )}
          </label>
          <FilterSelect label="Customer" value={customer} set={setCustomer} options={customerOptions} />
          <FilterSelect label="Brand" value={brand} set={setBrand} options={brandOptions} />
          <button
            className="filter-button"
            onClick={() => {
              setSearch("");
              setType("All Types");
              setBrand("All Brands");
              setCustomer("All Customers");
            }}
            title="Clear filters"
          >
            <Filter size={15} />
          </button>
        </div>
        <div className="repair-table-heading">
          <div>
            <h3>Vehicle Directory</h3>
            <p>
              {loading ? "Loading vehicles..." : `Showing ${filtered.length} registered vehicles`}
              {loadError ? ` • ${loadError}` : ""}
            </p>
          </div>
        </div>
        <div className="table-scroll">
          <table className="repair-table vehicle-table">
            <thead>
              <tr>
                <th>Registration No.</th>
                <th>Customer</th>
                <th>Brand / Model</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((v) => (
                <tr key={v.numericId}>
                  <td>
                    <button className="reg-button" onClick={() => openDetails(v)}>
                      {v.reg}
                    </button>
                  </td>
                  <td>
                    <b>{v.customer || "—"}</b>
                    <small>{v.phone || "—"}</small>
                  </td>
                  <td>
                    <b>{[v.brand, v.model].filter(Boolean).join(" ") || "—"}</b>
                    <small>{v.colour || v.type}</small>
                  </td>
                  <td className="action-cell">
                    <button className="row-menu" onClick={() => setMenu(menu === v.numericId ? null : v.numericId)}>
                      <MoreHorizontal size={17} />
                    </button>
                    {menu === v.numericId && (
                      <div className="job-actions-menu">
                        <button onClick={() => openDetails(v)}>
                          <Eye size={14} /> View Vehicle
                        </button>
                        <button onClick={() => openForm(v)}>
                          <Edit3 size={14} /> Edit Vehicle
                        </button>
                        {/*<button onClick={() => notify(`Repair job started for ${v.reg}`)}>
                          <Wrench size={14} /> Create Repair Job
                        </button>*/}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ padding: 24, textAlign: "center", color: "#64748b" }}>
                    No vehicles found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="repair-pagination">
          <span>Showing 1–{filtered.length} of {filtered.length} vehicles</span>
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

function Field({ label, required, wide, children }: { label: string; required?: boolean; wide?: boolean; children: React.ReactNode }) {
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
  value: string | number;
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
function Spec({ icon: Icon, label, value }: { icon: typeof Car; label: string; value: string }) {
  return (
    <div>
      <dt>
        <Icon size={14} /> {label}
      </dt>
      <dd>{value}</dd>
    </div>
  );
}
function HistoryTable({
  rows,
  type,
  notify,
}: {
  rows: Record<string, string | number>[];
  type: string;
  notify: (m: string) => void;
}) {
  const keys = type === "repair" ? ["id", "date", "service", "status", "cost"] : ["id", "date", "total", "balance", "status"];
  return (
    <div>
      <div className="customer-tab-heading">
        <div>
          <p>Complete records linked to this vehicle</p>
        </div>
      </div>
      <div className="table-scroll">
        <table className="customer-history-table">
          <thead>
            <tr>
              {keys.map((k) => (
                <th key={k}>{k === "id" ? (type === "repair" ? "Job ID" : "Invoice") : k}</th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {keys.map((k) => (
                  <td key={k}>
                    {["cost", "amount", "total", "balance"].includes(k) ? (
                      <b>{lkr(Number(row[k]) || 0)}</b>
                    ) : k === "status" ? (
                      <span className={`entity-status ${String(row[k]).toLowerCase().replace(/ /g, "-")}`}>{row[k]}</span>
                    ) : (
                      <b>{row[k]}</b>
                    )}
                  </td>
                ))}
                <td>
                  <button className="row-menu" onClick={() => notify(`${row.id} opened`)}>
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
