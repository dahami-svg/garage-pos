
import { prisma } from "../config/prisma";

const COLOMBO_OFFSET_MINUTES = 5 * 60 + 30;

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
  const colomboMs = utcMs + COLOMBO_OFFSET_MINUTES * 60 * 1000;
  return new Date(colomboMs);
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

export type CreateAttendanceInput = {
  employeeId: string;
  employeeName: string;
  attendanceDate: string;
  timeIn: string;
  timeOut?: string;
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
  time_out: string | null;
  remarks: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

function mapAttendance(row: any): AttendanceRecord {
  return {
    id: row.id.toString(),
    attendance_code: row.attendance_code,
    employee_id: row.employee_id.toString(),
    employee_name: row.employee_name,
    attendance_date: formatColomboDate(
      row.attendance_date ? new Date(row.attendance_date) : new Date(),
    ),
    time_in: row.time_in ? formatColomboTime(new Date(row.time_in)) : null,
    time_out: row.time_out ? formatColomboTime(new Date(row.time_out)) : null,
    remarks: row.remarks ?? null,
    created_by: row.created_by ? row.created_by.toString() : null,
    created_at: row.created_at ? new Date(row.created_at).toISOString() : "",
    updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : "",
  };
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
    const start = new Date(`${date}T00:00:00+05:30`).getTime();
    where.attendance_date = { gte: new Date(start), lt: new Date(start + 24 * 60 * 60 * 1000) };
  } else {
    if (from) {
      where.attendance_date = {
        ...where.attendance_date,
        gte: new Date(`${from}T00:00:00+05:30`),
      };
    }
    if (to) {
      const end = new Date(`${to}T00:00:00+05:30`).getTime();
      where.attendance_date = {
        ...where.attendance_date,
        lt: new Date(end + 24 * 60 * 60 * 1000),
      };
    }
  }

  const rows = await prisma.attendances.findMany({
    where,
    orderBy: [{ attendance_date: "desc" }, { time_in: "desc" }],
    take: limit,
  });

  return rows.map(mapAttendance);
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
  const row = await prisma.attendances.findFirst({
    where: {
      employee_id: BigInt(employeeId),
      attendance_date: {
        gte: new Date(`${date}T00:00:00+05:30`),
        lt: new Date(new Date(`${date}T00:00:00+05:30`).getTime() + 24 * 60 * 60 * 1000),
      },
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
  if (!input.attendanceDate) {
    throw new Error("Attendance date is required.");
  }
  if (!input.timeIn) {
    throw new Error("Time In is required.");
  }

  const dateStr = input.attendanceDate;
  const timeInStr = input.timeIn;

  const existing = await getAttendanceByEmployeeAndDate(input.employeeId, dateStr);
  if (existing) {
    throw new Error(
      `An attendance record already exists for ${input.employeeName} on ${dateStr}.`,
    );
  }

  let max = await prisma.attendances.aggregate({ _max: { id: true } });
  const nextId = (max._max.id ? Number(max._max.id) : 0) + 1;
  const attendanceCode = `ATT-${String(nextId).padStart(4, "0")}`;

  const timeInDateTime = toColomboDateTime(dateStr, timeInStr);
  let timeOutDateTime: string | null = null;
  if (input.timeOut) {
    timeOutDateTime = toColomboDateTime(dateStr, input.timeOut);
    const inMs = new Date(timeInDateTime).getTime();
    const outMs = new Date(timeOutDateTime).getTime();
    if (outMs < inMs) {
      throw new Error("Time Out cannot be earlier than Time In.");
    }
  }

  const row = await prisma.attendances.create({
    data: {
      attendance_code: attendanceCode,
      employee_id: BigInt(input.employeeId),
      employee_name: input.employeeName,
      attendance_date: new Date(toColomboDateTime(dateStr, "00:00")),
      time_in: new Date(timeInDateTime),
      time_out: timeOutDateTime ? new Date(timeOutDateTime) : null,
      remarks: input.remarks ?? null,
      created_by: input.createdBy ?? null,
    },
  });

  return mapAttendance(row);
}

export async function updateAttendance(
  id: bigint,
  input: { timeIn?: string | null; timeOut?: string | null; remarks?: string | null },
): Promise<AttendanceRecord> {
  const existing = await prisma.attendances.findUnique({ where: { id } });
  if (!existing) {
    throw new Error("Attendance record not found.");
  }

  const dateStr = formatColomboDate(new Date(existing.attendance_date));

  // Determine effective timeIn
  let timeInDateTime = existing.time_in ? new Date(existing.time_in) : null;
  let activeTimeInStr = existing.time_in ? formatColomboTime(new Date(existing.time_in)) : "";

  if (input.timeIn !== undefined) {
    if (input.timeIn === null || input.timeIn === "") {
      throw new Error("Time In cannot be empty.");
    }
    const tiStr = toColomboDateTime(dateStr, input.timeIn);
    timeInDateTime = new Date(tiStr);
    activeTimeInStr = input.timeIn;
  }

  // Determine effective timeOut
  let timeOutDateTime = existing.time_out ? new Date(existing.time_out) : null;
  let activeTimeOutStr = existing.time_out ? formatColomboTime(new Date(existing.time_out)) : "";

  if (input.timeOut !== undefined) {
    if (input.timeOut === null || input.timeOut === "") {
      timeOutDateTime = null;
      activeTimeOutStr = "";
    } else {
      const toStr = toColomboDateTime(dateStr, input.timeOut);
      timeOutDateTime = new Date(toStr);
      activeTimeOutStr = input.timeOut;
    }
  }

  // If both activeTimeInStr and activeTimeOutStr exist, validate order
  if (activeTimeInStr && activeTimeOutStr) {
    const inMs = new Date(toColomboDateTime(dateStr, activeTimeInStr)).getTime();
    const outMs = new Date(toColomboDateTime(dateStr, activeTimeOutStr)).getTime();
    if (outMs < inMs) {
      throw new Error("Time Out cannot be earlier than Time In.");
    }
  }

  const updateData: any = {};
  if (input.timeIn !== undefined && input.timeIn !== null && input.timeIn !== "") {
    updateData.time_in = timeInDateTime;
  }
  if (input.timeOut !== undefined) {
    updateData.time_out = timeOutDateTime;
  }
  if (input.remarks !== undefined) {
    updateData.remarks = input.remarks === "" ? null : input.remarks;
  }

  const row = await prisma.attendances.update({ where: { id }, data: updateData });
  return mapAttendance(row);
}

export async function deleteAttendance(id: bigint): Promise<void> {
  await prisma.attendances.delete({ where: { id } });
}
