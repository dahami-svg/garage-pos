import { Router } from "express";
import {
  createCustomerHandler,
  deleteCustomerHandler,
  getCustomerDetailHandler,
  getCustomerHandler,
  listCustomersHandler,
  updateCustomerHandler,
} from "../controllers/customer.controller";
import { requireAuth } from "../middleware/auth.middleware";
import { requirePermission } from "../middleware/permission.middleware";
import { requireRole } from "../middleware/role.middleware";
import { CUSTOMERS_PERMISSION } from "../config/permissions";

const router = Router();

// Authentication must always run before the permission check. Every customer
// route requires the customers module permission, resolved from the database
// on each request rather than trusted from the client.
router.use(requireAuth, requirePermission(CUSTOMERS_PERMISSION));

router.get("/", listCustomersHandler);
router.get("/:id/detail", getCustomerDetailHandler);
router.get("/:id", getCustomerHandler);
router.post("/", createCustomerHandler);
router.patch("/:id", updateCustomerHandler);

// Permanent removal stays limited to Administrators and Managers.
router.delete(
  "/:id",
  requireRole("Administrator", "Manager"),
  deleteCustomerHandler,
);

export default router;
