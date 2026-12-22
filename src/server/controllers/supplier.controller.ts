import type { RequestHandler } from "express";
import {
  createSupplier,
  getSupplierById,
  listSuppliers,
  setSupplierActive,
  updateSupplier,
} from "../services/supplier.service";
import { sendError, writeAudit } from "../utils/http";

export const listSuppliersHandler: RequestHandler = async (_req, res) => {
  try {
    const data = await listSuppliers();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List suppliers error:", error);
    res.status(500).json({ success: false, message: "Unable to load suppliers." });
  }
};

export const getSupplierHandler: RequestHandler = async (req, res) => {
  try {
    const data = await getSupplierById(req.params.id);
    if (!data) {
      res.status(404).json({ success: false, message: "Supplier not found." });
      return;
    }
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Get supplier error:", error);
    res.status(500).json({ success: false, message: "Unable to load supplier." });
  }
};

export const createSupplierHandler: RequestHandler = async (req, res) => {
  try {
    const data = await createSupplier(req.body ?? {});
    await writeAudit(
      req,
      res,
      "CREATE_SUPPLIER",
      "suppliers",
      BigInt(data.id),
      `Created supplier ${data.code} (${data.company})`,
    );
    res.status(201).json({ success: true, message: "Supplier created successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to create the supplier.");
  }
};

export const updateSupplierHandler: RequestHandler = async (req, res) => {
  try {
    const data = await updateSupplier(req.params.id, req.body ?? {});
    await writeAudit(
      req,
      res,
      "UPDATE_SUPPLIER",
      "suppliers",
      BigInt(data.id),
      `Updated supplier ${data.code} (${data.company})`,
    );
    res.status(200).json({ success: true, message: "Supplier updated successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to update the supplier.");
  }
};

export const setSupplierActiveHandler: RequestHandler = async (req, res) => {
  try {
    const active = Boolean(req.body?.active);
    const data = await setSupplierActive(req.params.id, active);
    await writeAudit(
      req,
      res,
      active ? "ACTIVATE_SUPPLIER" : "DEACTIVATE_SUPPLIER",
      "suppliers",
      BigInt(data.id),
      `${active ? "Activated" : "Deactivated"} supplier ${data.code} (${data.company})`,
    );
    res.status(200).json({
      success: true,
      message: active ? "Supplier activated successfully." : "Supplier deactivated successfully.",
      data,
    });
  } catch (error) {
    sendError(res, error, "Unable to update the supplier status.");
  }
};
