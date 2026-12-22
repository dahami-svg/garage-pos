import { Router } from "express";
import {
  createSupplierHandler,
  getSupplierHandler,
  listSuppliersHandler,
  setSupplierActiveHandler,
  updateSupplierHandler,
} from "../controllers/supplier.controller";
import { requireAuth } from "../middleware/auth.middleware";
import { requirePermission } from "../middleware/permission.middleware";
import { SUPPLIERS_PERMISSION } from "../config/permissions";

const router = Router();
router.use(requireAuth, requirePermission(SUPPLIERS_PERMISSION));

router.get("/", listSuppliersHandler);
router.post("/", createSupplierHandler);
router.get("/:id", getSupplierHandler);
router.patch("/:id", updateSupplierHandler);
router.patch("/:id/status", setSupplierActiveHandler);

export default router;
