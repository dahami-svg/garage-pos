import { Router } from "express";
import {
  listAttendancesHandler,
  getAttendanceSummaryHandler,
  getStandardHoursHandler,
  updateStandardHoursHandler,
  getAttendanceHandler,
  createAttendanceHandler,
  updateAttendanceHandler,
  deleteAttendanceHandler,
} from "../controllers/attendance.controller";
import { requireAuth } from "../middleware/auth.middleware";
import {
  requireAdministrator,
  requirePermission,
} from "../middleware/permission.middleware";
import { ATTENDANCE_PERMISSION, SETTINGS_PERMISSION } from "../config/permissions";

const router = Router();

// The permission middleware must always run after authentication.
router.use(requireAuth, requirePermission(ATTENDANCE_PERMISSION));

router.get("/", listAttendancesHandler);
router.get("/summary", getAttendanceSummaryHandler);
router.get("/settings/standard-hours", getStandardHoursHandler);
router.put("/settings/standard-hours", requirePermission(SETTINGS_PERMISSION), updateStandardHoursHandler);
router.get("/:id", getAttendanceHandler);
router.post("/", createAttendanceHandler);
router.patch("/:id", updateAttendanceHandler);

// Deleting attendance records stays Administrator-only, matching the
// previous behaviour. No dedicated delete permission key exists.
router.delete("/:id", requireAdministrator, deleteAttendanceHandler);

export default router;
