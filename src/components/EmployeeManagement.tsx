import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Filter,
  MoreHorizontal,
  Phone,
  Plus,
  Search,
  Shield,
  UserCheck,
  UserCog,
  UserRound,
  UserX,
  Users,
  X,
} from "lucide-react";
import { SearchableSelect } from "./SearchableSelect";
import { apiRequest } from "../lib/api";

type EmployeeDesignation = "Administrator" | "Manager" | "Cashier" | "Mechanic" | "Storekeeper" | "Other";
type EmployeeStatus = "Active" | "Inactive";
type Employee = {
  numericId: string;
  id: string; // code
  fullName: string;
  phone: string;
  designation: EmployeeDesignation;
  status: EmployeeStatus;
  userId: string | null;
  userName: string;
  userUsername: string;
  createdDate: string;
};
type LinkableUser = { id: string; name: string; username: string; role: string };
type Mode = "list" | "form" | "details";
type EmployeeFilter = "All Designations" | EmployeeDesignation;

const DESIGNATIONS: EmployeeDesignation[] = ["Administrator", "Manager", "Cashier", "Mechanic", "Storekeeper", "Other"];

function mapEmployee(row: any): Employee {
  return {
    numericId: String(row.numericId ?? row.id ?? ""),
    id: String(row.id ?? row.code ?? ""),
    fullName: String(row.fullName ?? ""),
    phone: String(row.phone ?? ""),
    designation: (DESIGNATIONS.includes(row.designation) ? row.designation : "Other") as EmployeeDesignation,
    status: row.status === "Inactive" ? "Inactive" : "Active",
    userId: row.userId ? String(row.userId) : null,
    userName: String(row.userName ?? ""),
    userUsername: String(row.userUsername ?? ""),
    createdDate: String(row.createdDate ?? ""),
  };
}

export default function EmployeeManagement({ notify }: { notify: (m: string) => void }) {
  const [items, setItems] = useState<Employee[]>([]);
  const [users, setUsers] = useState<LinkableUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<Mode>("list");
  const [selectedId, setSelectedId] = useState("");
  const [search, setSearch] = useState("");
  const [designation, setDesignation] = useState<EmployeeFilter>("All Designations");
  const [status, setStatus] = useState<"All Statuses" | EmployeeStatus>("All Statuses");
  const [menu, setMenu] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formDesignation, setFormDesignation] = useState<EmployeeDesignation>("Mechanic");
  const [formStatus, setFormStatus] = useState<EmployeeStatus>("Active");
  const [formUserId, setFormUserId] = useState<string | null>(null);

  const selected = items.find((x) => x.numericId === selectedId) ?? items[0] ?? null;

  async function loadEmployees(preferredId?: string) {
    try {
      const res = await apiRequest<{ data: any[] }>("/employees");
      const rows = (res.data ?? []).map(mapEmployee);
      setItems(rows);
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
  async function loadUsers() {
    try {
      const res = await apiRequest<{ data: any[] }>("/employees/linkable-users");
      setUsers((res.data ?? []).map((u: any) => ({ id: String(u.id), name: String(u.name ?? ""), username: String(u.username ?? ""), role: String(u.role ?? "User") })));
    } catch {
      setUsers([]);
    }
  }

  useEffect(() => {
    setLoading(true);
    void Promise.all([loadEmployees(), loadUsers()]).finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(
    () =>
      items.filter(
        (x) =>
          [x.fullName, x.phone, x.id, x.designation].some((v) => v.toLowerCase().includes(search.toLowerCase())) &&
          (designation === "All Designations" || x.designation === designation) &&
          (status === "All Statuses" || x.status === status),
      ),
    [items, search, designation, status],
  );

  const openDetails = (u: Employee) => { setSelectedId(u.numericId); setMenu(null); setMode("details"); window.scrollTo(0, 0); };
  const openForm = (u?: Employee) => {
    void loadUsers();
    if (u) {
      setEditingId(u.numericId);
      setSelectedId(u.numericId);
      setFormDesignation(u.designation);
      setFormStatus(u.status);
      setFormUserId(u.userId);
    } else {
      setEditingId(null);
      setFormDesignation("Mechanic");
      setFormStatus("Active");
      setFormUserId(null);
    }
    setMenu(null);
    setMode("form");
    window.scrollTo(0, 0);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const values = new FormData(e.currentTarget as HTMLFormElement);
    const fullName = String(values.get("fullName") ?? "").trim();
    const phone = String(values.get("phone") ?? "").trim();
    if (!fullName) { notify("Full name is required"); return; }
    if (!phone) { notify("Phone number is required"); return; }
    setSaving(true);
    try {
      const payload = { fullName, phone, designation: formDesignation, status: formStatus, userId: formUserId };
      const res = editingId
        ? await apiRequest<{ data: any }>(`/employees/${editingId}`, { method: "PUT", body: payload })
        : await apiRequest<{ data: any }>("/employees", { method: "POST", body: payload });
      const saved = mapEmployee(res.data);
      await loadEmployees(saved.numericId);
      setSelectedId(saved.numericId);
      setMode(editingId ? "details" : "list");
      notify(editingId ? `${saved.fullName} updated successfully` : "New employee record created");
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async () => {
    if (!selected || saving) return;
    setSaving(true);
    try {
      const nextActive = selected.status !== "Active";
      const res = await apiRequest<{ data: any }>(`/employees/${selected.numericId}/status`, { method: "PATCH", body: { active: nextActive } });
      const saved = mapEmployee(res.data);
      await loadEmployees(saved.numericId);
      setMenu(null);
      notify(`${saved.fullName} ${saved.status === "Active" ? "activated" : "deactivated"}`);
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const linkedUserLabel = (u: Employee) => {
    if (!u.userId) return "No system login account";
    if (u.userName) return `${u.userName}${u.userUsername ? ` (@${u.userUsername})` : ""}`;
    const found = users.find((x) => x.id === u.userId);
    return found ? `${found.name} (@${found.username})` : "Linked account";
  };

  if (mode === "form")
    return (
      <main className="dashboard repair-page employees-page">
        <div className="repair-subheader">
          <button className="back-button" onClick={() => setMode(editingId && selected ? "details" : "list")}><ArrowLeft size={17} /></button>
          <div>
            <span>Employees / {editingId ? selected?.id ?? "Employee" : "New Employee"}</span>
            <h2>{editingId ? "Edit Employee" : "Add New Employee"}</h2>
            <p>Employee records do not require a system login account. Link a user account optionally.</p>
          </div>
          <span className="draft-indicator">{editingId ? selected?.id ?? "Employee" : "EMP-#### · Automatic ID"}</span>
        </div>
        <form className="job-form employee-form" onSubmit={submit}>
          <section className="form-card">
            <div className="form-card-title">
              <span><UserRound size={19} /></span>
              <div>
                <h3>Personal Information</h3>
                <p>Employee contact and designation details.</p>
              </div>
            </div>
            <div className="form-grid form-grid-3">
              <Field label="Full Name" required>
                <input name="fullName" required defaultValue={editingId ? selected?.fullName : ""} placeholder="Full name" />
              </Field>
              <Field label="Phone Number" required>
                <input name="phone" required pattern="(?:0|\+94)[0-9 ]{9,12}" defaultValue={editingId ? selected?.phone : ""} placeholder="077 123 4567" />
              </Field>
              <Field label="Designation" required>
                <Select value={formDesignation} change={(e) => setFormDesignation(e.target.value as EmployeeDesignation)}>
                  {DESIGNATIONS.map((x) => (<option key={x}>{x}</option>))}
                </Select>
              </Field>
              <Field label="Employment Status">
                <Select value={formStatus} change={(e) => setFormStatus(e.target.value as EmployeeStatus)}>
                  <option>Active</option>
                  <option>Inactive</option>
                </Select>
              </Field>
              <Field label="Linked System User Account">
                <SearchableSelect
                  value={formUserId ?? ""}
                  onChange={(v) => setFormUserId(v || null)}
                  options={users.map((u) => ({ label: u.name, value: u.id, detail: `${u.role} · @${u.username}` }))}
                  placeholder="No system account"
                  noResultsMessage="No active users found"
                />
                <p className="field-hint">Optional. Leave unlinked if this employee does not sign in to the system.</p>
              </Field>
            </div>
          </section>
          <div className="form-actions">
            <button type="button" disabled={saving} onClick={() => setMode(editingId && selected ? "details" : "list")}>Cancel</button>
            <button className="primary-action" type="submit" disabled={saving}>
              <CheckCircle2 size={15} />
              {saving ? "Saving…" : editingId ? "Save Changes" : "Create Employee"}
            </button>
          </div>
        </form>
      </main>
    );

  if (mode === "details" && selected)
    return (
      <main className="dashboard repair-page employees-page">
        <div className="repair-subheader detail-header">
          <button className="back-button" onClick={() => setMode("list")}><ArrowLeft size={17} /></button>
          <div>
            <span>Employees / {selected.id}</span>
            <h2>{selected.fullName} <EmployeeStatusPill status={selected.status} /></h2>
            <p>{selected.designation} · Created {selected.createdDate || "—"}</p>
          </div>
          <div className="detail-actions">
            <button onClick={() => void toggleStatus()} className={selected.status === "Active" ? "danger-action" : ""} disabled={saving}>
              {selected.status === "Active" ? <UserX size={15} /> : <UserCheck size={15} />} {selected.status === "Active" ? "Deactivate" : "Activate"}
            </button>
            <button className="primary-action" onClick={() => openForm(selected)}><Edit3 size={15} /> Edit Employee</button>
          </div>
        </div>
        <section className="user-profile-hero">
          <span style={{ background: "#64748b15", color: "#64748b" }}>
            {selected.fullName.split(" ").slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "E"}
          </span>
          <div>
            <small>EMPLOYEE RECORD</small>
            <h3>{selected.fullName}</h3>
            <div><b><Phone size={13} />{selected.phone || "—"}</b></div>
          </div>
          <dl>
            <div><dt>Employee ID</dt><dd>{selected.id}</dd></div>
            <div><dt>Designation</dt><dd>{selected.designation}</dd></div>
            <div><dt>Employment Status</dt><dd><EmployeeStatusPill status={selected.status} /></dd></div>
            <div>
              <dt>System Account</dt>
              <dd>{selected.userId ? <><Shield size={13} /> {linkedUserLabel(selected)}</> : <em>No system login account</em>}</dd>
            </div>
            <div><dt>Created</dt><dd>{selected.createdDate || "—"}</dd></div>
          </dl>
        </section>
        <div className="repair-pagination">
          <span>Can record attendance <b>{selected.status === "Active" ? "now" : "when reactivated"}</b></span>
        </div>
      </main>
    );

  const activeCount = items.filter((x) => x.status === "Active").length;
  const inactiveCount = items.filter((x) => x.status === "Inactive").length;
  const noLoginCount = items.filter((x) => !x.userId).length;

  return (
    <main className="dashboard repair-page employees-page">
      <div className="repair-header">
        <div>
          <h2>Employee Management</h2>
          <p>Maintain employee records. Attendance can be recorded for employees even when they have no system login account.</p>
        </div>
        <button className="new-job-button" onClick={() => openForm()}><Plus size={16} /> Add Employee</button>
      </div>
      <section className="repair-summary">
        {[
          ["Total Employees", items.length, "All employee records", Users, "blue"],
          ["Active Employees", activeCount, "Eligible for attendance", UserCheck, "green"],
          ["Inactive Employees", inactiveCount, "Access disabled", UserX, "orange"],
          ["Without Login", noLoginCount, "No system account", UserCog, "violet"],
        ].map(([a, b, c, I, t]) => {
          const Icon = I as typeof Users;
          return (
            <article key={a as string}>
              <span className={t as string}><Icon size={20} /></span>
              <div>
                <small>{a as string}</small>
                <strong>{b as number}</strong>
                <p>{c as string}</p>
              </div>
            </article>
          );
        })}
      </section>
      <section className="panel entity-panel">
        <div className="user-filters">
          <label className="job-search">
            <Search size={15} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, phone or ID..." />
          </label>
          <FilterSelect label="Designation" value={designation} set={(v) => setDesignation(v as EmployeeFilter)} options={["All Designations", ...DESIGNATIONS]} />
          <FilterSelect label="Status" value={status} set={(v) => setStatus(v as "All Statuses" | EmployeeStatus)} options={["All Statuses", "Active", "Inactive"]} />
          <button className="filter-button" onClick={() => { setSearch(""); setDesignation("All Designations"); setStatus("All Statuses"); }}><Filter size={15} /></button>
        </div>
        <div className="repair-table-heading">
          <div>
            <h3>Employee Records</h3>
            <p>Showing {filtered.length} employees</p>
          </div>
        </div>
        <div className="table-scroll">
          <table className="repair-table employees-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Phone</th>
                <th>Designation</th>
                <th>Status</th>
                <th>System Account</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.numericId}>
                  <td>
                    <span className="customer-table-person">
                      <i style={{ background: "#64748b15", color: "#64748b" }}>
                        {u.fullName.split(" ").slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "E"}
                      </i>
                      <span>
                        <b>{u.fullName}</b>
                        <small>{u.id}</small>
                      </span>
                    </span>
                  </td>
                  <td>{u.phone || "—"}</td>
                  <td>
                    <span className={`role-badge ${u.designation.toLowerCase()}`}><Shield size={12} />{u.designation}</span>
                  </td>
                  <td><EmployeeStatusPill status={u.status} /></td>
                  <td>{u.userId ? <span style={{ color: "#166534", fontWeight: 600 }}>{u.userName || "Linked"}</span> : <span style={{ color: "#94a3b8" }}>No account</span>}</td>
                  <td className="action-cell">
                    <button className="row-menu" onClick={() => setMenu(menu === u.numericId ? null : u.numericId)}><MoreHorizontal size={17} /></button>
                    {menu === u.numericId && (
                      <div className="job-actions-menu">
                        <button onClick={() => openDetails(u)}><Eye size={14} /> View</button>
                        <button onClick={() => openForm(u)}><Edit3 size={14} /> Edit</button>
                        <button onClick={() => { setSelectedId(u.numericId); void (async () => { setMenu(null); /* toggle via details logic */ const target = items.find(x=>x.numericId===u.numericId); if(!target) return; setSelectedId(target.numericId); try{ setSaving(true); const nextActive = target.status !== "Active"; const res = await apiRequest<{data:any}>(`/employees/${target.numericId}/status`, {method:'PATCH', body:{active: nextActive}}); const saved = mapEmployee(res.data); await loadEmployees(saved.numericId); notify(`${saved.fullName} ${saved.status === "Active" ? "activated" : "deactivated"}`); } catch(err){ notify((err as Error).message);} finally{ setSaving(false);} })(); }}>
                          {u.status === "Active" ? <UserX size={14} /> : <UserCheck size={14} />} {u.status === "Active" ? "Deactivate" : "Activate"}
                        </button>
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
            <Users size={28} />
            <b>{loading ? "Loading employees…" : loadError ? "Unable to load employees" : "No employees found"}</b>
            <p>{loadError || "Try changing filters or add a new employee."}</p>
          </div>
        )}
        <div className="repair-pagination">
          <span>Showing {filtered.length ? 1 : 0}–{filtered.length} of {filtered.length} employees</span>
          <div><button disabled aria-label="Previous page"><ChevronLeft size={14} /></button><button className="active">1</button><button disabled aria-label="Next page"><ChevronRight size={14} /></button></div>
        </div>
      </section>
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
function Select({ value, change, children }: { value: string; change: (e: React.ChangeEvent<HTMLSelectElement>) => void; children: React.ReactNode }) {
  return <span className="job-select-wrap"><select value={value} onChange={change}>{children}</select><ChevronDown size={14} /></span>;
}
function FilterSelect({ label, value, set, options }: { label: string; value: string; set: (x: string) => void; options: string[] }) {
  return (
    <label>
      <span>{label}</span>
      <select value={value} onChange={(e) => set(e.target.value)}>{options.map((x) => (<option key={x}>{x}</option>))}</select>
      <ChevronDown size={13} />
    </label>
  );
}
function EmployeeStatusPill({ status }: { status: EmployeeStatus }) {
  return <span className={`payment-status ${status === "Active" ? "paid" : "unpaid"}`}><i />{status}</span>;
}
