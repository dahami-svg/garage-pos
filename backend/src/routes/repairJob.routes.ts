import { Router } from "express";
import {
  addRepairJobPartHandler,
  createRepairJobHandler,
  deleteRepairJobHandler,
  getRepairJobHandler,
  getRepairJobOptionsHandler,
  getNextRepairJobCodeHandler,
  issueRepairJobPartHandler,
  listRepairJobsHandler,
  returnRepairJobPartHandler,
  updateRepairJobHandler,
  updateRepairJobStatusHandler,
} from "../controllers/repairJob.controller";
import { requireAuth } from "../middleware/auth.middleware";
import { requirePermission } from "../middleware/permission.middleware";
import { requireRole } from "../middleware/role.middleware";
import { REPAIRS_PERMISSION } from "../config/permissions";

const router = Router();

// Authentication must always run before the permission check. Every repair
// job route requires the repairs module permission; permissions are resolved
// from the database/session and are never read from the request body.
router.use(requireAuth, requirePermission(REPAIRS_PERMISSION));

router.get("/options", getRepairJobOptionsHandler);
router.get("/next-code", getNextRepairJobCodeHandler);
router.get("/", listRepairJobsHandler);
router.get("/:id", getRepairJobHandler);
router.post("/", createRepairJobHandler);
router.post("/:id/parts", addRepairJobPartHandler);
router.post("/:id/parts/:partId/issue", issueRepairJobPartHandler);
router.post("/:id/parts/:partId/return", returnRepairJobPartHandler);
router.patch("/:id/status", updateRepairJobStatusHandler);
router.patch("/:id", updateRepairJobHandler);

// Permanent removal is limited to Administrators and Managers, matching the
// previous behaviour. This runs after authentication + module permission.
router.delete(
  "/:id",
  requireRole("Administrator", "Manager"),
  deleteRepairJobHandler,
);

export default router;
