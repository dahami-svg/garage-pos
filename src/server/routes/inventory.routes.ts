import { Router } from "express";
import { adjustStockHandler, createPartHandler, getPartHandler, listPartsHandler, listStockMovementsHandler, listSupplierOptionsHandler, updatePartHandler } from "../controllers/inventory.controller";
import { requireAuth } from "../middleware/auth.middleware";
import { requirePermission } from "../middleware/permission.middleware";
import { INVENTORY_PERMISSION } from "../config/permissions";

const router = Router();
router.use(requireAuth, requirePermission(INVENTORY_PERMISSION));

router.get("/suppliers", listSupplierOptionsHandler);
router.get("/parts", listPartsHandler);
router.get("/parts/:id", getPartHandler);
router.post("/parts", createPartHandler);
router.patch("/parts/:id", updatePartHandler);
router.post("/adjustments", adjustStockHandler);
router.get("/movements", listStockMovementsHandler);

export default router;
