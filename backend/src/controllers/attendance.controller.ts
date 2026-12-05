
import type { RequestHandler } from "express";
import {
  createAttendance,
  updateAttendance,
  deleteAttendance,
  listAttendances,
  getAttendanceById,
  getAttendanceByEmployeeAndDate,
} from "../services/attendance.service";

function bigintToId(value: bigint | number): string {
  return String(value);
}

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

    const record = await createAttendance({
      employeeId,
      employeeName,
      attendanceDate,
      timeIn,
      timeOut,
      remarks,
    });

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
    const timeOut =
      typeof body.time_out === "string" && body.time_out !== "" ? body.time_out : null;
    const remarks =
      typeof body.remarks === "string" && body.remarks !== "" ? body.remarks : null;

    const record = await updateAttendance(id, { timeOut, remarks });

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
    await deleteAttendance(id);
    res.status(200).json({ success: true, message: "Attendance record deleted." });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to delete attendance record.",
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
