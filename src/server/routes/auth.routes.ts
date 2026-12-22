
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { login, logout, me } from "../controllers/auth.controller";
import { requireAuth } from "../middleware/auth.middleware";
import { MongoRateLimitStore } from "../config/mongoRateLimitStore";

const router = Router();

const loginLimiter = rateLimit({
  store: new MongoRateLimitStore(),
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Please try again later.",
  },
});

// Self-registration is intentionally not exposed: it created active Cashier
// accounts for unauthenticated callers. Accounts are created by an
// Administrator through the User Management screen (/api/users).
router.post("/login", loginLimiter, login);
router.get("/login", (_req, res) => {
  res.status(405).json({
    success: false,
    message: "Use POST /api/auth/login to sign in.",
  });
});
router.post("/logout", logout);
router.get("/me", requireAuth, me);

export default router;
