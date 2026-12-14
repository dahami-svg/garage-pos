
import { useEffect, useMemo, useState } from "react";
import { type Employee } from "./db";
import { SearchableSelect } from "./SearchableSelect";
import { formatDisplayDate } from "./dateFormat";
import { DateInput } from "./DateInput";
import { apiRequest } from "./api";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Filter,
  MoreHorizontal,
  Phone,
  Plus,
  RefreshCw,
  Save,
  Search,
  Shield,
  User,
  UserCheck,
  UserCog,
  UserRound,
  UserX,
  Users,
  X,
} from "lucide-react";

const API_URL = "http://localhost:5000/api";

function mapAttendanceEmployee(row: any): Employee {
  return {
    id: String(row.numericId ?? row.id ?? ""),
    fullName: String(row.fullName ?? row.full_name ?? ""),
    phone: String(row.phone ?? ""),
    designation: String(row.designation ?? "Other") as Employee["designation"],
    status: row.status === "Inactive" || row.is_active === false ? "Inactive" : "Active",
    userId: row.userId ? String(row.userId) : row.user_id ? String(row.user_id) : null,
    createdDate: String(row.createdDate ?? row.created_at ?? ""),
  };
}

type AttendanceRecord = {
  id: string;
  attendance_code: string;
  employee_id: string;
  employee_name: string;
  attendance_date: string;
  time_in: string | null;
  time_out: string | null;
  remarks: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};
type TodayStatus = "Present" | "Checked Out" | "Absent" | "Incomplete";
type View = "record" | "list";
type Message = { text: string; type: "success" | "error" } | null;

function initialsOf(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "E";
}

export default function EmployeeAttendance() {
  const [view, setView] = useState<View>("list"),
    [employeesList, setEmployeesList] = useState<Employee[]>([]),
    [search, setSearch] = useState(""),
    [designationFilter, setDesignationFilter] = useState<string>("All"),
    [statusFilter, setStatusFilter] = useState<TodayStatus | "All">("All"),
    [date, setDate] = useState(""),
    [timeIn, setTimeIn] = useState(""),
    [timeOut, setTimeOut] = useState(""),
    [remarks, setRemarks] = useState(""),
    [records, setRecords] = useState<AttendanceRecord[]>([]),
    [message, setMessage] = useState<Message>(null),
    [loading, setLoading] = useState(false),
    [editingId, setEditingId] = useState<string | null>(null),
    [editTimeOut, setEditTimeOut] = useState(""),
    [editRemarks, setEditRemarks] = useState(""),
    [selectedEmployeeId, setSelectedEmployeeId] = useState("");

  const activeEmployees = useMemo(
    () =>
      employeesList.filter((e) => e.status === "Active").sort((a, b) =>
        a.fullName.localeCompare(b.fullName),
      ),
    [employeesList],
  );

  const designationOptions = useMemo(
    () =>
      Array.from(
        new Set(activeEmployees.map((e) => e.designation)),
      ).sort(),
    [activeEmployees],
  );

  const selectedEmployee = activeEmployees.find((e) => e.id === selectedEmployeeId);
  const employeeOptions = useMemo(
    () =>
      activeEmployees.map((e) => ({
        label: e.fullName,
        value: e.id,
        detail: `${e.designation} · ${e.phone}`,
      })),
    [activeEmployees],
  );

  const today = useMemo(() => todayDate(), []);
  const todayRecords = useMemo(
    () => records.filter((r) => r.attendance_date === today),
    [records, today],
  );
  const recordByEmployee = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    todayRecords.forEach((r) => map.set(r.employee_id, r));
    return map;
  }, [todayRecords]);

  type TodayRow = {
    employeeId: string;
    employeeName: string;
    designation: string;
    date: string;
    timeIn: string | null;
    timeOut: string | null;
    status: TodayStatus;
    recordId: string | null;
  };

  const todayRows = useMemo<TodayRow[]>(() => {
    return activeEmployees.map((e) => {
      const rec = recordByEmployee.get(e.id);
      if (!rec) {
        return {
          employeeId: e.id,
          employeeName: e.fullName,
          designation: e.designation,
          date: today,
          timeIn: null,
          timeOut: null,
          status: "Absent" as TodayStatus,
          recordId: null,
        };
      }
      if (!rec.time_in) {
        return {
          employeeId: e.id,
          employeeName: e.fullName,
          designation: e.designation,
          date: rec.attendance_date,
          timeIn: null,
          timeOut: rec.time_out,
          status: "Incomplete" as TodayStatus,
          recordId: rec.id,
        };
      }
      if (rec.time_in && rec.time_out) {
        return {
          employeeId: e.id,
          employeeName: e.fullName,
          designation: e.designation,
          date: rec.attendance_date,
          timeIn: rec.time_in,
          timeOut: rec.time_out,
          status: "Checked Out" as TodayStatus,
          recordId: rec.id,
        };
      }
      return {
        employeeId: e.id,
        employeeName: e.fullName,
        designation: e.designation,
        date: rec.attendance_date,
        timeIn: rec.time_in,
        timeOut: null,
        status: "Present" as TodayStatus,
        recordId: rec.id,
      };
    });
  }, [activeEmployees, recordByEmployee, today]);

  const summary = useMemo(() => {
    const totalActive = activeEmployees.length;
    const presentToday = todayRows.filter(
      (r) => r.status === "Present" || r.status === "Checked Out",
    ).length;
    const notCheckedOut = todayRows.filter((r) => r.status === "Present").length;
    const absentToday = todayRows.filter((r) => r.status === "Absent").length;
    return { totalActive, presentToday, notCheckedOut, absentToday };
  }, [activeEmployees, todayRows]);

  const filteredTodayRows = useMemo(() => {
    const term = search.toLowerCase();
    return todayRows.filter((r) => {
      const match =
        r.employeeName.toLowerCase().includes(term) ||
        r.employeeId.toLowerCase().includes(term) ||
        r.designation.toLowerCase().includes(term);
      const byDesignation =
        designationFilter === "All" || r.designation === designationFilter;
      const byStatus =
        statusFilter === "All" || r.status === statusFilter;
      return match && byDesignation && byStatus;
    });
  }, [todayRows, search, designationFilter, statusFilter]);

  useEffect(() => {
    setDate(todayDate());
    if (!timeIn) setTimeIn(nowTime());
    void loadRecords();
    void loadEmployees();
  }, []);

  async function loadEmployees() {
    try {
      const res = await apiRequest<{ data: any[] }>("/employees");
      const rows = (res.data ?? []).map(mapAttendanceEmployee);
      setEmployeesList(rows);
      setSelectedEmployeeId((current) => {
        if (current && rows.some((e) => String(e.id) === current && e.status === "Active")) return current;
        const firstActive = rows.find((e) => e.status === "Active");
        return firstActive ? String(firstActive.id) : "";
      });
    } catch {
      // Keep the list empty; attendance records can still load.
    }
  }

  function todayDate(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate(),
    ).padStart(2, "0")}`;
  }
  function nowTime(): string {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, "0")}:${String(
      d.getMinutes(),
    ).padStart(2, "0")}`;
  }

  async function loadRecords() {
    try {
      const res = await fetch(`${API_URL}/attendances`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Unable to load attendance records.");
      const data = await res.json();
      setRecords(Array.isArray(data.data) ? data.data : []);
    } catch (error) {
      setMessage({
        text: error instanceof Error ? error.message : "Unable to load attendance records.",
        type: "error",
      });
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    if (!selectedEmployee) {
      setMessage({ text: "Please select an employee.", type: "error" });
      return;
    }
    if (!date) {
      setMessage({ text: "Please select an attendance date.", type: "error" });
      return;
    }
    if (!timeIn) {
      setMessage({ text: "Time In is required.", type: "error" });
      return;
    }
    if (timeOut && timeOut < timeIn) {
      setMessage({
        text: "Time Out cannot be earlier than Time In.",
        type: "error",
      });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/attendances`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          employee_id: selectedEmployee.id,
          employee_name: selectedEmployee.fullName,
          attendance_date: date,
          time_in: timeIn,
          time_out: timeOut || undefined,
          remarks: remarks || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setMessage({
          text: data.message || "Unable to record attendance.",
          type: "error",
        });
        return;
      }
      setMessage({
        text: `Attendance recorded for ${selectedEmployee.fullName}.`,
        type: "success",
      });
      setTimeOut("");
      setRemarks("");
      await loadRecords();
      setView("list");
    } catch (error) {
      setMessage({
        text:
          error instanceof Error
            ? error.message
            : "Unable to connect to the server.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdateTimeOut(recordId: string) {
    setMessage(null);
    const record = records.find((r) => r.id === recordId);
    if (!record) return;
    const out = editTimeOut || record.time_out || undefined;
    if (out && out < (record.time_in || "")) {
      setMessage({ text: "Time Out cannot be earlier than Time In.", type: "error" });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/attendances/${recordId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          time_out: out || null,
          remarks: editRemarks || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setMessage({
          text: data.message || "Unable to update attendance.",
          type: "error",
        });
        return;
      }
      setMessage({ text: "Departure time updated successfully.", type: "success" });
      setEditingId(null);
      await loadRecords();
    } catch (error) {
      setMessage({
        text: error instanceof Error ? error.message : "Unable to update attendance.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  function hasSystemAccount(employee: Employee | undefined): boolean {
    return !!employee?.userId;
  }

  function statusChip(status: TodayStatus) {
    const tone =
      status === "Checked Out"
        ? "success"
        : status === "Present"
          ? "info"
          : status === "Absent"
            ? "danger"
            : "warning";
    return (
      <span className={`status-chip ${tone}`}>
        <span />
        {status}
      </span>
    );
  }

  return (
    <main className="dashboard repair-page attendance-page">
      <div className="repair-header">
        <div>
          <h2>Employee Attendance</h2>
          <p>
            Record arrival and departure times for active employees. A system login
            account is not required.
          </p>
        </div>
        <div style={{ display: "flex", gap: "10px", alignItems: "flex-end" }}>
          <button
            className="primary-action"
            onClick={() => {
              setView("record");
              setEditingId(null);
              setMessage(null);
            }}
          >
            <Plus size={15} /> Record Attendance
          </button>
          <button
            className="outline-action"
            onClick={loadRecords}
            disabled={loading}
          >
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`toast toast-${message.type}`}
          role="alert"
        >
          {message.type === "success" ? <Check size={14} /> : <AlertTriangle size={14} />}
          {message.text}
        </div>
      )}

      <section className="panel entity-panel">
        <div className="repair-summary">
          {[
            [
              "Total Active Employees",
              summary.totalActive,
              "Eligible for attendance",
              Users,
              "blue",
            ],
            [
              "Present Today",
              summary.presentToday,
              "Checked in today",
              UserCheck,
              "green",
            ],
            [
              "Not Yet Checked Out",
              summary.notCheckedOut,
              "Still on shift",
              Clock3,
              "orange",
            ],
            [
              "Absent Today",
              summary.absentToday,
              "No record today",
              UserX,
              "red",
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
        </div>

        <div className="repair-table-heading">
          <div>
            <h3>Today&rsquo;s Attendance ({formatDisplayDate(today)})</h3>
            <p>
              {filteredTodayRows.length} of {activeEmployees.length} active employees
            </p>
          </div>
          <div className="user-filters" style={{ marginTop: "10px" }}>
            <label className="job-search">
              <Search size={15} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search employee name, ID or designation..."
              />
            </label>
            <FilterSelect
              label="Designation"
              value={designationFilter}
              set={setDesignationFilter}
              options={["All", ...designationOptions]}
            />
            <FilterSelect
              label="Status"
              value={statusFilter}
              set={(v) => setStatusFilter(v as TodayStatus | "All")}
              options={["All", "Present", "Checked Out", "Absent", "Incomplete"]}
            />
            <button
              className="filter-button"
              onClick={() => {
                setSearch("");
                setDesignationFilter("All");
                setStatusFilter("All");
              }}
            >
              <Filter size={15} />
            </button>
          </div>
        </div>
        <div className="table-scroll">
          <table className="repair-table attendance-table">
            <thead>
              <tr>
                <th>Employee ID</th>
                <th>Employee Name</th>
                <th>Designation</th>
                <th>Date</th>
                <th>Time In</th>
                <th>Time Out</th>
                <th>Attendance Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredTodayRows.map((r) => {
                const isEditing = editingId === r.recordId;
                return (
                  <tr key={r.employeeId}>
                    <td>
                      <span className="customer-table-person">
                        <i style={{ background: "#64748b15", color: "#64748b" }}>
                          {initialsOf(r.employeeName)}
                        </i>
                        <span>
                          <b>{r.employeeName}</b>
                          <small>#{r.employeeId.replace("EMP-", "")}</small>
                        </span>
                      </span>
                    </td>
                    <td>{r.employeeName}</td>
                    <td>{r.designation}</td>
                    <td>{formatDisplayDate(r.date)}</td>
                    <td>{r.timeIn || "—"}</td>
                    <td>
                      {isEditing ? (
                        <input
                          type="time"
                          value={editTimeOut}
                          onChange={(e) => setEditTimeOut(e.target.value)}
                          autoFocus
                        />
                      ) : (
                        r.timeOut || <em>Not recorded</em>
                      )}
                    </td>
                    <td>{statusChip(r.status)}</td>
                    <td className="action-cell">
                      {r.status === "Absent" ? (
                        <button
                          onClick={() => {
                            setSelectedEmployeeId(r.employeeId);
                            setDate(r.date);
                            setTimeIn(nowTime());
                            setView("record");
                          }}
                        >
                          <Plus size={14} /> Check In
                        </button>
                      ) : r.status === "Present" && !isEditing ? (
                        <button
                          onClick={() => {
                            const rec = recordByEmployee.get(r.employeeId);
                            setEditingId(r.recordId);
                            setEditTimeOut(rec?.time_out || "");
                            setEditRemarks(rec?.remarks || "");
                          }}
                        >
                          <Clock3 size={14} /> Time Out
                        </button>
                      ) : isEditing ? (
                        <>
                          <button
                            onClick={() => handleUpdateTimeOut(r.recordId!)}
                            disabled={loading}
                          >
                            <Check size={13} /> Save
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null);
                              setEditTimeOut("");
                              setEditRemarks("");
                            }}
                          >
                            <X size={13} /> Cancel
                          </button>
                        </>
                      ) : (
                        <span>
                          <Clock3 size={12} /> {r.timeOut}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!filteredTodayRows.length && (
                <tr>
                  <td colSpan={8} className="no-jobs">
                    <Users size={24} />
                    <b>No employees match</b>
                    <span>Try changing the search or filters.</span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {view === "record" && (
        <section className="panel entity-panel" style={{ marginTop: "20px" }}>
          <div className="repair-table-heading">
            <div>
              <h3>Record Attendance</h3>
              <p>Select an employee and record their arrival time.</p>
            </div>
          </div>
          <form className="job-form attendance-form" onSubmit={handleSave}>
            <section className="form-card">
              <div className="form-card-title">
                <span>
                  <UserRound size={19} />
                </span>
                <div>
                  <h3>Employee Details</h3>
                  <p>Choose the employee and shift details.</p>
                </div>
              </div>
              <div className="form-grid form-grid-3">
                <Field label="Employee" required>
                  <SearchableSelect
                    value={selectedEmployeeId}
                    onChange={(v) => {
                      setSelectedEmployeeId(v);
                    }}
                    options={employeeOptions}
                    placeholder="Select employee..."
                    required
                  />
                  {!selectedEmployee && (
                    <p className="field-hint">
                      Choose an active employee. Mechanics without a system login can be
                      selected too.
                    </p>
                  )}
                </Field>
                <Field label="Attendance Date" required>
                  <DateInput value={date} onChange={setDate} required />
                </Field>
                <Field label="Time In" required>
                  <input
                    type="time"
                    value={timeIn}
                    onChange={(e) => setTimeIn(e.target.value)}
                    required
                  />
                </Field>
                <Field label="Time Out">
                  <input
                    type="time"
                    value={timeOut}
                    onChange={(e) => setTimeOut(e.target.value)}
                    placeholder="Leave blank to record later"
                  />
                  <p className="field-hint">
                    Optional. Enter the departure time now or update the record later.
                  </p>
                </Field>
                <Field label="Remarks">
                  <textarea
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Optional notes (e.g. late arrival, half day)"
                    rows={2}
                  />
                </Field>
                <Field label="System Account">
                  <span>
                    {selectedEmployee ? (
                      hasSystemAccount(selectedEmployee) ? (
                        <span>
                          <Shield size={12} /> Linked to system account
                        </span>
                      ) : (
                        <span>
                          <UserCog size={12} /> No system login account
                        </span>
                      )
                    ) : (
                      <em>Select an employee to see account status</em>
                    )}
                  </span>
                </Field>
              </div>
            </section>
            <div className="form-actions">
              <button
                type="button"
                className="outline-action"
                onClick={() => {
                  setView("list");
                  setEditingId(null);
                  setMessage(null);
                }}
              >
                Back to List
              </button>
              <button
                className="primary-action"
                type="submit"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <span className="btn-spinner" /> Saving…
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={15} /> Save Attendance
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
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
    </label>
  );
}
