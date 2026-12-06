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
import { requireRole } from "../middleware/role.middleware";

const router = Router();

router.get("/", requireAuth, listCustomersHandler);
router.get("/:id/detail", requireAuth, getCustomerDetailHandler);
router.get("/:id", requireAuth, getCustomerHandler);
router.post("/", requireAuth, createCustomerHandler);
router.patch("/:id", requireAuth, updateCustomerHandler);
router.delete("/:id", requireAuth, requireRole("Administrator", "Manager"), deleteCustomerHandler);

export default router;
