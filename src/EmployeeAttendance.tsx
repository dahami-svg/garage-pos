import { useMemo, useState, useEffect } from "react";
import { employees, appUsers, type Employee } from "./db";
import {
  Calendar,
  Check,
  Clock3,
  Filter,
  RefreshCw,
  Save,
  Search,
  User,
  AlertTriangle,
} from "lucide-react";

type AttendanceStatus = "Present" | "Absent" | "Leave";
const PREFIX = "autocare_db_attendance_";
function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}
function readRecords(date: string): Record<string, AttendanceStatus> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(`${PREFIX}${date}`);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, AttendanceStatus>;
  } catch {
    return {};
  }
}
function writeRecords(date: string, records: Record<string, AttendanceStatus>) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(`${PREFIX}${date}`, JSON.stringify(records));
}

export default function EmployeeAttendance() {
  const [date, setDate] = useState(todayKey());
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | AttendanceStatus>("All");
  const [records, setRecords] = useState<Record<string, AttendanceStatus>>(() =>
    readRecords(date),
  );
  useEffect(() => {
    setRecords(readRecords(date));
  }, [date]);
  const activeEmployees = employees.filter((e) => e.status === "Active");
  const filtered = useMemo(
    () =>
      activeEmployees.filter(
        (e) =>
          e.fullName.toLowerCase().includes(search.toLowerCase()) &&
          (statusFilter === "All" || (records[e.id] ?? "Present") === statusFilter),
      ),
    [activeEmployees, search, statusFilter, records],
  );
  const summary = useMemo(() => {
    const counts: Record<AttendanceStatus, number> = {
      Present: 0,
      Absent: 0,
      Leave: 0,
    };
    activeEmployees.forEach((e) => {
      const s = records[e.id] ?? "Present";
      counts[s] = (counts[s] ?? 0) + 1;
    });
    return counts;
  }, [activeEmployees, records]);
  const setAttendance = (id: string, value: AttendanceStatus) => {
    setRecords((prev) => {
      const next = { ...prev, [id]: value };
      writeRecords(date, next);
      return next;
    });
  };
  const handleSave = () => {
    writeRecords(date, records);
  };
  return (
    <main className="dashboard repair-page attendance-page">
      <div className="repair-header">
        <div>
          <h2>Employee Attendance</h2>
          <p>
            Record attendance for employees. A system login account is not required.
          </p>
        </div>
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <label className="job-field">
            <span>Date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <button className="primary-action" onClick={handleSave}>
            <Save size={15} /> Save Attendance
          </button>
        </div>
      </div>
      <section className="repair-summary">
        {[
          ["Scheduled Today", activeEmployees.length, "Active employees", User, "blue"],
          [
            "Present",
            summary.Present,
            "Marked present",
            Check,
            "green",
          ],
          ["Absent", summary.Absent, "Marked absent", AlertTriangle, "orange"],
          ["On Leave", summary.Leave, "Approved leave", Calendar, "violet"],
        ].map(([a, b, c, I, t]) => {
          const Icon = I as typeof User;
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
              placeholder="Search name..."
            />
          </label>
          <FilterSelect
            label="Attendance"
            value={statusFilter}
            set={(v) => setStatusFilter(v as "All" | AttendanceStatus)}
            options={["All", "Present", "Absent", "Leave"]}
          />
          <button
            className="filter-button"
            onClick={() => {
              setDate(todayKey());
              setRecords(readRecords(date));
              setSearch("");
              setStatusFilter("All");
            }}
          >
            <RefreshCw size={15} />
          </button>
        </div>
        <div className="repair-table-heading">
          <div>
            <h3>Attendance for {date}</h3>
            <p>
              {filtered.length} of {activeEmployees.length} active employees
            </p>
          </div>
        </div>
        <div className="table-scroll">
          <table className="repair-table attendance-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Designation</th>
                <th>Phone</th>
                <th>System Account</th>
                <th>Attendance</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((e) => {
                const current = records[e.id] ?? "Present";
                const account = e.userId
                  ? appUsers.find((u) => u.id === e.userId)?.name ?? e.userId
                  : null;
                return (
                  <tr key={e.id}>
                    <td>
                      <span className="customer-table-person">
                        <i style={{ background: "#64748b15", color: "#64748b" }}>
                          {e.fullName
                            .split(" ")
                            .slice(0, 2)
                            .map((part) => part[0]?.toUpperCase() ?? "")
                            .join("") || "E"}
                        </i>
                        <span>
                          <b>{e.fullName}</b>
                          <small>#{e.id.replace("EMP-", "")}</small>
                        </span>
                      </span>
                    </td>
                    <td>{e.designation}</td>
                    <td>{e.phone}</td>
                    <td>
                      {account ? (
                        <span title="Linked system account">
                          <Clock3 size={11} /> {account}
                        </span>
                      ) : (
                        <em>No login account</em>
                      )}
                    </td>
                    <td>
                      <select
                        value={current}
                        onChange={(ev) => setAttendance(e.id, ev.target.value as AttendanceStatus)}
                        className={`attendance-select ${current.toLowerCase()}`}
                      >
                        <option>Present</option>
                        <option>Absent</option>
                        <option>Leave</option>
                      </select>
                    </td>
                  </tr>
                );
              })}
              {!filtered.length && (
                <tr>
                  <td colSpan={5} className="no-jobs">
                    <User size={24} />
                    <b>No employees match</b>
                    <span>Try changing the date or filters.</span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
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
