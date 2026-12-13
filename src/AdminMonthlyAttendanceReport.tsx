import { useEffect, useMemo, useState } from "react";
import { employees, type Employee } from "./db";
import { formatDisplayDate } from "./dateFormat";
import { Download, FileSpreadsheet, Printer } from "lucide-react";

const API_URL = "http://localhost:5000/api";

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

type DailyRow = {
  date: string;
  employeeId: string;
  employeeName: string;
  designation: string;
  timeIn: string | null;
  timeOut: string | null;
  workingHours: number;
  status: "Present" | "Incomplete" | "Absent";
};

const months = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

const years = [2024, 2025, 2026, 2027];

const selectStyle: React.CSSProperties = {
  height: "32px",
  marginTop: "4px",
  padding: "0 8px",
  color: "var(--color-text-secondary)",
  border: "1px solid var(--color-border)",
  borderRadius: "5px",
  background: "var(--color-bg-surface)",
  fontSize: "8px",
};

function computeWorkingHours(timeIn: string | null, timeOut: string | null): number {
  if (!timeIn || !timeOut) return 0;
  try {
    const [inH, inM] = timeIn.split(":").map(Number);
    const [outH, outM] = timeOut.split(":").map(Number);
    const diff = outH * 60 + outM - (inH * 60 + inM);
    return diff > 0 ? Number((diff / 60).toFixed(1)) : 0;
  } catch {
    return 0;
  }
}

function statusTone(status: DailyRow["status"]): "success" | "warning" | "danger" {
  if (status === "Present") return "success";
  if (status === "Incomplete") return "warning";
  return "danger";
}

export default function AdminMonthlyAttendanceReport({
  notify,
}: {
  notify: (m: string) => void;
}) {
  const currentDate = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(currentDate.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(currentDate.getFullYear());
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("all");
  const [employeesList, setEmployeesList] = useState<Employee[]>(employees);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [exportOpen, setExportOpen] = useState(false);
  const [workingDayPolicy, setWorkingDayPolicy] = useState<"mon-fri" | "mon-sat" | "all-days">(
    "mon-fri",
  );

  useEffect(() => {
    loadEmployees();
    loadRecords();
  }, []);

  async function loadEmployees() {
    try {
      const res = await fetch(`${API_URL}/employees`, { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.data) && data.data.length > 0) {
          setEmployeesList(data.data);
        }
      }
    } catch {
      /* keep seed employees on failure */
    }
  }

  async function loadRecords() {
    try {
      const res = await fetch(`${API_URL}/attendances`, { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.data)) {
          setRecords(data.data);
        }
      }
    } catch {
      /* leave records empty on failure */
    }
  }

  const activeEmployees = useMemo(
    () =>
      employeesList
        .filter((e) => e.status === "Active")
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [employeesList],
  );

  const employeeOptions = useMemo(
    () => [
      { label: "All Employees", value: "all", detail: "View all active staff" },
      ...activeEmployees.map((e) => ({
        label: e.fullName,
        value: e.id,
        detail: `${e.designation} · ${e.phone}`,
      })),
    ],
    [activeEmployees],
  );

  const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
  const todayStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}-${String(
    currentDate.getDate(),
  )}`.slice(0, 10);

  const targetDays = useMemo(() => {
    const list: string[] = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const dateObj = new Date(selectedYear, selectedMonth - 1, day);
      const dateString = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      if (dateString > todayStr) continue;

      const dayOfWeek = dateObj.getDay();
      if (workingDayPolicy === "mon-fri" && (dayOfWeek === 0 || dayOfWeek === 6)) continue;
      if (workingDayPolicy === "mon-sat" && dayOfWeek === 0) continue;

      list.push(dateString);
    }
    return list;
  }, [selectedYear, selectedMonth, daysInMonth, workingDayPolicy, todayStr]);

  const monthRecords = useMemo(() => {
    const prefix = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}`;
    return records.filter((r) => r.attendance_date && r.attendance_date.startsWith(prefix));
  }, [records, selectedYear, selectedMonth]);

  const employeeRecordMap = useMemo(() => {
    const map = new Map<string, Map<string, AttendanceRecord>>();
    monthRecords.forEach((r) => {
      if (!map.has(r.employee_id)) {
        map.set(r.employee_id, new Map());
      }
      map.get(r.employee_id)!.set(r.attendance_date, r);
    });
    return map;
  }, [monthRecords]);

  const dailyRows = useMemo<DailyRow[]>(() => {
    const rows: DailyRow[] = [];
    const targetEmps =
      selectedEmployeeId === "all"
        ? activeEmployees
        : activeEmployees.filter((e) => e.id === selectedEmployeeId);

    targetDays.forEach((dateStr) => {
      targetEmps.forEach((emp) => {
        const empMap = employeeRecordMap.get(emp.id);
        const rec = empMap ? empMap.get(dateStr) : undefined;

        let status: DailyRow["status"] = "Absent";
        let timeIn: string | null = null;
        let timeOut: string | null = null;
        let workingHours = 0;

        if (rec) {
          timeIn = rec.time_in;
          timeOut = rec.time_out;
          if (timeIn && timeOut) {
            status = "Present";
            workingHours = computeWorkingHours(timeIn, timeOut);
          } else if (timeIn) {
            status = "Incomplete";
          }
        }

        rows.push({
          date: dateStr,
          employeeId: emp.id,
          employeeName: emp.fullName,
          designation: emp.designation,
          timeIn,
          timeOut,
          workingHours,
          status,
        });
      });
    });

    return rows.sort(
      (a, b) => b.date.localeCompare(a.date) || a.employeeName.localeCompare(b.employeeName),
    );
  }, [targetDays, selectedEmployeeId, activeEmployees, employeeRecordMap]);

  function handleExportCSV() {
    setExportOpen(false);
    const headers = [
      "Date",
      "Employee ID",
      "Employee Name",
      "Designation",
      "Time In",
      "Time Out",
      "Working Hours",
      "Status",
    ];
    const csvRows = [headers.join(",")];

    dailyRows.forEach((r) => {
      csvRows.push(
        [
          r.date ? formatDisplayDate(r.date) : "-",
          r.employeeId,
          `"${r.employeeName}"`,
          `"${r.designation}"`,
          r.timeIn || "-",
          r.timeOut || "-",
          r.workingHours,
          r.status,
        ].join(","),
      );
    });

    const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance_report_${selectedYear}_${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify("Monthly attendance report exported to CSV successfully");
  }

  return (
    <main className="dashboard repair-page reports-page">
      <div className="repair-header reports-header">
        <div>
          <h2>Administrator Monthly Attendance Report</h2>
          <p>
            Comprehensive monthly breakdown of employee attendance, working hours, absences, and
            summaries.
          </p>
        </div>
        <div className="report-controls">
          <div className="menu-anchor">
            <button className="export-button" onClick={() => setExportOpen(!exportOpen)}>
              <Download size={15} /> Export / Print <span className="chevron-down">▼</span>
            </button>
            {exportOpen && (
              <div className="dropdown report-export">
                <button onClick={handleExportCSV}>
                  <FileSpreadsheet size={15} /> Export as CSV
                </button>
                <button
                  onClick={() => {
                    setExportOpen(false);
                    window.print();
                  }}
                >
                  <Printer size={15} /> Print Report
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <section className="custom-range">
        <label>
          Select Month
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            style={selectStyle}
          >
            {months.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          Select Year
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            style={selectStyle}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>

        <label>
          Select Employee
          <select
            value={selectedEmployeeId}
            onChange={(e) => setSelectedEmployeeId(e.target.value)}
            style={selectStyle}
          >
            {employeeOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          Working Day Policy
          <select
            value={workingDayPolicy}
            onChange={(e) => setWorkingDayPolicy(e.target.value as typeof workingDayPolicy)}
            style={selectStyle}
          >
            <option value="mon-fri">Mon - Fri (Excl. Weekends)</option>
            <option value="mon-sat">Mon - Sat (Excl. Sundays)</option>
            <option value="all-days">All Calendar Days</option>
          </select>
        </label>
      </section>

      <section className="panel report-detail">
        <div className="repair-table-heading">
          <div>
            <h3>Detailed Daily Attendance Records</h3>
            <p>
              Showing arrival times, departure times, working hours, and status for each eligible
              working day.
            </p>
          </div>
          <span
            style={{
              color: "var(--color-text-muted)",
              fontSize: "8px",
              fontWeight: 600,
              whiteSpace: "nowrap",
            }}
          >
            Total Records: {dailyRows.length}
          </span>
        </div>

        <div className="table-scroll">
          <table className="repair-table report-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Employee</th>
                <th>Designation</th>
                <th>Time In</th>
                <th>Time Out</th>
                <th>Working Hours</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {dailyRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-table">
                    No attendance records or working days found for the selected month and filters.
                  </td>
                </tr>
              ) : (
                dailyRows.map((row, idx) => (
                  <tr key={`${row.date}-${row.employeeId}-${idx}`}>
                    <td>
                      <b>{formatDisplayDate(row.date)}</b>
                    </td>
                    <td>
                      <b>{row.employeeName}</b>
                      <small>{row.employeeId}</small>
                    </td>
                    <td>{row.designation}</td>
                    <td>{row.timeIn || "—"}</td>
                    <td>{row.timeOut || "—"}</td>
                    <td>
                      <b>{row.workingHours > 0 ? `${row.workingHours} hrs` : "0 hrs"}</b>
                    </td>
                    <td>
                      <span className={`status-badge ${statusTone(row.status)}`}>
                        <span />
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}