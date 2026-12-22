import type { RequestHandler } from "express";
import { adjustStock, createPart, getPartById, listParts, listStockMovements, listSupplierOptions, updatePart } from "../services/inventory.service";
import { parseId, sendError, writeAudit } from "../utils/http";

export const listPartsHandler: RequestHandler = async (req, res) => {
  try {
    const data = await listParts({
      search: typeof req.query.search === "string" ? req.query.search : undefined,
      activeOnly: req.query.active === "true",
    });
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List parts error:", error);
    res.status(500).json({ success: false, message: "Unable to load inventory parts." });
  }
};

export const getPartHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid part id." }); return; }
    const data = await getPartById(id);
    if (!data) { res.status(404).json({ success: false, message: "Part not found." }); return; }
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Get part error:", error);
    res.status(500).json({ success: false, message: "Unable to load part." });
  }
};

export const createPartHandler: RequestHandler = async (req, res) => {
  try {
    const authUser = res.locals.authUser as { id: string } | undefined;
    const userId = authUser ? BigInt(authUser.id) : undefined;
    const data = await createPart(req.body ?? {}, userId);
    if (data) await writeAudit(req, res, "CREATE_PART", "parts", BigInt(data.numericId), `Created part ${data.code} (${data.name})`);
    res.status(201).json({ success: true, message: "Part created successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to create part.");
  }
};

export const updatePartHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid part id." }); return; }
    const data = await updatePart(id, req.body ?? {});
    if (data) await writeAudit(req, res, "UPDATE_PART", "parts", id, `Updated part ${data.code} (${data.name})`);
    res.status(200).json({ success: true, message: "Part updated successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to update part.");
  }
};

export const adjustStockHandler: RequestHandler = async (req, res) => {
  try {
    const authUser = res.locals.authUser as { id: string } | undefined;
    const userId = authUser ? BigInt(authUser.id) : undefined;
    const result = await adjustStock(req.body ?? {}, userId);
    await writeAudit(req, res, "STOCK_ADJUSTMENT", "stock_adjustments", BigInt(result.adjustmentId), `Stock adjusted ${result.code}`);
    res.status(201).json({ success: true, message: "Stock adjusted successfully.", data: result });
  } catch (error) {
    sendError(res, error, "Unable to adjust stock.");
  }
};

export const listSupplierOptionsHandler: RequestHandler = async (_req, res) => {
  try {
    const data = await listSupplierOptions();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List inventory suppliers error:", error);
    res.status(500).json({ success: false, message: "Unable to load suppliers." });
  }
};

export const listStockMovementsHandler: RequestHandler = async (req, res) => {
  try {
    const rawPartId = typeof req.query.partId === "string" && req.query.partId ? req.query.partId : "";
    const partId = rawPartId ? parseId(rawPartId) : undefined;
    if (rawPartId && !partId) {
      res.status(400).json({ success: false, message: "Invalid part id." });
      return;
    }
    const limit = req.query.limit ? Number(req.query.limit) : undefined;
    const data = await listStockMovements({ partId: partId ?? undefined, limit });
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List stock movements error:", error);
    res.status(500).json({ success: false, message: "Unable to load stock movements." });
  }
};
