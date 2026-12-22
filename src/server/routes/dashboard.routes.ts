import { Router } from "express";
import { getDashboardHandler } from "../controllers/dashboard.controller";
import { requireAuth } from "../middleware/auth.middleware";

const router = Router();

// Any signed-in user may open the dashboard; the controller empties the
// widget groups they are not permitted to see.
router.use(requireAuth);
router.get("/", getDashboardHandler);

export default router;
