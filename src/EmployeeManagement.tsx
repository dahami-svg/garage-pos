import { FormEvent, useMemo, useState } from "react";
import { nextEmployeeId, appUsers, employees, type Employee } from "./db";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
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
  UserPlus,
  X,
} from "lucide-react";
import { SearchableSelect } from "./SearchableSelect";

type Mode = "list" | "form" | "details";
type EmployeeFilter = "All Designations" | EmployeeDesignation;
import type { EmployeeDesignation, EmployeeStatus } from "./db";

export default function EmployeeManagement({
  notify,
}: {
  notify: (m: string) => void;
}) {
  const [items, setItems] = useState<Employee[]>(employees),
    [mode, setMode] = useState<Mode>("list"),
    [selectedId, setSelectedId] = useState(items[0]?.id ?? ""),
    [search, setSearch] = useState(""),
    [designation, setDesignation] = useState<EmployeeFilter>("All Designations"),
    [status, setStatus] = useState<"All Statuses" | EmployeeStatus>("All Statuses"),
    [menu, setMenu] = useState<string | null>(null),
    [editing, setEditing] = useState(false),
    [formDesignation, setFormDesignation] = useState<EmployeeDesignation>("Mechanic"),
    [formStatus, setFormStatus] = useState<EmployeeStatus>("Active"),
    [formUserId, setFormUserId] = useState<string | null>(null);
  const selected = items.find((x) => x.id === selectedId) ?? items[0];
  const filtered = useMemo(
    () =>
      items.filter(
        (x) =>
          [x.fullName, x.phone].some((v) =>
            v.toLowerCase().includes(search.toLowerCase()),
          ) &&
          (designation === "All Designations" || x.designation === designation) &&
          (status === "All Statuses" || x.status === status),
      ),
    [items, search, designation, status],
  );
  const openDetails = (u: Employee) => {
    setSelectedId(u.id);
    setMenu(null);
    setMode("details");
    window.scrollTo(0, 0);
  };
  const openForm = (u?: Employee) => {
    if (u) {
      setSelectedId(u.id);
      setFormDesignation(u.designation);
      setFormStatus(u.status);
      setFormUserId(u.userId);
    } else {
      setFormDesignation("Mechanic");
      setFormStatus("Active");
      setFormUserId(null);
    }
    setEditing(!!u);
    setMenu(null);
    setMode("form");
    window.scrollTo(0, 0);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const values = new FormData(e.currentTarget as HTMLFormElement);
    const fullName = String(values.get("fullName") ?? "").trim();
    const phone = String(values.get("phone") ?? "").trim();
    if (!fullName) {
      notify("Full name is required");
      return;
    }
    if (!phone) {
      notify("Phone number is required");
      return;
    }
    const now = new Date().toLocaleString("en-LK", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    if (editing && selected) {
      setItems((list) =>
        list.map((x) =>
          x.id === selected.id
            ? {
                ...x,
                fullName,
                phone,
                designation: formDesignation,
                status: formStatus,
                userId: formUserId,
              }
            : x,
        ),
      );
      notify(`${fullName} updated successfully`);
      setMode("details");
      return;
    }
    const id = nextEmployeeId();
    const newEmployee: Employee = {
      id,
      fullName,
      phone,
      designation: formDesignation,
      status: formStatus,
      userId: formUserId,
      createdDate: now,
    };
    setItems((list) => [newEmployee, ...list]);
    notify("New employee record created");
    setMode("list");
  };
  const toggleStatus = () => {
    setItems((list) =>
      list.map((x) =>
        x.id === selected.id
          ? { ...x, status: x.status === "Active" ? "Inactive" : "Active" }
          : x,
      ),
    );
    setMenu(null);
    notify(
      `${selected.fullName} ${
        selected.status === "Active" ? "deactivated" : "activated"
      }`,
    );
  };
  const designationOptions: EmployeeDesignation[] = [
    "Administrator",
    "Manager",
    "Cashier",
    "Mechanic",
    "Storekeeper",
    "Other",
  ];
  const activeUsers = appUsers.filter((u) => u.status === "Active");
  if (mode === "form")
    return (
      <main className="dashboard repair-page employees-page">
        <div className="repair-subheader">
          <button className="back-button" onClick={() => setMode(editing ? "details" : "list")}>
            <ArrowLeft size={17} />
          </button>
          <div>
            <span>Employees / {editing ? selected.id : "New Employee"}</span>
            <h2>{editing ? "Edit Employee" : "Add New Employee"}</h2>
            <p>
              Employee records do not require a system login account. Link a user account
              optionally.
            </p>
          </div>
          <span className="draft-indicator">
            {editing ? selected.id : "EMP-#### · Automatic ID"}
          </span>
        </div>
        <form className="job-form employee-form" onSubmit={submit}>
          <section className="form-card">
            <div className="form-card-title">
              <span>
                <UserRound size={19} />
              </span>
              <div>
                <h3>Personal Information</h3>
                <p>Employee contact and designation details.</p>
              </div>
            </div>
            <div className="form-grid form-grid-3">
              <Field label="Full Name" required>
                <input
                  name="fullName"
                  required
                  defaultValue={editing ? selected.fullName : ""}
                  placeholder="Full name"
                />
              </Field>
              <Field label="Phone Number" required>
                <input
                  name="phone"
                  required
                  pattern="(?:0|\+94)[0-9 ]{9,12}"
                  defaultValue={editing ? selected.phone : ""}
                  placeholder="077 123 4567"
                />
              </Field>
              <Field label="Designation" required>
                <Select
                  value={formDesignation}
                  change={(e) => setFormDesignation(e.target.value as EmployeeDesignation)}
                >
                  {designationOptions.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Employment Status">
                <Select
                  value={formStatus}
                  change={(e) => setFormStatus(e.target.value as EmployeeStatus)}
                >
                  <option>Active</option>
                  <option>Inactive</option>
                </Select>
              </Field>
              <Field label="Linked System User Account">
                <SearchableSelect
                  value={formUserId ?? ""}
                  onChange={(v) => setFormUserId(v || null)}
                  options={activeUsers.map((u) => ({
                    label: u.name,
                    value: u.id,
                    detail: `${u.role} · @${u.username}`,
                  }))}
                  placeholder="No system account"
                  noResultsMessage="No active users found"
                />
                <p className="field-hint">
                  Optional. Leave unlinked if this employee does not sign in to the system.
                </p>
              </Field>
            </div>
          </section>
          <div className="form-actions">
            <button type="button" onClick={() => setMode(editing ? "details" : "list")}>
              Cancel
            </button>
            <button className="primary-action" type="submit">
              <CheckCircle2 size={15} />
              {editing ? "Save Changes" : "Create Employee"}
            </button>
          </div>
        </form>
      </main>
    );
  if (mode === "details")
    return (
      <main className="dashboard repair-page employees-page">
        <div className="repair-subheader detail-header">
          <button className="back-button" onClick={() => setMode("list")}>
            <ArrowLeft size={17} />
          </button>
          <div>
            <span>Employees / {selected.id}</span>
            <h2>
              {selected.fullName} <EmployeeStatus status={selected.status} />
            </h2>
            <p>
              {selected.designation} · Created {selected.createdDate}
            </p>
          </div>
          <div className="detail-actions">
            <button
              onClick={() => setMenu(selected.status === "Active" ? "status" : null)}
              className={selected.status === "Active" ? "danger-action" : ""}
            >
              {selected.status === "Active" ? <UserX size={15} /> : <UserCheck size={15} />}{" "}
              {selected.status === "Active" ? "Deactivate" : "Activate"}
            </button>
            <button className="primary-action" onClick={() => openForm(selected)}>
              <Edit3 size={15} /> Edit Employee
            </button>
          </div>
        </div>
        <section className="user-profile-hero">
          <span style={{ background: "#64748b15", color: "#64748b" }}>
            {selected.fullName
              .split(" ")
              .slice(0, 2)
              .map((part) => part[0]?.toUpperCase() ?? "")
              .join("") || "E"}
          </span>
          <div>
            <small>EMPLOYEE RECORD</small>
            <h3>{selected.fullName}</h3>
            <div>
              <b>
                <Phone size={13} />
                {selected.phone}
              </b>
            </div>
          </div>
          <dl>
            <div>
              <dt>Employee ID</dt>
              <dd>{selected.id}</dd>
            </div>
            <div>
              <dt>Designation</dt>
              <dd>{selected.designation}</dd>
            </div>
            <div>
              <dt>Employment Status</dt>
              <dd>
                <EmployeeStatus status={selected.status} />
              </dd>
            </div>
            <div>
              <dt>System Account</dt>
              <dd>
                {selected.userId ? (
                  <>
                    <Shield size={13} />{" "}
                    {appUsers.find((u) => u.id === selected.userId)?.name ||
                      selected.userId}
                  </>
                ) : (
                  <em>No system login account</em>
                )}
              </dd>
            </div>
            <div>
              <dt>Created</dt>
              <dd>{selected.createdDate}</dd>
            </div>
          </dl>
        </section>
        <div className="repair-pagination">
          <span>
            Can record attendance <b>{selected.status === "Active" ? "now" : "when reactivated"}</b>
          </span>
        </div>
        {menu === "status" && (
          <EmployeeDialog
            type="status"
            employee={selected}
            close={() => setMenu(null)}
            statusAction={toggleStatus}
            notify={notify}
          />
        )}
      </main>
    );
  return (
    <main className="dashboard repair-page employees-page">
      <div className="repair-header">
        <div>
          <h2>Employee Management</h2>
          <p>
            Maintain employee records. Attendance can be recorded for employees even when
            they have no system login account.
          </p>
        </div>
        <button className="new-job-button" onClick={() => openForm()}>
          <Plus size={16} /> Add Employee
        </button>
      </div>
      <section className="repair-summary">
        {[
          [
            "Total Employees",
            items.length,
            "All employee records",
            Users,
            "blue",
          ],
          [
            "Active Employees",
            items.filter((x) => x.status === "Active").length,
            "Eligible for attendance",
            UserCheck,
            "green",
          ],
          [
            "Inactive Employees",
            items.filter((x) => x.status === "Inactive").length,
            "Access disabled",
            UserX,
            "orange",
          ],
          [
            "Without Login",
            items.filter((x) => !x.userId).length,
            "No system account",
            UserCog,
            "violet",
          ],
        ].map(([a, b, c, I, t]) => {
          const Icon = I as typeof Users;
          return (
            <article key={a as string}>
              <span className={t as string}>
                <Icon size={20} />
              </span>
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
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or phone..."
            />
          </label>
          <FilterSelect
            label="Designation"
            value={designation}
            set={(v) => setDesignation(v as EmployeeFilter)}
            options={["All Designations", ...designationOptions]}
          />
          <FilterSelect
            label="Status"
            value={status}
            set={(v) => setStatus(v as "All Statuses" | EmployeeStatus)}
            options={["All Statuses", "Active", "Inactive"]}
          />
          <button
            className="filter-button"
            onClick={() => {
              setSearch("");
              setDesignation("All Designations");
              setStatus("All Statuses");
            }}
          >
            <Filter size={15} />
          </button>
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
                <tr key={u.id}>
                  <td>
                    <span className="customer-table-person">
                      <i style={{ background: "#64748b15", color: "#64748b" }}>
                        {u.fullName
                          .split(" ")
                          .slice(0, 2)
                          .map((part) => part[0]?.toUpperCase() ?? "")
                          .join("") || "E"}
                      </i>
                      <span>
                        <b>{u.fullName}</b>
                        <small>#{u.id.replace("EMP-", "")}</small>
                      </span>
                    </span>
                  </td>
                  <td>{u.phone}</td>
                  <td>
                    <span className={`role-badge ${u.designation.toLowerCase()}`}>
                      <Shield size={12} />
                      {u.designation}
                    </span>
                  </td>
                  <td>
                    <EmployeeStatus status={u.status} />
                  </td>
                  <td>
                    {u.userId ? (
                      <span title="Linked system account">
                        <Shield size={12} />{" "}
                        {appUsers.find((a) => a.id === u.userId)?.name ?? u.userId}
                      </span>
                    ) : (
                      <em>None</em>
                    )}
                  </td>
                  <td className="action-cell">
                    <button
                      className="row-menu"
                      onClick={() => setMenu(menu === u.id ? null : u.id)}
                    >
                      <MoreHorizontal size={17} />
                    </button>
                    {menu === u.id && (
                      <div className="job-actions-menu">
                        <button onClick={() => openDetails(u)}>
                          <Eye size={14} /> View Details
                        </button>
                        <button onClick={() => openForm(u)}>
                          <Edit3 size={14} /> Edit Employee
                        </button>
                        <button
                          onClick={() => {
                            setSelectedId(u.id);
                            setMenu("status");
                          }}
                        >
                          {u.status === "Active" ? (
                            <>
                              <UserX size={14} /> Deactivate
                            </>
                          ) : (
                            <>
                              <UserCheck size={14} /> Activate
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={6} className="no-jobs">
                    <Users size={24} />
                    <b>No employees found</b>
                    <span>Try changing or resetting the filters.</span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="repair-pagination">
          <span>
            Showing 1–{filtered.length} of {filtered.length} employees
          </span>
          <div>
            <button disabled>‹</button>
            <button className="active">1</button>
            <button>›</button>
          </div>
        </div>
      </section>
      {menu === "status" && (
        <EmployeeDialog
          type="status"
          employee={selected}
          close={() => setMenu(null)}
          statusAction={toggleStatus}
          notify={notify}
        />
      )}
    </main>
  );
}
function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="job-field">
      <span>
        {label} {required && <em>*</em>}
      </span>
      {children}
    </label>
  );
}
function Select({
  value,
  change,
  children,
}: {
  value: string;
  change: React.ChangeEventHandler<HTMLSelectElement>;
  children: React.ReactNode;
}) {
  return (
    <span className="job-select-wrap">
      <select value={value} onChange={change}>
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
function EmployeeStatus({ status }: { status: EmployeeStatus }) {
  return (
    <span className={`customer-status ${status.toLowerCase()}`}>
      <i />
      {status}
    </span>
  );
}
function EmployeeDialog({
  type,
  employee,
  close,
  statusAction,
  notify,
}: {
  type: "status";
  employee: Employee;
  close: () => void;
  statusAction: () => void;
  notify: (m: string) => void;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={close}>
      <div className="modal-card sales-modal" onMouseDown={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={close}>
          <X size={18} />
        </button>
        <span className="modal-icon">
          {employee.status === "Active" ? <UserCog size={22} /> : <UserCheck size={22} />}
        </span>
        <h3>
          {employee.status === "Active" ? "Deactivate Employee?" : "Activate Employee?"}
        </h3>
        <p>
          {employee.status === "Active"
            ? "This employee will be marked inactive and will not appear in active attendance."
            : "This employee will be marked active and can have attendance recorded."}
        </p>
        <div className="modal-actions">
          <button onClick={close}>Cancel</button>
          <button onClick={statusAction}>
            {employee.status === "Active" ? "Deactivate" : "Activate"}
          </button>
        </div>
      </div>
    </div>
  );
}
