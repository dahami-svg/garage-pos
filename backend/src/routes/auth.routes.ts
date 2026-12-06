
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import {
  login,
  logout,
  me,
  register,
} from "../controllers/auth.controller";
import { requireAuth } from "../middleware/auth.middleware";

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Please try again later.",
  },
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many account creation attempts. Please try again later.",
  },
});

router.post("/login", loginLimiter, login);
router.post("/register", registerLimiter, register);
router.post("/logout", logout);
router.get("/me", requireAuth, me);

export default router;
