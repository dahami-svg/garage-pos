import { Router } from "express";
import {
  getPaymentHandler,
  getPaymentsSummaryHandler,
  listOutstandingInvoicesHandler,
  listPaymentsHandler,
  recordPaymentHandler,
} from "../controllers/payment.controller";
import { requireAuth } from "../middleware/auth.middleware";
import { requirePermission } from "../middleware/permission.middleware";
import { PAYMENTS_PERMISSION } from "../config/permissions";

const router = Router();
router.use(requireAuth, requirePermission(PAYMENTS_PERMISSION));

// Static routes must be declared before "/:id".
router.get("/summary", getPaymentsSummaryHandler);
router.get("/outstanding-invoices", listOutstandingInvoicesHandler);
router.get("/", listPaymentsHandler);
router.get("/:id", getPaymentHandler);
router.post("/", recordPaymentHandler);

export default router;
