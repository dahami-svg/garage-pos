import type { RequestHandler } from "express";
import {
  cancelPurchase,
  createPurchase,
  createPurchasePart,
  createSupplier,
  getNextPurchaseReferences,
  getPurchaseById,
  listPurchasePartOptions,
  listPurchases,
  listSuppliers,
  receivePurchase,
  recordPurchasePayment,
  updatePurchase,
} from "../services/purchase.service";
import { parseId, sendError, writeAudit } from "../utils/http";

export const getNextPurchaseReferencesHandler: RequestHandler = async (_req, res) => {
  try {
    const data = await getNextPurchaseReferences();
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Next purchase reference error:", error);
    res.status(500).json({ success: false, message: "Unable to generate purchase references." });
  }
};

export const listPurchasePartsHandler: RequestHandler = async (req, res) => {
  try {
    const data = await listPurchasePartOptions(
      typeof req.query.search === "string" ? req.query.search : undefined,
    );
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List purchase parts error:", error);
    res.status(500).json({ success: false, message: "Unable to load spare parts." });
  }
};

export const createPurchasePartHandler: RequestHandler = async (req, res) => {
  try {
    const authUser = res.locals.authUser as { id: string } | undefined;
    const userId = authUser ? BigInt(authUser.id) : undefined;
    const data = await createPurchasePart(req.body ?? {}, userId);
    await writeAudit(req, res, "CREATE_PART", "parts", BigInt(data.numericId), `Created spare part ${data.code} from purchase form`);
    res.status(201).json({ success: true, message: "Spare part created successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to create the spare part.");
  }
};

export const createSupplierHandler: RequestHandler = async (req, res) => {
  try {
    const data = await createSupplier(req.body ?? {});
    await writeAudit(req, res, "CREATE_SUPPLIER", "suppliers", BigInt(data.id), `Created supplier ${data.code} from purchase form`);
    res.status(201).json({ success: true, message: "Supplier created successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to create the supplier.");
  }
};

export const listPurchasesHandler: RequestHandler = async (_req, res) => {
  try {
    const data = await listPurchases();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List purchases error:", error);
    res.status(500).json({ success: false, message: "Unable to load purchases." });
  }
};

export const getPurchaseHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid purchase id." }); return; }
    const data = await getPurchaseById(id);
    if (!data) { res.status(404).json({ success: false, message: "Purchase not found." }); return; }
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Get purchase error:", error);
    res.status(500).json({ success: false, message: "Unable to load purchase." });
  }
};

export const createPurchaseHandler: RequestHandler = async (req, res) => {
  try {
    const authUser = res.locals.authUser as { id: string } | undefined;
    const userId = authUser ? BigInt(authUser.id) : undefined;
    const data = await createPurchase(req.body ?? {}, userId);
    await writeAudit(req, res, "CREATE_PURCHASE", "purchases", BigInt(data.numericId), `Created purchase ${data.id} (${data.status})`);
    res.status(201).json({ success: true, message: "Purchase saved successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to save purchase.");
  }
};

export const updatePurchaseHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid purchase id." }); return; }
    const authUser = res.locals.authUser as { id: string } | undefined;
    const userId = authUser ? BigInt(authUser.id) : undefined;
    const data = await updatePurchase(id, req.body ?? {}, userId);
    await writeAudit(req, res, "UPDATE_PURCHASE", "purchases", id, `Updated purchase ${data.id} (${data.status})`);
    res.status(200).json({ success: true, message: "Purchase updated successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to update purchase.");
  }
};

export const receivePurchaseHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid purchase id." }); return; }
    const authUser = res.locals.authUser as { id: string } | undefined;
    const userId = authUser ? BigInt(authUser.id) : undefined;
    const result = await receivePurchase(id, userId);
    await writeAudit(req, res, "RECEIVE_PURCHASE", "purchases", id, `Received purchase ${result.purchase.id}`);
    res.status(200).json({ success: true, message: result.alreadyReceived ? "Purchase was already received." : "Purchase received and inventory updated.", data: result.purchase, alreadyReceived: result.alreadyReceived });
  } catch (error) {
    sendError(res, error, "Unable to receive purchase.");
  }
};

export const cancelPurchaseHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid purchase id." }); return; }
    const authUser = res.locals.authUser as { id: string } | undefined;
    const userId = authUser ? BigInt(authUser.id) : undefined;
    const data = await cancelPurchase(id, userId);
    await writeAudit(req, res, "CANCEL_PURCHASE", "purchases", id, `Cancelled purchase ${data.id}`);
    res.status(200).json({ success: true, message: "Purchase cancelled.", data });
  } catch (error) {
    sendError(res, error, "Unable to cancel purchase.");
  }
};


export const recordPurchasePaymentHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid purchase id." }); return; }
    const authUser = res.locals.authUser as { id: string } | undefined;
    const userId = authUser ? BigInt(authUser.id) : undefined;
    const data = await recordPurchasePayment(id, req.body ?? {}, userId);
    await writeAudit(req, res, "PURCHASE_PAYMENT", "purchases", id, `Recorded supplier payment for ${data.id}`);
    res.status(201).json({ success: true, message: "Purchase payment recorded successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to record purchase payment.");
  }
};

export const listSuppliersHandler: RequestHandler = async (_req, res) => {
  try {
    const data = await listSuppliers();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List suppliers error:", error);
    res.status(500).json({ success: false, message: "Unable to load suppliers." });
  }
};
