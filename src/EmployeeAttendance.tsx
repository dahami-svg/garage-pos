
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { employees, appUsers, type Employee } from "./db";
import { SearchableSelect } from "./SearchableSelect";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Edit3,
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

type AttendanceStatus = "Present" | "Absent" | "Leave";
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
  const [view, setView] = useState<View>("record"),
    [employeesList, setEmployeesList] = useState<Employee[]>([]),
    [search, setSearch] = useState(""),
    [statusFilter, setStatusFilter] = useState<"All" | AttendanceStatus>("All"),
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

  const filteredRecords = useMemo(() => {
    const term = search.toLowerCase();
    return records.filter((r) => {
      const match =
        r.employee_name.toLowerCase().includes(term) ||
        r.employee_id.toLowerCase().includes(term);
      const byStatus =
        statusFilter === "All" ||
        (r.time_in && !r.time_out ? "Present" : r.time_out ? "Present" : "Absent") ===
          statusFilter;
      return match && byStatus;
    });
  }, [records, search, statusFilter]);

  useEffect(() => {
    setDate(todayDate());
    if (!timeIn) setTimeIn(nowTime());
    loadRecords();
  }, []);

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

  function hasSystemAccount(employeeId: string): boolean {
    return appUsers.some((u) => u.id === employeeId && u.status === "Active");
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

      {view === "record" ? (
        <section className="panel entity-panel">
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
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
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
                      hasSystemAccount(selectedEmployee.id) ? (
                        <span>
                          <Shield size={12} /> Linked:{" "}
                          {appUsers.find((u) => u.id === selectedEmployee.id)?.name}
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
              <button type="button" className="outline-action" onClick={() => setView("list")}>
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
      ) : (
        <>
          <section className="panel entity-panel">
            <div className="repair-table-heading">
              <div>
                <h3>Attendance Records</h3>
                <p>Showing {filteredRecords.length} records</p>
              </div>
              <div className="user-filters" style={{ marginTop: "10px" }}>
                <label className="job-search">
                  <Search size={15} />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search employee name or ID..."
                  />
                </label>
                <FilterSelect
                  label="Status"
                  value={statusFilter}
                  set={(v) => setStatusFilter(v as "All" | AttendanceStatus)}
                  options={["All", "Present", "Absent", "Leave"]}
                />
                <button
                  className="filter-button"
                  onClick={() => {
                    setSearch("");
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
                    <th>Employee</th>
                    <th>ID</th>
                    <th>Date</th>
                    <th>Time In</th>
                    <th>Time Out</th>
                    <th>Remarks</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map((r) => {
                    const isEditing = editingId === r.id;
                    return (
                      <tr key={r.id}>
                        <td>
                          <span className="customer-table-person">
                            <i style={{ background: "#64748b15", color: "#64748b" }}>
                              {initialsOf(r.employee_name)}
                            </i>
                            <span>
                              <b>{r.employee_name}</b>
                              <small>#{r.attendance_code}</small>
                            </span>
                          </span>
                        </td>
                        <td>{r.employee_id}</td>
                        <td>{r.attendance_date}</td>
                        <td>{r.time_in || "—"}</td>
                        <td>
                          {isEditing ? (
                            <input
                              type="time"
                              value={editTimeOut}
                              onChange={(e) => setEditTimeOut(e.target.value)}
                              autoFocus
                            />
                          ) : (
                            r.time_out || <em>Not recorded</em>
                          )}
                        </td>
                        <td>{r.remarks || "—"}</td>
                        <td className="action-cell">
                          {!r.time_out && !isEditing ? (
                            <button
                              onClick={() => {
                                setEditingId(r.id);
                                setEditTimeOut(r.time_out || "");
                                setEditRemarks(r.remarks || "");
                              }}
                            >
                              <Clock3 size={14} /> Time Out
                            </button>
                          ) : isEditing ? (
                            <>
                              <button
                                onClick={() => handleUpdateTimeOut(r.id)}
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
                              <Clock3 size={12} /> {r.time_out}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {!filteredRecords.length && (
                    <tr>
                      <td colSpan={7} className="no-jobs">
                        <Users size={24} />
                        <b>No attendance records found</b>
                        <span>
                          Record attendance above, or try adjusting the filters.
                        </span>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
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
