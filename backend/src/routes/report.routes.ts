import { Router } from "express";
import {
  getReportHandler,
  getReportHubHandler,
  getReportDetailHandler,
  getDailyProfitHandler,
} from "../controllers/report.controller";
import { requireAuth } from "../middleware/auth.middleware";
import { requirePermission } from "../middleware/permission.middleware";

const router = Router();

// Opening the Reports screen requires reports.view; the controller then hides
// the blocks that belong to modules the user cannot see.
router.use(requireAuth, requirePermission("reports.view"));
router.get("/", getReportHandler);
router.get("/hub", getReportHubHandler);
router.get("/daily-profit", getDailyProfitHandler);
router.get("/detail/:kind", getReportDetailHandler);

export default router;
