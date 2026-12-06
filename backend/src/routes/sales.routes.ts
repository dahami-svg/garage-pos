import { Router } from "express";
import { cancelSaleHandler, createSaleHandler, getSaleHandler, listSalesHandler } from "../controllers/sales.controller";
import { requireAuth } from "../middleware/auth.middleware";
import { requirePermission } from "../middleware/permission.middleware";
import { SALES_PERMISSION } from "../config/permissions";

const router = Router();
router.use(requireAuth, requirePermission(SALES_PERMISSION));

router.get("/", listSalesHandler);
router.get("/:id", getSaleHandler);
router.post("/", createSaleHandler);
router.post("/:id/cancel", cancelSaleHandler);

export default router;
