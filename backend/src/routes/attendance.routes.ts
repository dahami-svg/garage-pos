
import { Router } from "express";
import {
  listAttendancesHandler,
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
import { ATTENDANCE_PERMISSION } from "../config/permissions";

const router = Router();

// The permission middleware must always run after authentication.
router.use(requireAuth, requirePermission(ATTENDANCE_PERMISSION));

router.get("/", listAttendancesHandler);
router.get("/:id", getAttendanceHandler);
router.post("/", createAttendanceHandler);
router.patch("/:id", updateAttendanceHandler);

// Deleting attendance records stays Administrator-only, matching the
// previous behaviour. No dedicated delete permission key exists.
router.delete("/:id", requireAdministrator, deleteAttendanceHandler);

export default router;
