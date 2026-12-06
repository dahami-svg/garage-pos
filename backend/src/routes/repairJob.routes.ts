import { Router } from "express";
import {
  createRepairJobHandler,
  deleteRepairJobHandler,
  getRepairJobHandler,
  getRepairJobOptionsHandler,
  listRepairJobsHandler,
  updateRepairJobHandler,
  updateRepairJobStatusHandler,
} from "../controllers/repairJob.controller";
import { requireAuth } from "../middleware/auth.middleware";

const router = Router();

// Only Administrators and Managers may permanently remove a repair job.
function requireRole(...roles: string[]) {
  return (req: any, res: any, next: any) => {
    const authUser = res.locals.authUser;
    if (
      !authUser ||
      !Array.isArray(authUser.roles) ||
      !authUser.roles.some((role: string) => roles.includes(role))
    ) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You do not have permission to perform this action.",
      });
    }
    next();
  };
}

router.get("/options", requireAuth, getRepairJobOptionsHandler);
router.get("/", requireAuth, listRepairJobsHandler);
router.get("/:id", requireAuth, getRepairJobHandler);
router.post("/", requireAuth, createRepairJobHandler);
router.patch("/:id/status", requireAuth, updateRepairJobStatusHandler);
router.patch("/:id", requireAuth, updateRepairJobHandler);
router.delete("/:id", requireAuth, requireRole("Administrator", "Manager"), deleteRepairJobHandler);

export default router;
