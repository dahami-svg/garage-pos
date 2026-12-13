import type { RequestHandler } from "express";
import { cancelSale, createSale, getSaleById, listSales, recordSalePayment } from "../services/sales.service";
import {
  ensureRepairInvoice,
  getInvoiceForView,
  listBillableRepairJobs,
  listInvoices,
  listSaleParts,
  recordInvoicePayment,
  updateInvoice,
} from "../services/salesInvoice.service";
import { parseId, sendError, writeAudit } from "../utils/http";

export const listSalesHandler: RequestHandler = async (_req, res) => {
  try {
    const data = await listSales();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List sales error:", error);
    res.status(500).json({ success: false, message: "Unable to load sales." });
  }
};

export const getSaleHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid sale id." }); return; }
    const data = await getSaleById(id);
    if (!data) { res.status(404).json({ success: false, message: "Sale not found." }); return; }
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Get sale error:", error);
    res.status(500).json({ success: false, message: "Unable to load sale." });
  }
};

export const createSaleHandler: RequestHandler = async (req, res) => {
  try {
    const authUser = res.locals.authUser as { id: string } | undefined;
    const userId = authUser ? BigInt(authUser.id) : undefined;
    const data = await createSale(req.body ?? {}, userId);
    await writeAudit(req, res, "CREATE_SALE", "sales", BigInt(data.numericId), `Created sale ${data.id} (${data.status})`);
    res.status(201).json({ success: true, message: "Sale completed and inventory updated.", data });
  } catch (error) {
    sendError(res, error, "Unable to complete sale.");
  }
};

export const recordSalePaymentHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid sale id." }); return; }
    const authUser = res.locals.authUser as { id: string } | undefined;
    const userId = authUser ? BigInt(authUser.id) : undefined;
    const data = await recordSalePayment(id, req.body ?? {}, userId);
    await writeAudit(req, res, "SALE_PAYMENT", "sales", id, `Recorded customer payment for ${data.id}`);
    res.status(201).json({ success: true, message: "Sale payment recorded successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to record sale payment.");
  }
};

export const cancelSaleHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid sale id." }); return; }
    const authUser = res.locals.authUser as { id: string } | undefined;
    const userId = authUser ? BigInt(authUser.id) : undefined;
    const data = await cancelSale(id, userId);
    await writeAudit(req, res, "CANCEL_SALE", "sales", id, `Cancelled/returned sale ${data.id}`);
    res.status(200).json({ success: true, message: "Sale cancelled and stock restored.", data });
  } catch (error) {
    sendError(res, error, "Unable to cancel sale.");
  }
};

/* ------------------------------- Invoices -------------------------------- */

export const listInvoicesHandler: RequestHandler = async (_req, res) => {
  try {
    const data = await listInvoices();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List invoices error:", error);
    res.status(500).json({ success: false, message: "Unable to load invoices." });
  }
};

export const getInvoiceHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid invoice id." }); return; }
    const data = await getInvoiceForView(id);
    if (!data) { res.status(404).json({ success: false, message: "Invoice not found." }); return; }
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Get invoice error:", error);
    res.status(500).json({ success: false, message: "Unable to load invoice." });
  }
};

export const listBillableRepairJobsHandler: RequestHandler = async (_req, res) => {
  try {
    const data = await listBillableRepairJobs();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List billable repair jobs error:", error);
    res.status(500).json({ success: false, message: "Unable to load repair jobs for billing." });
  }
};

export const ensureRepairInvoiceHandler: RequestHandler = async (req, res) => {
  try {
    const jobId = parseId(req.params.jobId);
    if (!jobId) { res.status(400).json({ success: false, message: "Invalid repair job id." }); return; }
    const authUser = res.locals.authUser as { id: string } | undefined;
    const userId = authUser ? BigInt(authUser.id) : undefined;
    const data = await ensureRepairInvoice(jobId, userId);
    await writeAudit(req, res, "CREATE_REPAIR_INVOICE", "invoices", BigInt(data.numericId), `Created/synced repair invoice ${data.id} for ${data.repairJobCode || `job ${jobId}`}`);
    res.status(201).json({ success: true, message: "Repair invoice is ready.", data, invoice: data });
  } catch (error) {
    sendError(res, error, "Unable to create the repair invoice.");
  }
};

export const updateInvoiceHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid invoice id." }); return; }
    const body = (req.body ?? {}) as any;
    const authUser = res.locals.authUser as { id: string; roles?: string[] } | undefined;
    const userId = authUser ? BigInt(authUser.id) : undefined;
    const roles = Array.isArray(authUser?.roles) ? authUser!.roles! : [];
    const input: {
      discount?: number;
      additionalCharges?: number;
      notes?: string | null;
      dueDate?: string | null;
      paymentMethod?: string | null;
    } = {};
    if (body.discount !== undefined) input.discount = Number(body.discount);
    if (body.additionalCharges !== undefined) input.additionalCharges = Number(body.additionalCharges);
    if (body.notes === null) input.notes = null;
    else if (typeof body.notes === "string") input.notes = body.notes;
    if (body.dueDate === null) input.dueDate = null;
    else if (typeof body.dueDate === "string") input.dueDate = body.dueDate;
    if (body.paymentMethod === null) input.paymentMethod = null;
    else if (typeof body.paymentMethod === "string") input.paymentMethod = body.paymentMethod;

    const data = await updateInvoice(id, input, userId, roles);
    await writeAudit(req, res, "UPDATE_INVOICE", "invoices", id, `Updated invoice ${data.id} (${data.statusLabel})`);
    res.status(200).json({ success: true, message: "Invoice updated.", data });
  } catch (error) {
    sendError(res, error, "Unable to update invoice.");
  }
};

export const recordInvoicePaymentHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid invoice id." }); return; }
    const authUser = res.locals.authUser as { id: string } | undefined;
    const userId = authUser ? BigInt(authUser.id) : undefined;
    const data = await recordInvoicePayment(id, req.body ?? {}, userId);
    await writeAudit(req, res, "INVOICE_PAYMENT", "invoices", id, `Recorded payment for invoice ${data.id}`);
    res.status(201).json({ success: true, message: "Payment recorded.", data });
  } catch (error) {
    sendError(res, error, "Unable to record invoice payment.");
  }
};

export const listSalePartsHandler: RequestHandler = async (_req, res) => {
  try {
    const data = await listSaleParts();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List sale parts error:", error);
    res.status(500).json({ success: false, message: "Unable to load parts." });
  }
};
