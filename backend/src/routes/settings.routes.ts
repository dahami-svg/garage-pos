import { Router } from "express";
import {
  getPublicBrandingHandler,
  getSettingsHandler,
  updateSettingsHandler,
} from "../controllers/settings.controller";
import { requireAuth } from "../middleware/auth.middleware";

const router = Router();

// Public branding (logo + business name) so the login screen can render it
// before the user has an authenticated session.
router.get("/branding", getPublicBrandingHandler);

router.use(requireAuth);

router.get("/", getSettingsHandler);
router.put("/", updateSettingsHandler);

export default router;
