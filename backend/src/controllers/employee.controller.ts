import type { RequestHandler } from "express";
import { listEmployees } from "../services/employee.service";

export const listEmployeesHandler: RequestHandler = async (_req, res) => {
  try {
    const employees = await listEmployees();

    res.status(200).json({
      success: true,
      data: employees,
      count: employees.length,
    });
  } catch (error) {
    console.error("List employees error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load employees.",
    });
  }
};
