
import { Router } from "express";
import {
  listAttendancesHandler,
  getAttendanceHandler,
  createAttendanceHandler,
  updateAttendanceHandler,
  deleteAttendanceHandler,
} from "../controllers/attendance.controller";
import { requireAuth } from "../middleware/auth.middleware";

const router = Router();

// Role check middleware
function requireRole(...roles: string[]) {
  return (req: any, res: any, next: any) => {
    const authUser = res.locals.authUser;
    if (!authUser || !authUser.roles || !authUser.roles.some((r: string) => roles.includes(r))) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You do not have permission to perform this action.",
      });
    }
    next();
  };
}

router.get("/", requireAuth, requireRole("Administrator", "Manager", "Cashier"), listAttendancesHandler);
router.get("/:id", requireAuth, requireRole("Administrator", "Manager", "Cashier"), getAttendanceHandler);
router.post("/", requireAuth, requireRole("Administrator", "Cashier"), createAttendanceHandler);
router.patch("/:id", requireAuth, requireRole("Administrator", "Cashier"), updateAttendanceHandler);
router.delete("/:id", requireAuth, requireRole("Administrator"), deleteAttendanceHandler);

export default router;

