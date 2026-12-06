
import type { RequestHandler } from "express";
import {
  createAttendance,
  updateAttendance,
  deleteAttendance,
  listAttendances,
  getAttendanceById,
  getAttendanceByEmployeeAndDate,
} from "../services/attendance.service";
import { prisma } from "../config/prisma";

export const listAttendancesHandler: RequestHandler = async (req, res) => {
  try {
    const records = await listAttendances({
      employeeId: typeof req.query.employee_id === "string" ? req.query.employee_id : undefined,
      date: typeof req.query.date === "string" ? req.query.date : undefined,
      from: typeof req.query.from === "string" ? req.query.from : undefined,
      to: typeof req.query.to === "string" ? req.query.to : undefined,
      limit: req.query.limit ? Number(req.query.limit) : 100,
    });

    res.status(200).json({
      success: true,
      data: records,
      count: records.length,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to load attendance records.",
      error: error instanceof Error ? error.message : String(error),
    });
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
    res.status(500).json({
      success: false,
      message: "Unable to load attendance record.",
      error: error instanceof Error ? error.message : String(error),
    });
  }
};


export const createAttendanceHandler: RequestHandler = async (req, res) => {
  try {
    const body = req.body as any;
    const employeeId = typeof body.employee_id === "string" ? body.employee_id.trim() : "";
    const employeeName = typeof body.employee_name === "string" ? body.employee_name.trim() : "";
    const attendanceDate = typeof body.attendance_date === "string" ? body.attendance_date : "";
    const timeIn = typeof body.time_in === "string" ? body.time_in : "";
    const timeOut = typeof body.time_out === "string" && body.time_out !== "" ? body.time_out : undefined;
    const remarks = typeof body.remarks === "string" && body.remarks !== "" ? body.remarks : undefined;
    const authUser = res.locals.authUser;
    const userId = authUser ? BigInt(authUser.id) : undefined;

    const record = await createAttendance({
      employeeId,
      employeeName,
      attendanceDate,
      timeIn,
      timeOut,
      remarks,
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
            description: `Created attendance record ${record.attendance_code} for employee ${employeeId} (${employeeName})`,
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
    const message =
      error instanceof Error ? error.message : "Unable to record attendance.";
    res.status(400).json({ success: false, message });
  }
};

export const updateAttendanceHandler: RequestHandler = async (req, res) => {
  try {
    const id = BigInt(String(req.params.id));
    const body = req.body as any;
    const authUser = res.locals.authUser;
    const roles: string[] = authUser?.roles ?? [];
    const isAdmin = roles.includes("Administrator");

    const timeOut =
      typeof body.time_out === "string"
        ? (body.time_out !== "" ? body.time_out : null)
        : undefined;

    // Cashiers may only record Time Out. Time In and Remarks corrections are
    // restricted to Administrators so saved records cannot be edited by cashiers.
    const timeIn = isAdmin && typeof body.time_in === "string" && body.time_in !== ""
      ? body.time_in
      : undefined;
    const remarks = isAdmin && typeof body.remarks === "string"
      ? (body.remarks !== "" ? body.remarks : null)
      : undefined;

    const record = await updateAttendance(id, {
      timeIn,
      timeOut,
      remarks,
    });
    const userId = authUser ? BigInt(authUser.id) : undefined;

    if (userId) {
      try {
        const ip = req.ip || req.socket.remoteAddress || null;
        await prisma.audit_logs.create({
          data: {
            user_id: userId,
            action: "UPDATE_ATTENDANCE",
            table_name: "attendances",
            record_id: id,
            description: `Corrected attendance record ${record.attendance_code} (Time In: ${record.time_in}, Time Out: ${record.time_out}, Remarks: ${record.remarks})`,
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
    const message = error instanceof Error ? error.message : "Unable to update attendance.";
    res.status(error instanceof Error && error.message.includes("not found") ? 404 : 400).json({
      success: false,
      message,
    });
  }
};

export const deleteAttendanceHandler: RequestHandler = async (req, res) => {
  try {
    const id = BigInt(String(req.params.id));
    const existing = await getAttendanceById(id);
    await deleteAttendance(id);
    const authUser = res.locals.authUser;
    const userId = authUser ? BigInt(authUser.id) : undefined;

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
    res.status(500).json({
      success: false,
      message: "Unable to delete attendance record.",
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
