import type { RequestHandler } from "express";
import {
  createExpense,
  deleteExpense,
  listExpenseCategories,
  listExpenses,
  updateExpense,
} from "../services/expense.service";
import { parseId, sendError, writeAudit } from "../utils/http";

export const listExpensesHandler: RequestHandler = async (_req, res) => {
  try {
    const data = await listExpenses();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List expenses error:", error);
    res.status(500).json({ success: false, message: "Unable to load expenses." });
  }
};

export const listExpenseCategoriesHandler: RequestHandler = async (_req, res) => {
  try {
    const data = await listExpenseCategories();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List expense categories error:", error);
    res.status(500).json({ success: false, message: "Unable to load expense categories." });
  }
};

export const createExpenseHandler: RequestHandler = async (req, res) => {
  try {
    const authUser = res.locals.authUser as { id: string } | undefined;
    const userId = authUser ? BigInt(authUser.id) : undefined;
    const data = await createExpense(req.body ?? {}, userId);
    await writeAudit(req, res, "CREATE_EXPENSE", "expenses", BigInt(data.numericId), `Created expense ${data.id} (${data.category})`);
    res.status(201).json({ success: true, message: "Expense added successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to save expense.");
  }
};

export const updateExpenseHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid expense id." }); return; }
    const data = await updateExpense(id, req.body ?? {});
    await writeAudit(req, res, "UPDATE_EXPENSE", "expenses", id, `Updated expense ${data.id}`);
    res.status(200).json({ success: true, message: "Expense updated successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to update expense.");
  }
};

export const deleteExpenseHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid expense id." }); return; }
    const data = await deleteExpense(id);
    await writeAudit(req, res, "DELETE_EXPENSE", "expenses", id, `Deleted expense ${data.id}`);
    res.status(200).json({ success: true, message: "Expense deleted successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to delete expense.");
  }
};
