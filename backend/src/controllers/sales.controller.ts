import type { RequestHandler } from "express";
import { cancelSale, createSale, getSaleById, listSales, recordSalePayment } from "../services/sales.service";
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
    const data = await recordSalePayment(id, req.body ?? {});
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
