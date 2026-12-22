import { Router } from "express";
import {
  getPublicBrandingHandler,
  getSettingsHandler,
  updateSettingsHandler,
} from "../controllers/settings.controller";
import { requireAuth } from "../middleware/auth.middleware";
import { requirePermission } from "../middleware/permission.middleware";
import { SETTINGS_PERMISSION } from "../config/permissions";

const router = Router();

// Public branding (logo + business name) so the login screen can render it
// before the user has an authenticated session.
router.get("/branding", getPublicBrandingHandler);

router.use(requireAuth, requirePermission(SETTINGS_PERMISSION));

router.get("/", getSettingsHandler);
router.put("/", updateSettingsHandler);

export default router;
