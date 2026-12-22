import type { RequestHandler } from "express";
import {
  createCustomer,
  deleteCustomer,
  getCustomer,
  getCustomerDetail,
  listCustomers,
  updateCustomer,
  type CustomerInput,
} from "../services/customer.service";
import { parseId, sendError, writeAudit } from "../utils/http";

function readInput(body: any): CustomerInput {
  return {
    name: typeof body.name === "string" ? body.name : undefined,
    phone: typeof body.phone === "string" ? body.phone : undefined,
    altPhone: typeof body.altPhone === "string" ? body.altPhone : undefined,
    email: typeof body.email === "string" ? body.email : undefined,
    address: typeof body.address === "string" ? body.address : undefined,
    city: typeof body.city === "string" ? body.city : undefined,
    type: typeof body.type === "string" ? body.type : undefined,
    status: typeof body.status === "string" ? body.status : undefined,
    notes: typeof body.notes === "string" ? body.notes : undefined,
    createdAt: typeof body.createdAt === "string" ? body.createdAt : undefined,
  };
}

export const listCustomersHandler: RequestHandler = async (_req, res) => {
  try {
    const customers = await listCustomers();
    res.status(200).json({ success: true, data: customers, count: customers.length });
  } catch (error) {
    console.error("List customers error:", error);
    res.status(500).json({ success: false, message: "Unable to load customers." });
  }
};

export const getCustomerHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid customer id." });
      return;
    }
    const customer = await getCustomer(id);
    if (!customer) {
      res.status(404).json({ success: false, message: "Customer not found." });
      return;
    }
    res.status(200).json({ success: true, data: customer });
  } catch (error) {
    console.error("Get customer error:", error);
    res.status(500).json({ success: false, message: "Unable to load customer." });
  }
};

export const getCustomerDetailHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid customer id." });
      return;
    }
    const customer = await getCustomerDetail(id);
    if (!customer) {
      res.status(404).json({ success: false, message: "Customer not found." });
      return;
    }
    res.status(200).json({ success: true, data: customer });
  } catch (error) {
    console.error("Get customer detail error:", error);
    res.status(500).json({ success: false, message: "Unable to load customer details." });
  }
};

export const createCustomerHandler: RequestHandler = async (req, res) => {
  try {
    const customer = await createCustomer(readInput(req.body ?? {}));
    await writeAudit(
      req,
      res,
      "CREATE_CUSTOMER",
      "customers",
      BigInt(customer.numericId),
      `Created customer ${customer.id} (${customer.name})`,
    );
    res.status(201).json({ success: true, message: "Customer created successfully.", data: customer });
  } catch (error) {
    sendError(res, error, "Unable to create customer.");
  }
};

export const updateCustomerHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid customer id." });
      return;
    }
    const customer = await updateCustomer(id, readInput(req.body ?? {}));
    await writeAudit(
      req,
      res,
      "UPDATE_CUSTOMER",
      "customers",
      id,
      `Updated customer ${customer.id} (${customer.name})`,
    );
    res.status(200).json({ success: true, message: "Customer updated successfully.", data: customer });
  } catch (error) {
    sendError(res, error, "Unable to update customer.");
  }
};

export const deleteCustomerHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid customer id." });
      return;
    }
    const existing = await getCustomer(id);
    if (!existing) {
      res.status(404).json({ success: false, message: "Customer not found." });
      return;
    }
    const outcome = await deleteCustomer(id);
    const deactivated = outcome === "deactivated";
    await writeAudit(
      req,
      res,
      deactivated ? "DEACTIVATE_CUSTOMER" : "DELETE_CUSTOMER",
      "customers",
      id,
      `${deactivated ? "Deactivated" : "Removed"} customer ${existing.id} (${existing.name})`,
    );
    res.status(200).json({
      success: true,
      deactivated,
      message: deactivated
        ? "Customer deactivated because related records exist."
        : "Customer removed.",
    });
  } catch (error) {
    sendError(res, error, "Unable to remove customer.");
  }
};
