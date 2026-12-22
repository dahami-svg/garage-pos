import { Router } from "express";
import { cancelPurchaseHandler, createPurchaseHandler, createPurchasePartHandler, createSupplierHandler, getNextPurchaseReferencesHandler, getPurchaseHandler, listPurchasePartsHandler, listPurchasesHandler, listSuppliersHandler, receivePurchaseHandler, recordPurchasePaymentHandler, updatePurchaseHandler } from "../controllers/purchase.controller";
import { requireAuth } from "../middleware/auth.middleware";
import { requirePermission } from "../middleware/permission.middleware";
import { PURCHASES_PERMISSION } from "../config/permissions";

const router = Router();
router.use(requireAuth, requirePermission(PURCHASES_PERMISSION));

// Static routes must be declared before "/:id".
router.get("/suppliers", listSuppliersHandler);
router.post("/suppliers", createSupplierHandler);
router.get("/next-code", getNextPurchaseReferencesHandler);
router.get("/parts", listPurchasePartsHandler);
router.post("/parts", createPurchasePartHandler);
router.get("/", listPurchasesHandler);
router.get("/:id", getPurchaseHandler);
router.post("/", createPurchaseHandler);
router.patch("/:id", updatePurchaseHandler);
router.post("/:id/receive", receivePurchaseHandler);
router.post("/:id/cancel", cancelPurchaseHandler);
router.post("/:id/payments", recordPurchasePaymentHandler);

export default router;
