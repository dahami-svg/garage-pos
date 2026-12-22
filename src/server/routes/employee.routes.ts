import { Router } from "express";
import {
  createEmployeeHandler,
  getEmployeeHandler,
  listEmployeesHandler,
  listLinkableUsersHandler,
  setEmployeeStatusHandler,
  updateEmployeeHandler,
} from "../controllers/employee.controller";
import { requireAuth } from "../middleware/auth.middleware";
import { requirePermission } from "../middleware/permission.middleware";
import { EMPLOYEE_LIST_PERMISSION } from "../config/permissions";

const router = Router();
router.use(requireAuth, requirePermission(EMPLOYEE_LIST_PERMISSION));

// Static routes before "/:id"
router.get("/linkable-users", listLinkableUsersHandler);
router.get("/", listEmployeesHandler);
router.get("/:id", getEmployeeHandler);
router.post("/", createEmployeeHandler);
router.put("/:id", updateEmployeeHandler);
router.patch("/:id/status", setEmployeeStatusHandler);

export default router;
