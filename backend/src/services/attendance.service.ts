import { prisma } from "../config/prisma";
import { getSettings } from "./settings.service";

const COLOMBO_OFFSET_MINUTES = 5 * 60 + 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_STANDARD_HOURS = 8;

export function getTimezoneLabel() {
  return "Asia/Colombo";
}

export function getColomboNow() {
  const now = new Date();
  const utcMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
    now.getUTCHours(),
    now.getUTCMinutes(),
    now.getUTCSeconds(),
    now.getUTCMilliseconds(),
  );
  return new Date(utcMs + COLOMBO_OFFSET_MINUTES * 60 * 1000);
}

function shiftToColombo(d: Date): Date {
  return new Date(d.getTime() + COLOMBO_OFFSET_MINUTES * 60 * 1000);
}

function formatColomboDate(d: Date): string {
  const c = shiftToColombo(d);
  const y = c.getUTCFullYear();
  const m = String(c.getUTCMonth() + 1).padStart(2, "0");
  const day = String(c.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatColomboTime(d: Date): string {
  const c = shiftToColombo(d);
  const h = String(c.getUTCHours()).padStart(2, "0");
  const mi = String(c.getUTCMinutes()).padStart(2, "0");
  return `${h}:${mi}`;
}

export function toColomboDateTime(dateStr: string, timeStr: string): string {
  return `${dateStr}T${timeStr}:00+05:30`;
}

export function parseColomboDateTime(value: string | null): {
  date: string;
  time: string;
} | null {
  if (!value) return null;
  const m = String(value).match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  if (!m) return null;
  return { date: m[1], time: m[2] };
}

function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isValidTimeString(value: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(value)) return false;
  const [hour, minute] = value.split(":").map(Number);
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}

function requireDate(value: unknown, field: string): string {
  const date = String(value ?? "").trim();
  if (!isValidDateString(date)) {
    throw new Error(`${field} must be a valid date in YYYY-MM-DD format.`);
  }
  return date;
}

function requireTime(value: unknown, field: string): string {
  const time = String(value ?? "").trim();
  if (!isValidTimeString(time)) {
    throw new Error(`${field} must be a valid time in HH:mm format.`);
  }
  return time;
}

/** Converts a validated Colombo date/time pair to a real instant for storage. */
function buildDateTime(date: string, time: string): Date {
  return new Date(toColomboDateTime(date, time));
}

function roundHours(milliseconds: number): number {
  return Math.round((milliseconds / 3_600_000) * 100) / 100;
}

export async function getStandardWorkingHours(): Promise<number> {
  const settings = await getSettings();
  const configured = Number(settings.standardWorkingHours);
  if (Number.isFinite(configured) && configured > 0 && configured <= 24) {
    return configured;
  }
  return DEFAULT_STANDARD_HOURS;
}

export function calculateWorkingHours(
  timeIn: Date | null,
  timeOut: Date | null,
  standardHours: number,
): { total: number; regular: number; overtime: number } {
  if (!timeIn || !timeOut) return { total: 0, regular: 0, overtime: 0 };
  const durationMs = timeOut.getTime() - timeIn.getTime();
  if (durationMs < 0) return { total: 0, regular: 0, overtime: 0 };
  const standardMs = standardHours * 3_600_000;
  return {
    total: roundHours(durationMs),
    regular: roundHours(Math.min(durationMs, standardMs)),
    overtime: roundHours(Math.max(0, durationMs - standardMs)),
  };
}

export type CreateAttendanceInput = {
  employeeId: string;
  employeeName: string;
  attendanceDate: string;
  timeIn: string;
  timeInDate?: string;
  timeOut?: string;
  timeOutDate?: string;
  remarks?: string;
  createdBy?: bigint;
};

export type AttendanceRecord = {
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
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

async function mapAttendance(row: any): Promise<AttendanceRecord> {
  const timeIn = row.time_in ? new Date(row.time_in) : null;
  const timeOut = row.time_out ? new Date(row.time_out) : null;
  const hours = calculateWorkingHours(timeIn, timeOut, await getStandardWorkingHours());
  return {
    id: row.id.toString(),
    attendance_code: row.attendance_code,
    employee_id: row.employee_id.toString(),
    employee_name: row.employee_name,
    attendance_date: formatColomboDate(
      row.attendance_date ? new Date(row.attendance_date) : new Date(),
    ),
    time_in: timeIn ? formatColomboTime(timeIn) : null,
    time_in_date: timeIn ? formatColomboDate(timeIn) : null,
    time_out: timeOut ? formatColomboTime(timeOut) : null,
    time_out_date: timeOut ? formatColomboDate(timeOut) : null,
    remarks: row.remarks ?? null,
    total_hours: hours.total,
    regular_hours: hours.regular,
    overtime_hours: hours.overtime,
    created_by: row.created_by ? row.created_by.toString() : null,
    created_at: row.created_at ? new Date(row.created_at).toISOString() : "",
    updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : "",
  };
}

async function mapAttendances(rows: any[]): Promise<AttendanceRecord[]> {
  const standardHours = await getStandardWorkingHours();
  return rows.map((row) => {
    const timeIn = row.time_in ? new Date(row.time_in) : null;
    const timeOut = row.time_out ? new Date(row.time_out) : null;
    const hours = calculateWorkingHours(timeIn, timeOut, standardHours);
    return {
      id: row.id.toString(),
      attendance_code: row.attendance_code,
      employee_id: row.employee_id.toString(),
      employee_name: row.employee_name,
      attendance_date: formatColomboDate(
        row.attendance_date ? new Date(row.attendance_date) : new Date(),
      ),
      time_in: timeIn ? formatColomboTime(timeIn) : null,
      time_in_date: timeIn ? formatColomboDate(timeIn) : null,
      time_out: timeOut ? formatColomboTime(timeOut) : null,
      time_out_date: timeOut ? formatColomboDate(timeOut) : null,
      remarks: row.remarks ?? null,
      total_hours: hours.total,
      regular_hours: hours.regular,
      overtime_hours: hours.overtime,
      created_by: row.created_by ? row.created_by.toString() : null,
      created_at: row.created_at ? new Date(row.created_at).toISOString() : "",
      updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : "",
    };
  });
}

export async function listAttendances({
  employeeId,
  date,
  from,
  to,
  limit = 100,
}: {
  employeeId?: string;
  date?: string;
  from?: string;
  to?: string;
  limit?: number;
}): Promise<AttendanceRecord[]> {
  const where: any = {};
  if (employeeId) where.employee_id = BigInt(employeeId);
  if (date) {
    const day = requireDate(date, "Date");
    const start = new Date(`${day}T00:00:00+05:30`).getTime();
    where.attendance_date = { gte: new Date(start), lt: new Date(start + DAY_MS) };
  } else {
    if (from) {
      const day = requireDate(from, "From date");
      where.attendance_date = {
        ...where.attendance_date,
        gte: new Date(`${day}T00:00:00+05:30`),
      };
    }
    if (to) {
      const day = requireDate(to, "To date");
      const end = new Date(`${day}T00:00:00+05:30`).getTime();
      where.attendance_date = {
        ...where.attendance_date,
        lt: new Date(end + DAY_MS),
      };
    }
  }

  const rows = await prisma.attendances.findMany({
    where,
    orderBy: [{ attendance_date: "desc" }, { time_in: "desc" }],
    take: Math.min(Math.max(Number(limit) || 100, 1), 5000),
  });

  return mapAttendances(rows);
}

export async function getAttendanceById(id: bigint): Promise<AttendanceRecord | null> {
  const row = await prisma.attendances.findUnique({ where: { id } });
  if (!row) return null;
  return mapAttendance(row);
}

export async function getAttendanceByEmployeeAndDate(
  employeeId: string,
  date: string,
): Promise<AttendanceRecord | null> {
  const day = requireDate(date, "Attendance date");
  const start = new Date(`${day}T00:00:00+05:30`).getTime();
  const row = await prisma.attendances.findFirst({
    where: {
      employee_id: BigInt(employeeId),
      attendance_date: { gte: new Date(start), lt: new Date(start + DAY_MS) },
    },
  });
  if (!row) return null;
  return mapAttendance(row);
}

export async function createAttendance(input: CreateAttendanceInput): Promise<AttendanceRecord> {
  if (!input.employeeId?.trim()) {
    throw new Error("Employee is required.");
  }
  if (!input.employeeName?.trim()) {
    throw new Error("Employee name is required.");
  }

  // Validate all date/time values before touching employee or attendance tables.
  const attendanceDate = requireDate(input.attendanceDate, "Attendance date");
  const timeInDate = requireDate(input.timeInDate ?? attendanceDate, "Time In date");
  const timeIn = requireTime(input.timeIn, "Time In");
  const timeOutDate = input.timeOut ? requireDate(input.timeOutDate ?? attendanceDate, "Time Out date") : null;
  const timeOut = input.timeOut ? requireTime(input.timeOut, "Time Out") : null;

  const employee = await prisma.employees.findUnique({
    where: { id: BigInt(input.employeeId) },
    select: { id: true, full_name: true, is_active: true },
  });
  if (!employee) throw new Error("Selected employee was not found.");
  if (!employee.is_active) throw new Error("Inactive employees cannot be recorded.");

  // One record per employee per Time In day. Older shifts without a Time Out
  // remain open and can be completed later with PATCH.
  const existing = await getAttendanceByEmployeeAndDate(input.employeeId, timeInDate);
  if (existing) {
    throw new Error(
      `An attendance record already exists for ${employee.full_name} on ${timeInDate}. Edit that record instead.`,
    );
  }

  const timeInDateTime = buildDateTime(timeInDate, timeIn);
  let timeOutDateTime: Date | null = null;
  if (timeOut && timeOutDate) {
    timeOutDateTime = buildDateTime(timeOutDate, timeOut);
    if (timeOutDateTime.getTime() < timeInDateTime.getTime()) {
      throw new Error("Time Out must be after Time In. Use the Time Out date for overnight shifts.");
    }
  }

  const max = await prisma.attendances.aggregate({ _max: { id: true } });
  const nextId = (max._max.id ? Number(max._max.id) : 0) + 1;
  const attendanceCode = `ATT-${String(nextId).padStart(4, "0")}`;

  const row = await prisma.attendances.create({
    data: {
      attendance_code: attendanceCode,
      employee_id: BigInt(input.employeeId),
      employee_name: employee.full_name,
      attendance_date: buildDateTime(timeInDate, "00:00"),
      time_in: timeInDateTime,
      time_out: timeOutDateTime,
      remarks: input.remarks?.trim() || null,
      created_by: input.createdBy ?? null,
    },
  });

  return mapAttendance(row);
}

export type UpdateAttendanceInput = {
  timeIn?: string;
  timeInDate?: string;
  timeOut?: string | null;
  timeOutDate?: string;
  remarks?: string | null;
  updatedBy?: bigint;
};

export async function updateAttendance(
  id: bigint,
  input: UpdateAttendanceInput,
): Promise<AttendanceRecord> {
  const existing = await prisma.attendances.findUnique({ where: { id } });
  if (!existing) {
    throw new Error("Attendance record not found.");
  }

  // Only fields explicitly supplied are changed. This keeps an open shift's
  // original Time In/date intact when the cashier records Time Out later.
  let timeIn = existing.time_in ? new Date(existing.time_in) : null;
  if (input.timeIn !== undefined) {
    if (!String(input.timeIn ?? "").trim()) throw new Error("Time In cannot be empty.");
    const date = requireDate(input.timeInDate ?? formatColomboDate(timeIn ?? new Date(existing.attendance_date)), "Time In date");
    timeIn = buildDateTime(date, requireTime(input.timeIn, "Time In"));
  }

  let timeOut = existing.time_out ? new Date(existing.time_out) : null;
  if (input.timeOut !== undefined) {
    if (input.timeOut === null || String(input.timeOut).trim() === "") {
      timeOut = null;
    } else {
      const date = requireDate(
        input.timeOutDate ?? (timeOut ? formatColomboDate(timeOut) : formatColomboDate(timeIn ?? new Date(existing.attendance_date))),
        "Time Out date",
      );
      timeOut = buildDateTime(date, requireTime(input.timeOut, "Time Out"));
    }
  }

  if (timeIn && timeOut && timeOut.getTime() < timeIn.getTime()) {
    throw new Error("Time Out must be after Time In. Use the Time Out date for overnight shifts.");
  }

  const updateData: any = {
    updated_at: new Date(),
  };
  if (input.timeIn !== undefined) {
    updateData.time_in = timeIn;
    updateData.attendance_date = buildDateTime(formatColomboDate(timeIn!), "00:00");
  }
  if (input.timeOut !== undefined) updateData.time_out = timeOut;
  if (input.remarks !== undefined) {
    updateData.remarks = typeof input.remarks === "string" ? input.remarks.trim() || null : null;
  }
  if (input.updatedBy !== undefined) updateData.updated_by = input.updatedBy;

  const row = await prisma.attendances.update({ where: { id }, data: updateData });
  return mapAttendance(row);
}

export async function deleteAttendance(id: bigint): Promise<void> {
  await prisma.attendances.delete({ where: { id } });
}

export type AttendanceSummaryRow = {
  employeeId: string;
  employeeName: string;
  daysWorked: number;
  totalHours: number;
  regularHours: number;
  overtimeHours: number;
};

export type AttendanceSummary = {
  view: "daily" | "monthly";
  date: string | null;
  month: string;
  standardHours: number;
  timezone: string;
  totalEmployees: number;
  employeesPresent: number;
  totalHours: number;
  totalOvertimeHours: number;
  rows: AttendanceSummaryRow[];
  records: AttendanceRecord[];
};

/**
 * Builds daily/monthly summaries from saved records. Shifts are grouped by the
 * Time In date, so an evening shift ending the next morning is counted once.
 */
export async function getAttendanceSummary({
  view = "daily",
  date,
  month,
  employeeId,
}: {
  view?: "daily" | "monthly";
  date?: string;
  month?: string;
  employeeId?: string;
}): Promise<AttendanceSummary> {
  const standardHours = await getStandardWorkingHours();
  const parsedMonth = month && /^\d{4}-\d{2}$/.test(month)
    ? month
    : formatColomboDate(getColomboNow()).slice(0, 7);
  const [year, monthNumber] = parsedMonth.split("-").map(Number);
  const from = `${parsedMonth}-01`;
  const to = `${parsedMonth}-${String(new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()).padStart(2, "0")}`;
  const selectedDate = date && isValidDateString(date) ? date : formatColomboDate(getColomboNow());

  const employeeWhere = employeeId ? { id: BigInt(employeeId) } : {};
  const employees = await prisma.employees.findMany({
    where: employeeWhere,
    orderBy: { full_name: "asc" },
    select: { id: true, full_name: true, is_active: true },
  });

  const range =
    view === "monthly"
      ? {
          gte: new Date(`${from}T00:00:00+05:30`),
          lt: new Date(new Date(`${to}T00:00:00+05:30`).getTime() + DAY_MS),
        }
      : {
          gte: new Date(`${selectedDate}T00:00:00+05:30`),
          lt: new Date(new Date(`${selectedDate}T00:00:00+05:30`).getTime() + DAY_MS),
        };

  const saved = await prisma.attendances.findMany({
    where: {
      ...(employeeId ? { employee_id: BigInt(employeeId) } : {}),
      attendance_date: range,
    },
    orderBy: [{ attendance_date: "desc" }, { time_in: "desc" }],
  });

  const grouped = new Map<string, AttendanceSummaryRow>();
  for (const employee of employees) {
    grouped.set(employee.id.toString(), {
      employeeId: employee.id.toString(),
      employeeName: employee.full_name,
      daysWorked: 0,
      totalHours: 0,
      regularHours: 0,
      overtimeHours: 0,
    });
  }

  let totalMs = 0;
  let regularMs = 0;
  let overtimeMs = 0;
  let employeesPresent = 0;

  for (const record of saved) {
    const key = record.employee_id.toString();
    const row = grouped.get(key) ?? {
      employeeId: key,
      employeeName: record.employee_name,
      daysWorked: 0,
      totalHours: 0,
      regularHours: 0,
      overtimeHours: 0,
    };
    const hours = calculateWorkingHours(
      record.time_in ? new Date(record.time_in) : null,
      record.time_out ? new Date(record.time_out) : null,
      standardHours,
    );
    const durationMs =
      record.time_in && record.time_out
        ? new Date(record.time_out).getTime() - new Date(record.time_in).getTime()
        : 0;
    if (record.time_in) employeesPresent += 1;
    row.daysWorked += 1;
    row.totalHours = roundHours(row.totalHours * 3_600_000 + durationMs);
    row.regularHours = roundHours(row.regularHours * 3_600_000 + hours.regular * 3_600_000);
    row.overtimeHours = roundHours(row.overtimeHours * 3_600_000 + hours.overtime * 3_600_000);
    grouped.set(key, row);
    totalMs += durationMs > 0 ? durationMs : 0;
    regularMs += hours.regular * 3_600_000;
    overtimeMs += hours.overtime * 3_600_000;
  }

  const rows = [...grouped.values()].sort((a, b) => a.employeeName.localeCompare(b.employeeName));
  return {
    view,
    date: view === "daily" ? selectedDate : null,
    month: parsedMonth,
    standardHours,
    timezone: getTimezoneLabel(),
    totalEmployees: employees.length,
    employeesPresent,
    totalHours: roundHours(totalMs),
    totalOvertimeHours: roundHours(overtimeMs),
    rows,
    records: await mapAttendances(saved),
  };
}
