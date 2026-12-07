import { Router } from "express";
import { getSettingsHandler, updateSettingsHandler } from "../controllers/settings.controller";
import { requireAuth } from "../middleware/auth.middleware";

const router = Router();
router.use(requireAuth);

router.get("/", getSettingsHandler);
router.put("/", updateSettingsHandler);

export default router;
