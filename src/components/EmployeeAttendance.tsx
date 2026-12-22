import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../lib/api";
import { DateInput } from "./DateInput";
import { SearchableSelect } from "./SearchableSelect";
import { formatDisplayDate } from "../lib/dateFormat";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  FileText,
  Moon,
  RefreshCw,
  Save,
  Search,
  Settings2,
  Users,
  X,
} from "lucide-react";

type EmployeeOption = {
  id: string;
  fullName: string;
  designation: string;
  phone: string;
  hasLogin: boolean;
  active: boolean;
};

type AttendanceRecord = {
  id: string;
  attendance_code: string;
  employee_id: string;
  employee_name: string;
  attendance_date: string;
  time_in: string | null;
  time_in_date: string | null;
  time_out: string | null;
  time_out_date: string | null;
  remarks: string | null;
  total_hours: number;
  regular_hours: number;
  overtime_hours: number;
};

type SummaryRow = {
  employeeId: string;
  employeeName: string;
  daysWorked: number;
  totalHours: number;
  regularHours: number;
  overtimeHours: number;
};

type AttendanceSummary = {
  view: "daily" | "monthly";
  date: string | null;
  month: string;
  standardHours: number;
  timezone: string;
  totalEmployees: number;
  employeesPresent: number;
  totalHours: number;
  totalOvertimeHours: number;
  rows: SummaryRow[];
  records: AttendanceRecord[];
};

type Message = { text: string; type: "success" | "error" } | null;
type ViewMode = "daily" | "monthly";

function todayColombo(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return parts.includes("-") ? parts : parts.replace(/\//g, "-");
}

function nowColomboTime(): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Colombo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
}

function thisMonth(): string {
  return todayColombo().slice(0, 7);
}

function addDays(date: string, days: number): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

function monthLabel(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Colombo",
  }).format(new Date(Date.UTC(year, monthNumber - 1, 1)));
}

function hours(value: number | undefined | null): string {
  const n = Number(value ?? 0);
  return `${(Number.isFinite(n) ? n : 0).toFixed(2)} h`;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "E";
}

function mapEmployee(row: any): EmployeeOption {
  return {
    id: String(row.numericId ?? row.id ?? ""),
    fullName: String(row.fullName ?? row.full_name ?? ""),
    designation: String(row.designation ?? row.position ?? "Other"),
    phone: String(row.phone ?? ""),
    hasLogin: Boolean(row.userId ?? row.user_id),
    active: row.status !== "Inactive" && row.is_active !== false && row.active !== false,
  };
}

const EMPTY_SUMMARY: AttendanceSummary = {
  view: "daily",
  date: todayColombo(),
  month: thisMonth(),
  standardHours: 8,
  timezone: "Asia/Colombo",
  totalEmployees: 0,
  employeesPresent: 0,
  totalHours: 0,
  totalOvertimeHours: 0,
  rows: [],
  records: [],
};

export default function EmployeeAttendance({
  roles = [],
  permissions = [],
}: {
  roles?: string[];
  permissions?: string[];
} = {}) {
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [employeeId, setEmployeeId] = useState("");
  const [timeInDate, setTimeInDate] = useState(todayColombo());
  const [timeIn, setTimeIn] = useState(nowColomboTime());
  const [timeOutDate, setTimeOutDate] = useState(todayColombo());
  const [timeOut, setTimeOut] = useState("");
  const [remarks, setRemarks] = useState("");

  const [view, setView] = useState<ViewMode>("daily");
  const [selectedDate, setSelectedDate] = useState(todayColombo());
  const [selectedMonth, setSelectedMonth] = useState(thisMonth());
  const [search, setSearch] = useState("");
  const [detailEmployeeId, setDetailEmployeeId] = useState("");
  const [summary, setSummary] = useState<AttendanceSummary>(EMPTY_SUMMARY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTimeInDate, setEditTimeInDate] = useState("");
  const [editTimeIn, setEditTimeIn] = useState("");
  const [editTimeOutDate, setEditTimeOutDate] = useState("");
  const [editTimeOut, setEditTimeOut] = useState("");
  const [editRemarks, setEditRemarks] = useState("");
  const [standardHours, setStandardHours] = useState(8);
  const [standardHoursDraft, setStandardHoursDraft] = useState("8");
  const [canEditStandardHours, setCanEditStandardHours] = useState(false);

  const [message, setMessage] = useState<Message>(null);
  const [saving, setSaving] = useState(false);
  const [loadingEmployees, setLoadingEmployees] = useState(true);
  const [loadingSummary, setLoadingSummary] = useState(false);

  const activeEmployees = useMemo(
    () =>
      employees
        .filter((employee) => employee.active && employee.fullName)
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [employees],
  );

  const employeeOptions = useMemo(
    () =>
      activeEmployees.map((employee) => ({
        label: employee.fullName,
        value: employee.id,
        detail: `${employee.designation}${employee.hasLogin ? " - has system login" : " - no system login"}`,
      })),
    [activeEmployees],
  );

  const selectedEmployee = activeEmployees.find((employee) => employee.id === employeeId);

  const loadEmployees = useCallback(async () => {
    setLoadingEmployees(true);
    try {
      const res = await apiRequest<{ data: any[] }>("/employees");
      const rows = (res.data ?? []).map(mapEmployee);
      setEmployees(rows);
      const activeRows = rows.filter((employee) => employee.active);
      setEmployeeId((current) =>
        current && activeRows.some((employee) => employee.id === current) ? current : activeRows[0]?.id ?? "",
      );
    } catch (error) {
      setMessage({
        text: error instanceof Error ? error.message : "Unable to load employees.",
        type: "error",
      });
    } finally {
      setLoadingEmployees(false);
    }
  }, []);

  const loadStandardHours = useCallback(async () => {
    try {
      const res = await apiRequest<{ data: { standardHours: number } }>("/attendances/settings/standard-hours");
      const value = Number(res.data?.standardHours) || 8;
      setStandardHours(value);
      setStandardHoursDraft(String(value));
    } catch {
      // Keep the 8-hour default if settings are unavailable.
    }
    setCanEditStandardHours(
      roles.includes("Administrator") || permissions.includes("settings.view"),
    );
  }, [permissions, roles]);

  const loadSummary = useCallback(async () => {
    setLoadingSummary(true);
    try {
      const params = new URLSearchParams({ view });
      if (view === "daily") params.set("date", selectedDate);
      else params.set("month", selectedMonth);
      if (detailEmployeeId) params.set("employee_id", detailEmployeeId);
      const res = await apiRequest<{ data: AttendanceSummary }>(`/attendances/summary?${params.toString()}`);
      setSummary(res.data ?? EMPTY_SUMMARY);
    } catch (error) {
      setMessage({
        text: error instanceof Error ? error.message : "Unable to load attendance summary.",
        type: "error",
      });
    } finally {
      setLoadingSummary(false);
    }
  }, [detailEmployeeId, selectedDate, selectedMonth, view]);

  useEffect(() => {
    void loadEmployees();
    void loadStandardHours();
  }, [loadEmployees, loadStandardHours]);

  useEffect(() => {
    void loadSummary();
    setEditingId(null);
  }, [loadSummary]);

  function changeTimeInDate(value: string) {
    setTimeInDate(value);
    setTimeOutDate((current) => (current === timeInDate || current < value ? value : current));
  }

  function changeTimeInDateOnEdit(value: string) {
    setEditTimeInDate(value);
    setEditTimeOutDate((current) => (current < value ? value : current));
  }

  function validateEntry(inDate: string, inTime: string, outDate: string, outTime: string): string | null {
    if (!employeeId) return "Please select an employee.";
    if (!inDate || !inTime) return "Time In date and time are required.";
    if (outTime && (!outDate || new Date(`${outDate}T${outTime}:00+05:30`) <= new Date(`${inDate}T${inTime}:00+05:30`))) {
      return "Time Out must be after Time In. Use the next day's date for overnight shifts.";
    }
    return null;
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setMessage(null);
    const problem = validateEntry(timeInDate, timeIn, timeOutDate, timeOut);
    if (problem) {
      setMessage({ text: problem, type: "error" });
      return;
    }
    setSaving(true);
    try {
      const response = await apiRequest<{ data: AttendanceRecord }>("/attendances", {
        method: "POST",
        body: {
          employee_id: employeeId,
          employee_name: selectedEmployee?.fullName ?? "",
          attendance_date: timeInDate,
          time_in_date: timeInDate,
          time_in: timeIn,
          time_out_date: timeOut ? timeOutDate : undefined,
          time_out: timeOut || undefined,
          remarks: remarks || undefined,
        },
      });
      setMessage({
        text: `${response.data.employee_name}: ${timeOut ? `${hours(response.data.total_hours)} recorded` : "Time In recorded - add Time Out later"}.`,
        type: "success",
      });
      setTimeOut("");
      setTimeOutDate(timeInDate);
      setRemarks("");
      setSelectedDate(timeInDate);
      setSelectedMonth(timeInDate.slice(0, 7));
      await loadSummary();
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Unable to save attendance.", type: "error" });
    } finally {
      setSaving(false);
    }
  }

  function startEdit(record: AttendanceRecord) {
    setEditingId(record.id);
    setEditTimeInDate(record.time_in_date ?? record.attendance_date);
    setEditTimeIn(record.time_in ?? "");
    setEditTimeOutDate(record.time_out_date ?? record.time_in_date ?? record.attendance_date);
    setEditTimeOut(record.time_out ?? "");
    setEditRemarks(record.remarks ?? "");
    setMessage(null);
  }

  async function handleUpdate(record: AttendanceRecord) {
    setMessage(null);
    const problem = validateEntry(editTimeInDate, editTimeIn, editTimeOutDate, editTimeOut);
    if (problem) {
      setMessage({ text: problem, type: "error" });
      return;
    }
    setSaving(true);
    try {
      await apiRequest(`/attendances/${record.id}`, {
        method: "PATCH",
        body: {
          time_in_date: editTimeInDate,
          time_in: editTimeIn,
          time_out_date: editTimeOut ? editTimeOutDate : undefined,
          time_out: editTimeOut || null,
          remarks: editRemarks || null,
        },
      });
      setEditingId(null);
      setMessage({ text: "Attendance record corrected.", type: "success" });
      await loadSummary();
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Unable to correct attendance.", type: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function saveStandardHours() {
    setMessage(null);
    const value = Number(standardHoursDraft);
    if (!Number.isFinite(value) || value < 1 || value > 24) {
      setMessage({ text: "Standard working hours must be between 1 and 24.", type: "error" });
      return;
    }
    try {
      const res = await apiRequest<{ data: { standardHours: number } }>("/attendances/settings/standard-hours", {
        method: "PUT",
        body: { standardHours: value },
      });
      setStandardHours(res.data.standardHours);
      setStandardHoursDraft(String(res.data.standardHours));
      setMessage({ text: `Daily standard set to ${res.data.standardHours} hours.`, type: "success" });
      await loadSummary();
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Unable to update standard hours.", type: "error" });
    }
  }

  const term = search.trim().toLowerCase();
  const filteredRows = summary.rows.filter((row) =>
    !term ||
    row.employeeName.toLowerCase().includes(term) ||
    row.employeeId.includes(term),
  );
  const detailName = activeEmployees.find((employee) => employee.id === detailEmployeeId)?.fullName;

  return (
    <main className="dashboard attendance-page">
      <div className="attendance-heading">
        <div>
          <h2>Employee Attendance</h2>
          <p>Record time in and time out, then review daily and monthly working hours.</p>
        </div>
        <div className="attendance-timezone">
          <Clock3 size={15} /> Asia/Colombo
        </div>
      </div>

      {message && (
        <div className={`toast toast-${message.type}`} role="alert">
          {message.type === "success" ? <Check size={14} /> : <AlertTriangle size={14} />}
          {message.text}
          <button type="button" onClick={() => setMessage(null)} aria-label="Dismiss message">
            <X size={13} />
          </button>
        </div>
      )}

      <section className="panel attendance-panel">
        <div className="attendance-section-head">
          <div>
            <span className="attendance-step">1</span>
            <div>
              <h3>Record Attendance</h3>
              <p>Time Out can be left empty and recorded later. Overnight shifts use the following day's Time Out date.</p>
            </div>
          </div>
        </div>

        <form className="attendance-form" onSubmit={handleSave}>
          <label className="job-field attendance-employee-field">
            <span>Employee <em>*</em></span>
            <SearchableSelect
              value={employeeId}
              onChange={setEmployeeId}
              options={employeeOptions}
              placeholder={loadingEmployees ? "Loading employees..." : "Select employee..."}
              required
            />
            <small className="attendance-hint">
              {selectedEmployee
                ? selectedEmployee.hasLogin
                  ? "Has a system login account"
                  : "No system login account - cashier can still record attendance"
                : "All active employees can be selected"}
            </small>
          </label>

          <fieldset className="attendance-datetime-group">
            <legend>Time In <em>*</em></legend>
            <div className="attendance-datetime-grid">
              <label className="job-field">
                <span>Date</span>
                <DateInput value={timeInDate} onChange={changeTimeInDate} required />
              </label>
              <label className="job-field">
                <span>Time</span>
                <input type="time" value={timeIn} onChange={(event) => setTimeIn(event.target.value)} required />
              </label>
            </div>
          </fieldset>

          <fieldset className="attendance-datetime-group">
            <legend>Time Out <span className="attendance-optional">optional</span></legend>
            <div className="attendance-datetime-grid">
              <label className="job-field">
                <span>Date</span>
                <DateInput value={timeOutDate} onChange={setTimeOutDate} />
              </label>
              <label className="job-field">
                <span>Time</span>
                <input type="time" value={timeOut} onChange={(event) => setTimeOut(event.target.value)} />
              </label>
            </div>
          </fieldset>

          <label className="job-field attendance-remarks-field">
            <span>Remarks <span className="attendance-optional">optional</span></span>
            <textarea
              value={remarks}
              onChange={(event) => setRemarks(event.target.value)}
              placeholder="e.g. late arrival, half day, overnight shift"
              rows={2}
            />
          </label>

          <button className="primary-action attendance-save" type="submit" disabled={saving || !employeeId}>
            {saving ? <RefreshCw size={15} className="spin" /> : <Save size={15} />}
            {saving ? "Saving..." : "Save Attendance"}
          </button>
        </form>
        <p className="attendance-inline-note">
          <Moon size={13} /> Example overnight entry: Time In 17 Dec 20:30, Time Out 18 Dec 05:30 = 9 hours.
        </p>
      </section>

      <section className="panel attendance-panel">
        <div className="attendance-section-head">
          <div>
            <span className="attendance-step">2</span>
            <div>
              <h3>Attendance Summary</h3>
              <p>Daily and monthly totals are calculated from saved date-time records.</p>
            </div>
          </div>
          <div className="attendance-controls">
            <div className="segmented">
              <button type="button" className={view === "daily" ? "active" : ""} onClick={() => setView("daily")}>
                Daily
              </button>
              <button type="button" className={view === "monthly" ? "active" : ""} onClick={() => setView("monthly")}>
                Monthly
              </button>
            </div>
            {view === "daily" ? (
              <DateInput value={selectedDate} onChange={setSelectedDate} />
            ) : (
              <input
                type="month"
                value={selectedMonth}
                onChange={(event) => setSelectedMonth(event.target.value)}
                aria-label="Month"
              />
            )}
            <label className="attendance-search">
              <Search size={14} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search employee"
                aria-label="Search employee"
              />
            </label>
            <button className="outline-action" type="button" onClick={() => void loadSummary()} disabled={loadingSummary}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
        </div>

        <div className="summary-grid attendance-summary-grid">
          <article className="summary-card">
            <span className="summary-icon blue"><Users size={18} /></span>
            <span className="summary-label">Total employees</span>
            <strong>{summary.totalEmployees}</strong>
          </article>
          <article className="summary-card">
            <span className="summary-icon green"><CheckCircle2 size={18} /></span>
            <span className="summary-label">Employees present</span>
            <strong>{summary.employeesPresent}</strong>
          </article>
          <article className="summary-card">
            <span className="summary-icon orange"><Clock3 size={18} /></span>
            <span className="summary-label">Total working hours</span>
            <strong>{hours(summary.totalHours)}</strong>
          </article>
          <article className="summary-card">
            <span className="summary-icon violet"><Moon size={18} /></span>
            <span className="summary-label">Total overtime hours</span>
            <strong>{hours(summary.totalOvertimeHours)}</strong>
          </article>
        </div>

        <div className="attendance-table-head">
          <div>
            <h4>
              {view === "daily" ? "Daily attendance" : "Monthly owner report"} -{" "}
              {view === "daily" ? formatDisplayDate(selectedDate) : monthLabel(selectedMonth)}
            </h4>
            <p>Standard working day: {hours(standardHours)}. Select an employee to view their records.</p>
          </div>
          {canEditStandardHours && (
            <div className="attendance-standard-hours">
              <Settings2 size={14} />
              <input
                type="number"
                min="1"
                max="24"
                step="0.5"
                value={standardHoursDraft}
                onChange={(event) => setStandardHoursDraft(event.target.value)}
                aria-label="Standard daily working hours"
              />
              <span>hours/day</span>
              <button type="button" onClick={() => void saveStandardHours()}>Save</button>
            </div>
          )}
        </div>

        <div className="table-scroll">
          <table className="repair-table attendance-table">
            <thead>
              <tr>
                <th>Employee name</th>
                <th>Days worked</th>
                <th>Total working hours</th>
                <th>Regular hours</th>
                <th>Overtime hours</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row) => (
                <tr
                  key={row.employeeId}
                  className={detailEmployeeId === row.employeeId ? "attendance-row-selected" : ""}
                  onClick={() => setDetailEmployeeId((current) => (current === row.employeeId ? "" : row.employeeId))}
                >
                  <td>
                    <span className="customer-table-person">
                      <i>{initials(row.employeeName)}</i>
                      <span>
                        <b>{row.employeeName}</b>
                        <small>{detailEmployeeId === row.employeeId ? "Viewing records" : "View records"}</small>
                      </span>
                    </span>
                  </td>
                  <td>{row.daysWorked}</td>
                  <td>{hours(row.totalHours)}</td>
                  <td>{hours(row.regularHours)}</td>
                  <td>{hours(row.overtimeHours)}</td>
                </tr>
              ))}
              {!filteredRows.length && (
                <tr>
                  <td colSpan={5} className="no-jobs">
                    <FileText size={22} />
                    <b>{loadingSummary ? "Loading summary..." : "No employees to show"}</b>
                    <span>{loadingSummary ? "Reading saved attendance records." : "Try a different search or period."}</span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {detailEmployeeId && (
        <section className="panel attendance-panel">
          <div className="attendance-section-head">
            <div>
              <h3>{detailName ?? "Employee"} - detailed attendance</h3>
              <p>
                {view === "monthly"
                  ? `All records with Time In during ${monthLabel(selectedMonth)}.`
                  : `Records with Time In on ${formatDisplayDate(selectedDate)}.`}
              </p>
            </div>
            <button className="outline-action" type="button" onClick={() => setDetailEmployeeId("")}>
              <X size={14} /> Close
            </button>
          </div>
          <div className="table-scroll">
            <table className="repair-table attendance-table">
              <thead>
                <tr>
                  <th>Time In</th>
                  <th>Time Out</th>
                  <th>Working</th>
                  <th>Regular</th>
                  <th>Overtime</th>
                  <th>Remarks</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {summary.records.map((record) => {
                  const isEditing = editingId === record.id;
                  const overnight = Boolean(record.time_in_date && record.time_out_date && record.time_out_date > record.time_in_date);
                  return (
                    <tr key={record.id}>
                      <td>
                        <b>{formatDisplayDate(record.time_in_date ?? record.attendance_date)}</b>
                        <small className="attendance-cell-note">{record.time_in ?? "--:--"}</small>
                      </td>
                      <td>
                        {record.time_out ? (
                          <>
                            <b>{formatDisplayDate(record.time_out_date ?? record.attendance_date)}</b>
                            <small className="attendance-cell-note">
                              {record.time_out} {overnight && <span className="attendance-badge">Next day</span>}
                            </small>
                          </>
                        ) : (
                          <span className="attendance-badge warning">Awaiting Time Out</span>
                        )}
                      </td>
                      <td>{hours(record.total_hours)}</td>
                      <td>{hours(record.regular_hours)}</td>
                      <td>{hours(record.overtime_hours)}</td>
                      <td>
                        {isEditing ? (
                          <input
                            value={editRemarks}
                            onChange={(event) => setEditRemarks(event.target.value)}
                            placeholder="Optional note"
                          />
                        ) : (
                          record.remarks || <em>none</em>
                        )}
                      </td>
                      <td>
                        {isEditing ? (
                          <div className="attendance-edit-form">
                            <label className="job-field"><span>Time In</span>
                              <div className="attendance-datetime-grid">
                                <DateInput value={editTimeInDate} onChange={changeTimeInDateOnEdit} />
                                <input type="time" value={editTimeIn} onChange={(event) => setEditTimeIn(event.target.value)} />
                              </div>
                            </label>
                            <label className="job-field"><span>Time Out</span>
                              <div className="attendance-datetime-grid">
                                <DateInput value={editTimeOutDate} onChange={setEditTimeOutDate} />
                                <input type="time" value={editTimeOut} onChange={(event) => setEditTimeOut(event.target.value)} />
                              </div>
                            </label>
                            <div className="attendance-edit-actions">
                              <button type="button" className="primary-action" disabled={saving} onClick={() => void handleUpdate(record)}>
                                <Check size={13} /> Save
                              </button>
                              <button type="button" className="outline-action" onClick={() => setEditingId(null)}>
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button type="button" className="outline-action" onClick={() => startEdit(record)}>
                            Edit
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {!summary.records.length && (
                  <tr>
                    <td colSpan={7} className="no-jobs">
                      <CalendarDays size={22} />
                      <b>No attendance records</b>
                      <span>No records with a Time In date in this period.</span>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
