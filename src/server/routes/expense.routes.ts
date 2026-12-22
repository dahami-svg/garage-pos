import { Router } from "express";
import {
  createExpenseHandler,
  deleteExpenseHandler,
  listExpenseCategoriesHandler,
  listExpensesHandler,
  updateExpenseHandler,
} from "../controllers/expense.controller";
import { requireAuth } from "../middleware/auth.middleware";
import { requirePermission } from "../middleware/permission.middleware";
import { EXPENSES_PERMISSION } from "../config/permissions";

const router = Router();
router.use(requireAuth, requirePermission(EXPENSES_PERMISSION));

// Static routes before "/:id"
router.get("/categories", listExpenseCategoriesHandler);
router.get("/", listExpensesHandler);
router.post("/", createExpenseHandler);
router.patch("/:id", updateExpenseHandler);
router.delete("/:id", deleteExpenseHandler);

export default router;
