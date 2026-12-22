import { Router } from "express";
import {
  cancelSaleHandler,
  createSaleHandler,
  ensureRepairInvoiceHandler,
  getInvoiceHandler,
  getSaleHandler,
  listBillableRepairJobsHandler,
  listInvoicesHandler,
  listSalePartsHandler,
  listSalesHandler,
  recordInvoicePaymentHandler,
  recordSalePaymentHandler,
  updateInvoiceHandler,
} from "../controllers/sales.controller";
import { requireAuth } from "../middleware/auth.middleware";
import { requirePermission } from "../middleware/permission.middleware";
import { SALES_PERMISSION } from "../config/permissions";

const router = Router();
router.use(requireAuth, requirePermission(SALES_PERMISSION));

// Invoice register / billing workflow. Static segments are declared before the
// generic `/:id` sale route so they cannot be swallowed by it.
router.get("/invoices", listInvoicesHandler);
router.get("/invoices/:id", getInvoiceHandler);
router.post("/invoices/repair-jobs/:jobId", ensureRepairInvoiceHandler);
router.patch("/invoices/:id", updateInvoiceHandler);
router.post("/invoices/:id/payments", recordInvoicePaymentHandler);

router.get("/repair-jobs", listBillableRepairJobsHandler);
router.get("/parts", listSalePartsHandler);

router.get("/", listSalesHandler);
router.get("/:id", getSaleHandler);
router.post("/", createSaleHandler);
router.post("/:id/cancel", cancelSaleHandler);
router.post("/:id/payments", recordSalePaymentHandler);

export default router;
