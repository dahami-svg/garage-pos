import type { RequestHandler } from "express";
import {
  createEmployee,
  getEmployeeById,
  listEmployees,
  listLinkableUsers,
  setEmployeeStatus,
  updateEmployee,
} from "../services/employee.service";
import { parseId, sendError, writeAudit } from "../utils/http";

export const listEmployeesHandler: RequestHandler = async (_req, res) => {
  try {
    const data = await listEmployees();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List employees error:", error);
    res.status(500).json({ success: false, message: "Unable to load employees." });
  }
};

export const getEmployeeHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid employee id." }); return; }
    const data = await getEmployeeById(id);
    if (!data) { res.status(404).json({ success: false, message: "Employee not found." }); return; }
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Get employee error:", error);
    res.status(500).json({ success: false, message: "Unable to load employee." });
  }
};

export const listLinkableUsersHandler: RequestHandler = async (_req, res) => {
  try {
    const data = await listLinkableUsers();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List linkable users error:", error);
    res.status(500).json({ success: false, message: "Unable to load users." });
  }
};

export const createEmployeeHandler: RequestHandler = async (req, res) => {
  try {
    const data = await createEmployee(req.body ?? {});
    await writeAudit(req, res, "CREATE_EMPLOYEE", "employees", BigInt(data.numericId), `Created employee ${data.id} (${data.fullName})`);
    res.status(201).json({ success: true, message: "Employee created successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to create employee.");
  }
};

export const updateEmployeeHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid employee id." }); return; }
    const data = await updateEmployee(id, req.body ?? {});
    await writeAudit(req, res, "UPDATE_EMPLOYEE", "employees", id, `Updated employee ${data.id} (${data.fullName})`);
    res.status(200).json({ success: true, message: "Employee updated successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to update employee.");
  }
};

export const setEmployeeStatusHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid employee id." }); return; }
    const active = Boolean((req.body ?? {}).active);
    const data = await setEmployeeStatus(id, active);
    await writeAudit(req, res, active ? "ACTIVATE_EMPLOYEE" : "DEACTIVATE_EMPLOYEE", "employees", id, `${active ? "Activated" : "Deactivated"} employee ${data.id}`);
    res.status(200).json({ success: true, message: `Employee ${active ? "activated" : "deactivated"} successfully.`, data });
  } catch (error) {
    sendError(res, error, "Unable to update employee status.");
  }
};
