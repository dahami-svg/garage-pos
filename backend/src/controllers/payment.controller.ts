import type { RequestHandler } from "express";
import {
  getPaymentById,
  getPaymentsSummary,
  listOutstandingInvoices,
  listPayments,
  recordCustomerPayment,
} from "../services/payment.service";
import { parseId, sendError, writeAudit } from "../utils/http";

export const listPaymentsHandler: RequestHandler = async (_req, res) => {
  try {
    const data = await listPayments();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List payments error:", error);
    res.status(500).json({ success: false, message: "Unable to load payments." });
  }
};

export const getPaymentsSummaryHandler: RequestHandler = async (_req, res) => {
  try {
    const data = await getPaymentsSummary();
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Payments summary error:", error);
    res.status(500).json({ success: false, message: "Unable to load payment summary." });
  }
};

export const listOutstandingInvoicesHandler: RequestHandler = async (_req, res) => {
  try {
    const data = await listOutstandingInvoices();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List outstanding invoices error:", error);
    res.status(500).json({ success: false, message: "Unable to load outstanding invoices." });
  }
};

export const getPaymentHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid payment id." });
      return;
    }
    const data = await getPaymentById(id);
    if (!data) {
      res.status(404).json({ success: false, message: "Payment not found." });
      return;
    }
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Get payment error:", error);
    res.status(500).json({ success: false, message: "Unable to load payment." });
  }
};

export const recordPaymentHandler: RequestHandler = async (req, res) => {
  try {
    const authUser = res.locals.authUser as { id: string } | undefined;
    const userId = authUser ? BigInt(authUser.id) : undefined;
    const data = await recordCustomerPayment(req.body ?? {}, userId);
    await writeAudit(
      req,
      res,
      "CUSTOMER_PAYMENT",
      "payments",
      BigInt(data.numericId),
      `Recorded payment ${data.id} of ${data.amount} against invoice ${data.invoice}`,
    );
    res.status(201).json({ success: true, message: "Payment recorded successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to record payment.");
  }
};
