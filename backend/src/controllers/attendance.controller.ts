import type { RequestHandler } from "express";
import {
  createAttendance,
  updateAttendance,
  deleteAttendance,
  listAttendances,
  getAttendanceById,
  getAttendanceSummary,
} from "../services/attendance.service";
import { getSettings, updateSettings } from "../services/settings.service";
import { prisma } from "../config/prisma";

function pickString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function optionalString(value: unknown): string | null | undefined {
  if (value === null) return null;
  if (typeof value === "string") return value;
  return undefined;
}

function authUserId(res: { locals: { authUser?: { id: string } } }): bigint | undefined {
  const id = res.locals.authUser?.id;
  if (!id) return undefined;
  try {
    return BigInt(id);
  } catch {
    return undefined;
  }
}

function sendValidationError(res: import("express").Response, error: unknown): void {
  const message = error instanceof Error ? error.message : "Unable to process attendance.";
  const status = message.includes("not found") ? 404 : message.includes("already exists") ? 409 : 400;
  res.status(status).json({ success: false, message });
}

export const listAttendancesHandler: RequestHandler = async (req, res) => {
  try {
    const records = await listAttendances({
      employeeId: pickString(req.query.employee_id),
      date: pickString(req.query.date),
      from: pickString(req.query.from),
      to: pickString(req.query.to),
      limit: req.query.limit ? Number(req.query.limit) : 100,
    });

    res.status(200).json({
      success: true,
      data: records,
      count: records.length,
    });
  } catch (error) {
    sendValidationError(res, error);
  }
};

export const getAttendanceSummaryHandler: RequestHandler = async (req, res) => {
  try {
    const view = req.query.view === "monthly" ? "monthly" : "daily";
    const summary = await getAttendanceSummary({
      view,
      date: pickString(req.query.date),
      month: pickString(req.query.month),
      employeeId: pickString(req.query.employee_id),
    });
    res.status(200).json({ success: true, data: summary });
  } catch (error) {
    sendValidationError(res, error);
  }
};

export const getStandardHoursHandler: RequestHandler = async (_req, res) => {
  try {
    const settings = await getSettings();
    res.status(200).json({
      success: true,
      data: {
        standardHours: Number(settings.standardWorkingHours) || 8,
        timezone: "Asia/Colombo",
      },
    });
  } catch (error) {
    sendValidationError(res, error);
  }
};

/** Owner/Administrator setting. 8 hours is the default daily standard. */
export const updateStandardHoursHandler: RequestHandler = async (req, res) => {
  try {
    const raw = (req.body as any)?.standardHours ?? (req.body as any)?.standardWorkingHours;
    const hours = Number(raw);
    if (!Number.isFinite(hours) || hours < 1 || hours > 24) {
      res.status(400).json({
        success: false,
        message: "Standard working hours must be between 1 and 24.",
      });
      return;
    }
    const settings = await updateSettings({ standardWorkingHours: hours });
    res.status(200).json({
      success: true,
      message: "Standard working hours updated.",
      data: { standardHours: Number(settings.standardWorkingHours) || hours },
    });
  } catch (error) {
    sendValidationError(res, error);
  }
};

export const getAttendanceHandler: RequestHandler = async (req, res) => {
  try {
    const id = BigInt(String(req.params.id));
    const record = await getAttendanceById(id);
    if (!record) {
      res.status(404).json({ success: false, message: "Attendance record not found." });
      return;
    }
    res.status(200).json({ success: true, data: record });
  } catch (error) {
    sendValidationError(res, error);
  }
};

export const createAttendanceHandler: RequestHandler = async (req, res) => {
  try {
    const body = req.body as any;
    const userId = authUserId(res);

    const record = await createAttendance({
      employeeId: pickString(body.employee_id) ?? "",
      employeeName: pickString(body.employee_name) ?? "",
      attendanceDate: pickString(body.attendance_date) ?? "",
      timeIn: pickString(body.time_in) ?? "",
      timeInDate: pickString(body.time_in_date),
      timeOut: pickString(body.time_out),
      timeOutDate: pickString(body.time_out_date),
      remarks: pickString(body.remarks),
      createdBy: userId,
    });

    if (userId) {
      try {
        const ip = req.ip || req.socket.remoteAddress || null;
        await prisma.audit_logs.create({
          data: {
            user_id: userId,
            action: "CREATE_ATTENDANCE",
            table_name: "attendances",
            record_id: BigInt(record.id),
            description: `Created attendance record ${record.attendance_code} for employee ${record.employee_id} (${record.employee_name})`,
            ip_address: ip ? String(ip) : null,
          },
        });
      } catch (auditErr) {
        console.error("Failed to write audit log for attendance creation:", auditErr);
      }
    }

    res.status(201).json({
      success: true,
      message: "Attendance recorded successfully.",
      data: record,
    });
  } catch (error) {
    sendValidationError(res, error);
  }
};

export const updateAttendanceHandler: RequestHandler = async (req, res) => {
  try {
    const id = BigInt(String(req.params.id));
    const body = req.body as any;
    const roles: string[] = res.locals.authUser?.roles ?? [];
    const isAdministrator = roles.includes("Administrator");
    const userId = authUserId(res);

    // Cashiers may complete/correct Time Out on an existing record. Time In
    // and remarks corrections remain Administrator-only, matching the existing
    // business rule that saved Time In values cannot be changed by cashiers.
    const timeOut = optionalString(body.time_out);
    const timeOutDate = pickString(body.time_out_date);
    const timeIn =
      isAdministrator && typeof body.time_in === "string" && body.time_in !== ""
        ? body.time_in
        : undefined;
    const timeInDate = isAdministrator ? pickString(body.time_in_date) : undefined;
    const remarks =
      isAdministrator && body.remarks !== undefined
        ? optionalString(body.remarks)
        : undefined;

    const record = await updateAttendance(id, {
      timeIn,
      timeInDate,
      timeOut,
      timeOutDate,
      remarks,
      updatedBy: userId,
    });

    if (userId) {
      try {
        const ip = req.ip || req.socket.remoteAddress || null;
        await prisma.audit_logs.create({
          data: {
            user_id: userId,
            action: "UPDATE_ATTENDANCE",
            table_name: "attendances",
            record_id: id,
            description: `Corrected attendance record ${record.attendance_code} (Time In: ${record.time_in_date} ${record.time_in}, Time Out: ${record.time_out_date} ${record.time_out}, Remarks: ${record.remarks})`,
            ip_address: ip ? String(ip) : null,
          },
        });
      } catch (auditErr) {
        console.error("Failed to write audit log for attendance update:", auditErr);
      }
    }

    res.status(200).json({
      success: true,
      message: "Attendance updated successfully.",
      data: record,
    });
  } catch (error) {
    sendValidationError(res, error);
  }
};

export const deleteAttendanceHandler: RequestHandler = async (req, res) => {
  try {
    const id = BigInt(String(req.params.id));
    const existing = await getAttendanceById(id);
    await deleteAttendance(id);
    const userId = authUserId(res);

    if (userId) {
      try {
        const ip = req.ip || req.socket.remoteAddress || null;
        await prisma.audit_logs.create({
          data: {
            user_id: userId,
            action: "DELETE_ATTENDANCE",
            table_name: "attendances",
            record_id: id,
            description: `Deleted attendance record ${existing ? existing.attendance_code : id}`,
            ip_address: ip ? String(ip) : null,
          },
        });
      } catch (auditErr) {
        console.error("Failed to write audit log for attendance deletion:", auditErr);
      }
    }

    res.status(200).json({ success: true, message: "Attendance record deleted." });
  } catch (error) {
    sendValidationError(res, error);
  }
};
