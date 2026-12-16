import { useEffect, useMemo, useState } from "react";
import { type Employee } from "./db";
import { SearchableSelect } from "./SearchableSelect";
import { formatDisplayDate } from "./dateFormat";
import { DateInput } from "./DateInput";
import { apiRequest } from "./api";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Plus,
  RefreshCw,
  Search,
  Shield,
  UserCog,
  UserRound,
  UserX,
  Users,
  X,
} from "lucide-react";

type AttendanceRecord = {
  id: string;
  attendance_code: string;
  employee_id: string;
  employee_name: string;
  attendance_date: string;
  time_in: string | null;
  time_out: string | null;
  remarks: string | null;
};

type TodayStatus = "Present" | "Checked Out" | "Absent" | "Incomplete";
type Message = { text: string; type: "success" | "error" } | null;

type TodayRow = {
  employeeId: string;
  employeeName: string;
  designation: string;
  date: string;
  timeIn: string | null;
  timeOut: string | null;
  status: TodayStatus;
  recordId: string | null;
  remarks: string;
};

function initialsOf(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "E";
}

function todayDate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function nowTime(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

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

export default function EmployeeAttendance() {
  const [employeesList, setEmployeesList] = useState<Employee[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [selectedDate, setSelectedDate] = useState(todayDate());
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<TodayStatus | "All">("All");
  const [showForm, setShowForm] = useState(false);

  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [timeIn, setTimeIn] = useState(nowTime());
  const [timeOut, setTimeOut] = useState("");
  const [remarks, setRemarks] = useState("");

  const [message, setMessage] = useState<Message>(null);
  const [loading, setLoading] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTimeOut, setEditTimeOut] = useState("");

  const activeEmployees = useMemo(
    () => employeesList.filter((e) => e.status === "Active").sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [employeesList],
  );

  const employeeOptions = useMemo(
    () => activeEmployees.map((e) => ({ label: e.fullName, value: e.id, detail: `${e.designation}${e.phone ? ` • ${e.phone}` : ""}` })),
    [activeEmployees],
  );

  const selectedEmployee = activeEmployees.find((e) => e.id === selectedEmployeeId);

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
      // keep list empty
    }
  }

  async function loadRecords(date = selectedDate) {
    setLoadingList(true);
    try {
      const res = await apiRequest<{ data: AttendanceRecord[] }>(`/attendances?date=${encodeURIComponent(date)}`);
      setRecords(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Unable to load attendance records.", type: "error" });
      setRecords([]);
    } finally {
      setLoadingList(false);
    }
  }

  useEffect(() => {
    void loadEmployees();
  }, []);

  useEffect(() => {
    void loadRecords(selectedDate);
    setEditingId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate]);

  const rows = useMemo<TodayRow[]>(() => {
    const byEmployee = new Map<string, AttendanceRecord>();
    records.forEach((r) => byEmployee.set(String(r.employee_id), r));
    return activeEmployees.map((e) => {
      const rec = byEmployee.get(String(e.id));
      if (!rec) return { employeeId: e.id, employeeName: e.fullName, designation: e.designation, date: selectedDate, timeIn: null, timeOut: null, status: "Absent", recordId: null, remarks: "" };
      if (rec.time_in && rec.time_out) return { employeeId: e.id, employeeName: e.fullName, designation: e.designation, date: rec.attendance_date, timeIn: rec.time_in, timeOut: rec.time_out, status: "Checked Out", recordId: rec.id, remarks: rec.remarks ?? "" };
      if (rec.time_in) return { employeeId: e.id, employeeName: e.fullName, designation: e.designation, date: rec.attendance_date, timeIn: rec.time_in, timeOut: null, status: "Present", recordId: rec.id, remarks: rec.remarks ?? "" };
      return { employeeId: e.id, employeeName: e.fullName, designation: e.designation, date: rec.attendance_date, timeIn: null, timeOut: rec.time_out, status: "Incomplete", recordId: rec.id, remarks: rec.remarks ?? "" };
    });
  }, [activeEmployees, records, selectedDate]);

  const summary = useMemo(() => {
    const total = activeEmployees.length;
    const present = rows.filter((r) => r.status === "Present" || r.status === "Checked Out").length;
    const checkedOut = rows.filter((r) => r.status === "Checked Out").length;
    const notMarked = rows.filter((r) => r.status === "Absent").length;
    return { total, present, checkedOut, notMarked };
  }, [activeEmployees.length, rows]);

  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((r) => {
      const match = !term || r.employeeName.toLowerCase().includes(term) || r.designation.toLowerCase().includes(term) || r.employeeId.toLowerCase().includes(term);
      const byStatus = statusFilter === "All" || r.status === statusFilter;
      return match && byStatus;
    });
  }, [rows, search, statusFilter]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    if (!selectedEmployee) { setMessage({ text: "Please select an employee.", type: "error" }); return; }
    if (!selectedDate) { setMessage({ text: "Please select a date.", type: "error" }); return; }
    if (!timeIn) { setMessage({ text: "Time In is required.", type: "error" }); return; }
    if (timeOut && timeOut < timeIn) { setMessage({ text: "Time Out cannot be earlier than Time In.", type: "error" }); return; }

    setLoading(true);
    try {
      await apiRequest("/attendances", {
        method: "POST",
        body: {
          employee_id: selectedEmployee.id,
          employee_name: selectedEmployee.fullName,
          attendance_date: selectedDate,
          time_in: timeIn,
          time_out: timeOut || undefined,
          remarks: remarks || undefined,
        },
      });
      setMessage({ text: `Attendance saved for ${selectedEmployee.fullName}.`, type: "success" });
      setRemarks("");
      setTimeOut("");
      setTimeIn(nowTime());
      setShowForm(false);
      await loadRecords(selectedDate);
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Unable to record attendance.", type: "error" });
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdateTimeOut(recordId: string) {
    if (!editTimeOut) { setMessage({ text: "Please enter a Time Out.", type: "error" }); return; }
    setLoading(true);
    try {
      await apiRequest(`/attendances/${recordId}`, { method: "PATCH", body: { time_out: editTimeOut } });
      setMessage({ text: "Time Out updated.", type: "success" });
      setEditingId(null);
      setEditTimeOut("");
      await loadRecords(selectedDate);
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Unable to update time out.", type: "error" });
    } finally {
      setLoading(false);
    }
  }

  function openMark(employeeId: string) {
    setSelectedEmployeeId(employeeId);
    setTimeIn(nowTime());
    setTimeOut("");
    setRemarks("");
    setShowForm(true);
    setMessage(null);
  }

  function statusChip(status: TodayStatus) {
    const tone = status === "Checked Out" ? "success" : status === "Present" ? "info" : status === "Absent" ? "danger" : "warning";
    return <span className={`status-chip ${tone}`}><span />{status}</span>;
  }

  return (
    <main className="dashboard repair-page attendance-page">
      <div className="repair-header">
        <div>
          <h2>Employee Attendance</h2>
          <p>Mark and review attendance day by day. Select a date to see or update that day.</p>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap" }}>
          <label className="job-field" style={{ minWidth: 180 }}>
            <span>Date</span>
            <DateInput value={selectedDate} onChange={setSelectedDate} />
          </label>
          <button className="outline-action" type="button" onClick={() => setSelectedDate(todayDate())}>
            <CalendarDays size={15} /> Today
          </button>
          <button className="outline-action" type="button" onClick={() => void loadRecords(selectedDate)} disabled={loadingList}>
            <RefreshCw size={15} /> Refresh
          </button>
          <button className="primary-action" type="button" onClick={() => { setShowForm((v) => !v); setMessage(null); }}>
            <Plus size={15} /> Mark Attendance
          </button>
        </div>
      </div>

      {message && (
        <div className={`toast toast-${message.type}`} role="alert">
          {message.type === "success" ? <Check size={14} /> : <AlertTriangle size={14} />}
          {message.text}
        </div>
      )}

      <section className="panel entity-panel">
        <div className="repair-summary">
          {[
            ["Active Employees", summary.total, "Employees in Employee Management", Users, "blue"],
            ["Present", summary.present, `Marked present on ${formatDisplayDate(selectedDate)}`, CheckCircle2, "green"],
            ["Checked Out", summary.checkedOut, "Completed time in & out", Clock3, "orange"],
            ["Not Marked", summary.notMarked, "No attendance record for this date", UserX, "red"],
          ].map(([label, value, note, Icon, tone]) => {
            const I = Icon as typeof Users;
            return (
              <article key={label as string}>
                <span className={tone as string}><I size={20} /></span>
                <div>
                  <small>{label as string}</small>
                  <strong>{value as number}</strong>
                  <p>{note as string}</p>
                </div>
              </article>
            );
          })}
        </div>

        <div className="repair-table-heading">
          <div>
            <h3>Daily Attendance — {formatDisplayDate(selectedDate)}</h3>
            <p>{filteredRows.length} of {activeEmployees.length} active employees shown. Change the date to view another day.</p>
          </div>
          <div className="user-filters" style={{ marginTop: 10 }}>
            <label className="job-search">
              <Search size={15} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search employee name or role..." />
            </label>
            <label>
              <span>Status</span>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as TodayStatus | "All")}>
                {["All", "Present", "Checked Out", "Incomplete", "Absent"].map((x) => <option key={x}>{x}</option>)}
              </select>
            </label>
          </div>
        </div>

        <div className="table-scroll">
          <table className="repair-table attendance-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Designation</th>
                <th>Date</th>
                <th>Time In</th>
                <th>Time Out</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((r) => {
                const isEditing = editingId === r.recordId;
                return (
                  <tr key={r.employeeId}>
                    <td>
                      <span className="customer-table-person">
                        <i style={{ background: "#64748b15", color: "#64748b" }}>{initialsOf(r.employeeName)}</i>
                        <span>
                          <b>{r.employeeName}</b>
                          <small>{r.remarks || "No remarks"}</small>
                        </span>
                      </span>
                    </td>
                    <td>{r.designation}</td>
                    <td>{formatDisplayDate(r.date)}</td>
                    <td>{r.timeIn || "—"}</td>
                    <td>
                      {isEditing ? (
                        <input type="time" value={editTimeOut} onChange={(e) => setEditTimeOut(e.target.value)} autoFocus />
                      ) : (r.timeOut || <em>Not recorded</em>)}
                    </td>
                    <td>{statusChip(r.status)}</td>
                    <td className="action-cell">
                      {r.status === "Absent" ? (
                        <button type="button" onClick={() => openMark(r.employeeId)}><Plus size={14} /> Mark</button>
                      ) : r.status === "Present" && !isEditing ? (
                        <button type="button" onClick={() => { setEditingId(r.recordId); setEditTimeOut(nowTime()); }}><Clock3 size={14} /> Time Out</button>
                      ) : isEditing ? (
                        <>
                          <button type="button" onClick={() => handleUpdateTimeOut(r.recordId!)} disabled={loading}><Check size={13} /> Save</button>
                          <button type="button" onClick={() => { setEditingId(null); setEditTimeOut(""); }}><X size={13} /> Cancel</button>
                        </>
                      ) : (
                        <span style={{ color: "var(--color-text-muted)", fontSize: 12 }}>Recorded</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!filteredRows.length && (
                <tr>
                  <td colSpan={7} className="no-jobs">
                    <Users size={24} />
                    <b>{loadingList ? "Loading attendance..." : "No employees to show"}</b>
                    <span>{activeEmployees.length === 0 ? "Add active employees in Employee Management." : "Try changing the search or filter."}</span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showForm && (
        <section className="panel entity-panel" style={{ marginTop: 20 }}>
          <div className="repair-table-heading">
            <div>
              <h3>Mark Attendance</h3>
              <p>Recording attendance for <b>{formatDisplayDate(selectedDate)}</b>. You can change the date above to mark another day.</p>
            </div>
          </div>
          <form className="job-form attendance-form" onSubmit={handleSave}>
            <section className="form-card">
              <div className="form-card-title">
                <span><UserRound size={19} /></span>
                <div>
                  <h3>Attendance Details</h3>
                  <p>Select an employee from Employee Management and enter times.</p>
                </div>
              </div>
              <div className="form-grid form-grid-3">
                <Field label="Employee" required>
                  <SearchableSelect
                    value={selectedEmployeeId}
                    onChange={setSelectedEmployeeId}
                    options={employeeOptions}
                    placeholder="Select employee..."
                    required
                  />
                  <p className="field-hint">Shows active employees from Employee Management.</p>
                </Field>
                <Field label="Date" required>
                  <DateInput value={selectedDate} onChange={setSelectedDate} required />
                  <p className="field-hint">Day-by-day attendance date.</p>
                </Field>
                <Field label="Time In" required>
                  <input type="time" value={timeIn} onChange={(e) => setTimeIn(e.target.value)} required />
                </Field>
                <Field label="Time Out">
                  <input type="time" value={timeOut} onChange={(e) => setTimeOut(e.target.value)} />
                  <p className="field-hint">Optional. You can add Time Out later from the table.</p>
                </Field>
                <Field label="Remarks">
                  <textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Optional note (late, half day, etc.)" rows={2} />
                </Field>
                <Field label="System Account">
                  <span>
                    {selectedEmployee ? (
                      selectedEmployee.userId ? <span><Shield size={12} /> Linked to system account</span> : <span><UserCog size={12} /> No system login account</span>
                    ) : (
                      <em>Select an employee</em>
                    )}
                  </span>
                </Field>
              </div>
            </section>
            <div className="form-actions">
              <button type="button" className="outline-action" onClick={() => setShowForm(false)}>Cancel</button>
              <button className="primary-action" type="submit" disabled={loading}>
                {loading ? <><span className="btn-spinner" /> Saving...</> : <><CheckCircle2 size={15} /> Save Attendance</>}
              </button>
            </div>
          </form>
        </section>
      )}
    </main>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return <label className="job-field"><span>{label} {required && <em>*</em>}</span>{children}</label>;
}