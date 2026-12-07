import { Router } from "express";
import {
  addRepairJobLabourHandler,
  addRepairJobPartHandler,
  createRepairJobHandler,
  deleteRepairJobHandler,
  getRepairJobHandler,
  getRepairJobOptionsHandler,
  getNextRepairJobCodeHandler,
  issueRepairJobPartHandler,
  listRepairJobsHandler,
  removeRepairJobLabourHandler,
  removeRepairJobPartHandler,
  returnRepairJobPartHandler,
  updateRepairJobHandler,
  updateRepairJobInvoiceHandler,
  updateRepairJobLabourHandler,
  updateRepairJobPartHandler,
  updateRepairJobStatusHandler,
} from "../controllers/repairJob.controller";
import { requireAuth } from "../middleware/auth.middleware";
import { requireAnyPermission, requirePermission } from "../middleware/permission.middleware";
import { requireRole } from "../middleware/role.middleware";
import { INVENTORY_PERMISSION, REPAIRS_PERMISSION, SALES_PERMISSION } from "../config/permissions";

const router = Router();

router.use(requireAuth);

// Read access: repairs (mechanic/manager/admin), sales (cashier), inventory (storekeeper) can view.
const canView = requireAnyPermission([REPAIRS_PERMISSION, SALES_PERMISSION, INVENTORY_PERMISSION]);
// Create/update job details: repairs or sales (cashier can edit charges/job) or admin/manager via roles; keep module-based.
const canEditJob = requireAnyPermission([REPAIRS_PERMISSION, SALES_PERMISSION]);
// Request/add/edit/remove requested parts: repairs, sales (cashier) and
// inventory (storekeeper) all participate in the parts workflow.
const canEditParts = requireAnyPermission([REPAIRS_PERMISSION, SALES_PERMISSION, INVENTORY_PERMISSION]);
// Issue/return stock: cashier/storekeeper/admin/manager - requires sales or inventory (not mechanic-only).
const canIssueStock = requireAnyPermission([SALES_PERMISSION, INVENTORY_PERMISSION]);

router.get("/options", canView, getRepairJobOptionsHandler);
router.get("/next-code", canView, getNextRepairJobCodeHandler);
router.get("/", canView, listRepairJobsHandler);
router.get("/:id", canView, getRepairJobHandler);

router.post("/", canEditJob, createRepairJobHandler);
router.patch("/:id/status", canEditJob, updateRepairJobStatusHandler);
// Repair invoice financial amendments are a cashier/sales concern. Mechanics
// may request parts but must not change invoice amounts.
router.patch("/:id/invoice", requirePermission(SALES_PERMISSION), updateRepairJobInvoiceHandler);
router.patch("/:id", canEditJob, updateRepairJobHandler);

router.post("/:id/parts", canEditParts, addRepairJobPartHandler);
router.patch("/:id/parts/:partId", canEditParts, updateRepairJobPartHandler);
router.delete("/:id/parts/:partId", canEditParts, removeRepairJobPartHandler);
router.post("/:id/parts/:partId/issue", canIssueStock, issueRepairJobPartHandler);
router.post("/:id/parts/:partId/return", canIssueStock, returnRepairJobPartHandler);

// Labour lines are part of the repair job (mechanics/cashiers can record work
// performed). Financial amendments to a finalized invoice stay restricted in
// the service layer.
router.post("/:id/labour", canEditJob, addRepairJobLabourHandler);
router.patch("/:id/labour/:labourId", canEditJob, updateRepairJobLabourHandler);
router.delete("/:id/labour/:labourId", canEditJob, removeRepairJobLabourHandler);

// Permanent removal is limited to Administrators and Managers.
router.delete("/:id", requirePermission(REPAIRS_PERMISSION), requireRole("Administrator", "Manager"), deleteRepairJobHandler);

export default router;
