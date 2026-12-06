import { Router } from "express";
import { listEmployeesHandler } from "../controllers/employee.controller";
import { requireAuth } from "../middleware/auth.middleware";
import { requirePermission } from "../middleware/permission.middleware";
import { EMPLOYEE_LIST_PERMISSION } from "../config/permissions";

const router = Router();

router.get(
  "/",
  requireAuth,
  requirePermission(EMPLOYEE_LIST_PERMISSION),
  listEmployeesHandler,
);

export default router;
