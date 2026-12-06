import { Router } from "express";
import {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  setUserStatus,
  resetUserPassword,
  getRoles,
  getPermissions,
  getUserPermissions,
  updateUserPermissions,
} from "../controllers/user.controller";
import { requireAuth } from "../middleware/auth.middleware";
import { requirePermission } from "../middleware/permission.middleware";
import { USER_MANAGEMENT_PERMISSION } from "../config/permissions";

const router = Router();

// User management, role assignment and permission changes are
// Administrator-only (users.view).
router.use(requireAuth, requirePermission(USER_MANAGEMENT_PERMISSION));

router.get("/", getUsers);
router.get("/roles", getRoles);
router.get("/permissions", getPermissions);
router.get("/:id", getUserById);
router.post("/", createUser);
router.put("/:id", updateUser);
router.patch("/:id/status", setUserStatus);
router.post("/:id/reset-password", resetUserPassword);
router.get("/:id/permissions", getUserPermissions);
router.put("/:id/permissions", updateUserPermissions);

export default router;