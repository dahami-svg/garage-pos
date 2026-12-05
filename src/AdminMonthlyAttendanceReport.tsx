import { useEffect, useMemo, useState } from "react";
import { employees, type Employee } from "./db";
import {
  Download,
  FileSpreadsheet,
  Printer,
} from "lucide-react";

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

export default function AdminMonthlyAttendanceReport({ notify }: { notify: (m: string) => void }) {
  const currentDate = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(currentDate.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(currentDate.getFullYear());
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("all");
  const [employeesList, setEmployeesList] = useState<Employee[]>(employees);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [exportOpen, setExportOpen] = useState(false);
  const [workingDayPolicy, setWorkingDayPolicy] = useState<"mon-fri" | "mon-sat" | "all-days">("mon-fri");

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
    } catch {}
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

  const employeeOptions = useMemo(
    () => [
      { label: "All Employees", value: "all", detail: "View all active staff" },
  const employeeOptions = useMemo(
    () => [
      { label: "All Employees", value: "all", detail: "View all active staff" },
      ...activeEmployees.map((e) => ({
        label: e.fullName,
        value: e.id,
        detail: `${e.designation} · ${e.phone}`,
      })),
    ],
    [activeEmployees]
  );

  const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
  const todayStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}-${String(
    currentDate.getDate()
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

  function computeWorkingHours(timeIn: string | null, timeOut: string | null): number {
    if (!timeIn || !timeOut) return 0;
    try {
      const [inH, inM] = timeIn.split(":").map(Number);
      const [outH, outM] = timeOut.split(":").map(Number);
      const diff = (outH * 60 + outM) - (inH * 60 + inM);
      return diff > 0 ? Number((diff / 60).toFixed(1)) : 0;
    } catch {
      return 0;
    }
  }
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

  const dailyRows = useMemo<DailyRow[]>(() => {
    const rows: DailyRow[] = [];
    const targetEmps = selectedEmployeeId === "all" ? activeEmployees : activeEmployees.filter((e) => e.id === selectedEmployeeId);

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

    return rows.sort((a, b) => b.date.localeCompare(a.date) || a.employeeName.localeCompare(b.employeeName));
  }, [targetDays, selectedEmployeeId, activeEmployees, employeeRecordMap]);

  type EmployeeSummary = {
    employeeId: string;
    employeeName: string;
    designation: string;
    totalWorkingDays: number;
    daysPresent: number;
    daysAbsent: number;
    incompleteRecords: number;
    totalWorkingHours: number;
  };

  const employeeSummaries = useMemo<EmployeeSummary[]>(() => {
    const targetEmps = selectedEmployeeId === "all" ? activeEmployees : activeEmployees.filter((e) => e.id === selectedEmployeeId);

    return targetEmps.map((emp) => {
      const empMap = employeeRecordMap.get(emp.id);
      let daysPresent = 0;
      let daysAbsent = 0;
      let incompleteRecords = 0;
      let totalWorkingHours = 0;

      targetDays.forEach((dateStr) => {
        const rec = empMap ? empMap.get(dateStr) : undefined;
        if (rec && rec.time_in && rec.time_out) {
          daysPresent++;
          totalWorkingHours += computeWorkingHours(rec.time_in, rec.time_out);
        } else if (rec && rec.time_in) {
          incompleteRecords++;
        } else {
          daysAbsent++;
        }
      });

      return {
        employeeId: emp.id,
        employeeName: emp.fullName,
        designation: emp.designation,
        totalWorkingDays: targetDays.length,
  return (
    <main className="dashboard repair-page reports-page">
      <div className="repair-header reports-header">
        <div>
          <h2>Administrator Monthly Attendance Report</h2>
          <p>Comprehensive monthly breakdown of employee attendance, working hours, absences, and summaries.</p>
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
      <section className="custom-range" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "1rem", alignItems: "end" }}>
        <label style={{ display: "flex", flexDirection: "column", gap: "0.3rem", fontWeight: 500, fontSize: "0.85rem" }}>
          Select Month
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            style={{ padding: "0.5rem", borderRadius: "6px", border: "1px solid var(--border)", background: "var(--card)" }}
          >
            {months.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "flex", flexDirection: "column", gap: "0.3rem", fontWeight: 500, fontSize: "0.85rem" }}>
          Select Year
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            style={{ padding: "0.5rem", borderRadius: "6px", border: "1px solid var(--border)", background: "var(--card)" }}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "flex", flexDirection: "column", gap: "0.3rem", fontWeight: 500, fontSize: "0.85rem" }}>
          Select Employee
          <select
            value={selectedEmployeeId}
            onChange={(e) => setSelectedEmployeeId(e.target.value)}
            style={{ padding: "0.5rem", borderRadius: "6px", border: "1px solid var(--border)", background: "var(--card)" }}
          >
            {employeeOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "flex", flexDirection: "column", gap: "0.3rem", fontWeight: 500, fontSize: "0.85rem" }}>
          Working Day Policy
          <select
            value={workingDayPolicy}
            onChange={(e) => setWorkingDayPolicy(e.target.value as any)}
            style={{ padding: "0.5rem", borderRadius: "6px", border: "1px solid var(--border)", background: "var(--card)" }}
          >
            <option value="mon-fri">Mon - Fri (Excl. Weekends)</option>
            <option value="mon-sat">Mon - Sat (Excl. Sundays)</option>
            <option value="all-days">All Calendar Days</option>
          </select>
        </label>
      </section>


        daysPresent,
        daysAbsent,
        incompleteRecords,
        totalWorkingHours: Number(totalWorkingHours.toFixed(1)),
      };
    });
  }, [targetDays, selectedEmployeeId, activeEmployees, employeeRecordMap]);

  function handleExportCSV() {
      <section className="report-summary" style={{ marginTop: "1.5rem" }}>
        <div style={{ gridColumn: "1 / -1", marginBottom: "-0.5rem" }}>
          <h3 style={{ fontSize: "1.1rem", fontWeight: 600 }}>Monthly Employee Summaries ({months.find(m => m.value === selectedMonth)?.label} {selectedYear})</h3>
          <p style={{ fontSize: "0.85rem", color: "var(--muted)" }}>Aggregated totals across eligible working days ({targetDays.length} working days evaluated).</p>
        </div>

        {employeeSummaries.map((summary) => (
          <div key={summary.employeeId} className="summary-card" style={{ background: "var(--card)", padding: "1.25rem", borderRadius: "10px", border: "1px solid var(--border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.75rem" }}>
              <div>
                <h4 style={{ fontSize: "1rem", fontWeight: 600 }}>{summary.employeeName}</h4>
                <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>{summary.designation}</span>
              </div>
              <span className="badge" style={{ background: "var(--blue-bg)", color: "var(--blue)", padding: "0.2rem 0.6rem", borderRadius: "12px", fontSize: "0.75rem", fontWeight: 600 }}>
                {summary.employeeId}
              </span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem", fontSize: "0.85rem" }}>
              <div>
                <span style={{ color: "var(--muted)" }}>Working Days:</span> <b>{summary.totalWorkingDays}</b>
              </div>
              <div>
                <span style={{ color: "var(--muted)" }}>Days Present:</span> <b style={{ color: "var(--success)" }}>{summary.daysPresent}</b>
              </div>
              <div>
                <span style={{ color: "var(--muted)" }}>Days Absent:</span> <b style={{ color: "var(--danger)" }}>{summary.daysAbsent}</b>
              </div>
              <div>
                <span style={{ color: "var(--muted)" }}>Incomplete:</span> <b style={{ color: "var(--warning)" }}>{summary.incompleteRecords}</b>
              </div>
              <div style={{ gridColumn: "1 / -1", marginTop: "0.25rem", borderTop: "1px solid var(--border)", paddingTop: "0.35rem" }}>
                <span style={{ color: "var(--muted)" }}>Total Working Hours:</span> <b style={{ color: "var(--primary)" }}>{summary.totalWorkingHours} hrs</b>
              </div>
            </div>
          </div>
        ))}
      </section>

    setExportOpen(false);
    const headers = ["Date", "Employee ID", "Employee Name", "Designation", "Time In", "Time Out", "Working Hours", "Status"];
    const csvRows = [headers.join(",")];

    dailyRows.forEach((r) => {
      csvRows.push(
        [
          r.date,
          r.employeeId,
          `"${r.employeeName}"`,
          `"${r.designation}"`,
          r.timeIn || "-",
      <section className="panel report-detail" style={{ marginTop: "2rem", background: "var(--card)", borderRadius: "10px", border: "1px solid var(--border)", padding: "1.5rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
          <div>
            <h3 style={{ fontSize: "1.1rem", fontWeight: 600 }}>Detailed Daily Attendance Records</h3>
            <p style={{ fontSize: "0.85rem", color: "var(--muted)" }}>Showing arrival times, departure times, working hours, and status for each eligible working day.</p>
          </div>
          <span style={{ fontSize: "0.85rem", color: "var(--muted)" }}>Total Records: {dailyRows.length}</span>
        </div>

        <div className="table-scroll">
          <table className="repair-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border)", textAlign: "left", color: "var(--muted)" }}>
                <th style={{ padding: "0.75rem" }}>Date</th>
                <th style={{ padding: "0.75rem" }}>Employee</th>
                <th style={{ padding: "0.75rem" }}>Designation</th>
                <th style={{ padding: "0.75rem" }}>Time In</th>
                <th style={{ padding: "0.75rem" }}>Time Out</th>
                <th style={{ padding: "0.75rem" }}>Working Hours</th>
                <th style={{ padding: "0.75rem" }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {dailyRows.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", padding: "2rem", color: "var(--muted)" }}>
                    No attendance records or working days found for the selected month and filters.
                  </td>
                </tr>
              ) : (
                dailyRows.map((row, idx) => (
                  <tr key={idx} style={{ borderBottom: "1px solid var(--border)" }}>
                    <td style={{ padding: "0.75rem", fontWeight: 500 }}>{row.date}</td>
                    <td style={{ padding: "0.75rem" }}>
                      <div style={{ fontWeight: 500 }}>{row.employeeName}</div>
                      <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>{row.employeeId}</div>
                    </td>
                    <td style={{ padding: "0.75rem" }}>{row.designation}</td>
                    <td style={{ padding: "0.75rem" }}>{row.timeIn ? <span style={{ fontFamily: "monospace" }}>{row.timeIn}</span> : <span style={{ color: "var(--muted)" }}>—</span>}</td>
                    <td style={{ padding: "0.75rem" }}>{row.timeOut ? <span style={{ fontFamily: "monospace" }}>{row.timeOut}</span> : <span style={{ color: "var(--muted)" }}>—</span>}</td>
                    <td style={{ padding: "0.75rem", fontWeight: row.workingHours > 0 ? 600 : 400 }}>
                      {row.workingHours > 0 ? `${row.workingHours} hrs` : <span style={{ color: "var(--muted)" }}>0 hrs</span>}
                    </td>
                    <td style={{ padding: "0.75rem" }}>
                      <span
                        className="badge"
                        style={{
                          padding: "0.2rem 0.6rem",
                          borderRadius: "12px",
                          fontSize: "0.75rem",
                          fontWeight: 600,
                          background:
                            row.status === "Present"
                              ? "var(--success-bg, #d1fae5)"
                              : row.status === "Incomplete"
                              ? "var(--warning-bg, #fef3c7)"
                              : "var(--danger-bg, #fee2e2)",
                          color:
                            row.status === "Present"
                              ? "var(--success, #065f46)"
                              : row.status === "Incomplete"
                              ? "var(--warning, #92400e)"
                              : "var(--danger, #991b1b)",
                        }}
                      >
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

          r.timeOut || "-",
          r.workingHours,
          r.status,
        ].join(",")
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


      ...activeEmployees.map((e) => ({
        label: e.fullName,
        value: e.id,
        detail: `${e.designation} · ${e.phone}`,
      })),
    ],
    [activeEmployees]
  );

  const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
  const todayStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}-${String(
    currentDate.getDate()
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

  function computeWorkingHours(timeIn: string | null, timeOut: string | null): number {
    if (!timeIn || !timeOut) return 0;
    try {
      const [inH, inM] = timeIn.split(":").map(Number);
      const [outH, outM] = timeOut.split(":").map(Number);
      const diff = (outH * 60 + outM) - (inH * 60 + inM);
      return diff > 0 ? Number((diff / 60).toFixed(1)) : 0;
    } catch {
      return 0;
    }
  }

  }

  async function loadRecords() {
    try {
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

  const dailyRows = useMemo<DailyRow[]>(() => {
    const rows: DailyRow[] = [];
    const targetEmps = selectedEmployeeId === "all" ? activeEmployees : activeEmployees.filter((e) => e.id === selectedEmployeeId);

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

    return rows.sort((a, b) => b.date.localeCompare(a.date) || a.employeeName.localeCompare(b.employeeName));
  }, [targetDays, selectedEmployeeId, activeEmployees, employeeRecordMap]);

  type EmployeeSummary = {
    employeeId: string;
    employeeName: string;
    designation: string;
    totalWorkingDays: number;
    daysPresent: number;
    daysAbsent: number;
    incompleteRecords: number;
    totalWorkingHours: number;
  };

  const employeeSummaries = useMemo<EmployeeSummary[]>(() => {
    const targetEmps = selectedEmployeeId === "all" ? activeEmployees : activeEmployees.filter((e) => e.id === selectedEmployeeId);

    return targetEmps.map((emp) => {
      const empMap = employeeRecordMap.get(emp.id);
      let daysPresent = 0;
      let daysAbsent = 0;
      let incompleteRecords = 0;
      let totalWorkingHours = 0;

      targetDays.forEach((dateStr) => {
        const rec = empMap ? empMap.get(dateStr) : undefined;
        if (rec && rec.time_in && rec.time_out) {
          daysPresent++;
          totalWorkingHours += computeWorkingHours(rec.time_in, rec.time_out);
        } else if (rec && rec.time_in) {
          incompleteRecords++;
        } else {
          daysAbsent++;
        }
      });

      return {
        employeeId: emp.id,
        employeeName: emp.fullName,
        designation: emp.designation,
        totalWorkingDays: targetDays.length,
        daysPresent,
        daysAbsent,
        incompleteRecords,
        totalWorkingHours: Number(totalWorkingHours.toFixed(1)),
      };
    });
  }, [targetDays, selectedEmployeeId, activeEmployees, employeeRecordMap]);

  function handleExportCSV() {
    setExportOpen(false);
    const headers = ["Date", "Employee ID", "Employee Name", "Designation", "Time In", "Time Out", "Working Hours", "Status"];
    const csvRows = [headers.join(",")];

    dailyRows.forEach((r) => {
      csvRows.push(
        [
          r.date,
          r.employeeId,
          `"${r.employeeName}"`,
          `"${r.designation}"`,
          r.timeIn || "-",
          r.timeOut || "-",
          r.workingHours,
          r.status,
        ].join(",")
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

      const res = await fetch(`${API_URL}/attendances`, { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.data)) {
          setRecords(data.data);
        }
      }
    } catch {}
  }

  const activeEmployees = useMemo(
    () => employeesList.filter((e) => e.status === "Active").sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [employeesList]
  );
