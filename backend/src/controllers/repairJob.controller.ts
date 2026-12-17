import type { Request, RequestHandler, Response } from "express";
import { prisma } from "../config/prisma";
import {
  addRepairJobLabour,
  addRepairJobPart,
  createRepairJob,
  deleteRepairJob,
  getRepairJobById,
  getRepairJobOptions,
  getNextRepairJobCode,
  issueRepairJobPart,
  listRepairJobs,
  removeRepairJobLabour,
  removeRepairJobPart,
  returnRepairJobPart,
  updateRepairJob,
  updateRepairJobLabour,
  updateRepairJobPart,
  updateRepairJobStatus,
  type CreateRepairJobInput,
  type UpdateRepairJobInput,
} from "../services/repairJob.service";
import { updateRepairJobInvoice } from "../services/repairInvoice.service";
import { sendError } from "../utils/http";

async function writeAudit(req: Request, res: Response, action: string, recordId: bigint | null, description: string) {
  const authUser = res.locals.authUser as { id: string } | undefined;
  if (!authUser) return;
  try {
    const ip = req.ip || req.socket.remoteAddress || null;
    await prisma.audit_logs.create({
      data: {
        user_id: BigInt(authUser.id),
        action,
        table_name: "repair_jobs",
        record_id: recordId,
        description,
        ip_address: ip ? String(ip) : null,
      },
    });
  } catch (auditError) {
    console.error("Failed to write repair job audit log:", auditError);
  }
}

function parseId(value: unknown): bigint | null {
  try { return BigInt(String(value)); } catch { return null; }
}

function actor(req: Request, res: Response) {
  const authUser = res.locals.authUser as { id: string; roles?: string[] } | undefined;
  return {
    userId: authUser ? BigInt(authUser.id) : undefined,
    roles: Array.isArray(authUser?.roles) ? authUser!.roles! : [],
    isManagerOrAdmin: Array.isArray(authUser?.roles) && (authUser!.roles!.includes("Administrator") || authUser!.roles!.includes("Manager")),
  };
}

export const listRepairJobsHandler: RequestHandler = async (req, res) => {
  try {
    const authUser = res.locals.authUser as { id?: string; roles?: string[] } | undefined;
    const jobs = await listRepairJobs({
      search: typeof req.query.search === "string" ? req.query.search : undefined,
      status: typeof req.query.status === "string" ? req.query.status : undefined,
      mechanicId: typeof req.query.mechanic_id === "string" ? req.query.mechanic_id : undefined,
      actorUserId: authUser?.id,
      actorRoles: authUser?.roles,
    });
    res.status(200).json({ success: true, data: jobs, count: jobs.length });
  } catch (error) {
    console.error("List repair jobs error:", error);
    res.status(500).json({ success: false, message: "Unable to load repair jobs." });
  }
};

export const getRepairJobOptionsHandler: RequestHandler = async (_req, res) => {
  try {
    const options = await getRepairJobOptions();
    res.status(200).json({ success: true, data: options });
  } catch (error) {
    console.error("Repair job options error:", error);
    res.status(500).json({ success: false, message: "Unable to load repair job form options." });
  }
};

export const getNextRepairJobCodeHandler: RequestHandler = async (_req, res) => {
  try {
    const jobCode = await getNextRepairJobCode();
    res.status(200).json({ success: true, data: { jobCode } });
  } catch (error) {
    console.error("Next repair job code error:", error);
    res.status(500).json({ success: false, message: "Unable to generate the next job ID." });
  }
};

export const getRepairJobHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid repair job id." }); return; }
    const authUser = res.locals.authUser as { id?: string; roles?: string[] } | undefined;
    const job = await getRepairJobById(id, { userId: authUser?.id, roles: authUser?.roles });
    if (!job) { res.status(404).json({ success: false, message: "Repair job not found." }); return; }
    res.status(200).json({ success: true, data: job });
  } catch (error) {
    console.error("Get repair job error:", error);
    res.status(500).json({ success: false, message: "Unable to load repair job." });
  }
};

export const createRepairJobHandler: RequestHandler = async (req, res) => {
  try {
    const body = (req.body ?? {}) as any;
    const { userId, roles } = actor(req, res);
    const input: CreateRepairJobInput = {
      customer: body.customer && typeof body.customer === "object" ? body.customer : undefined,
      vehicle: body.vehicle && typeof body.vehicle === "object" ? body.vehicle : undefined,
      receivedAt: typeof body.receivedAt === "string" ? body.receivedAt : undefined,
      expectedCompletion: typeof body.expectedCompletion === "string" ? body.expectedCompletion : undefined,
      priority: typeof body.priority === "string" ? body.priority : undefined,
      mechanicId: typeof body.mechanicId === "string" ? body.mechanicId : undefined,
      mechanicIds: Array.isArray(body.mechanicIds) ? body.mechanicIds.filter((v: any) => typeof v === "string") : undefined,
      services: typeof body.services === "string" ? body.services : undefined,
      complaint: typeof body.complaint === "string" ? body.complaint : undefined,
      inspectionNotes: typeof body.inspectionNotes === "string" ? body.inspectionNotes : undefined,
      additionalNotes: typeof body.additionalNotes === "string" ? body.additionalNotes : undefined,
      estimatedCost: body.estimatedCost === undefined || body.estimatedCost === null ? undefined : Number(body.estimatedCost),
      parts: Array.isArray(body.parts) ? body.parts : undefined,
      otherCharges: body.otherCharges === undefined || body.otherCharges === null ? undefined : Number(body.otherCharges),
      actorRoles: roles,
      createdBy: userId,
    };
    const job = await createRepairJob(input);
    await writeAudit(req, res, "CREATE_REPAIR_JOB", BigInt(job.numericId), `Created repair job ${job.id} for ${job.customer} (${job.reg})`);
    res.status(201).json({ success: true, message: "Repair job created successfully.", data: job });
  } catch (error) {
    sendError(res, error, "Unable to create repair job.");
  }
};

export const updateRepairJobHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid repair job id." }); return; }
    const body = (req.body ?? {}) as any;
    const { userId, roles } = actor(req, res);
    const input: UpdateRepairJobInput = { changedBy: userId, actorRoles: roles };
    if (body.expectedCompletion === null) input.expectedCompletion = null;
    else if (typeof body.expectedCompletion === "string") input.expectedCompletion = body.expectedCompletion;
    if (typeof body.priority === "string") input.priority = body.priority;
    if (Array.isArray(body.mechanicIds)) input.mechanicIds = body.mechanicIds.filter((v: any) => typeof v === "string");
    else if (body.mechanicIds === null) input.mechanicIds = [];
    if (body.mechanicId === null) input.mechanicId = null;
    else if (typeof body.mechanicId === "string") input.mechanicId = body.mechanicId;
    if (typeof body.services === "string") input.services = body.services;
    if (typeof body.complaint === "string") input.complaint = body.complaint;
    if (typeof body.inspectionNotes === "string") input.inspectionNotes = body.inspectionNotes;
    if (typeof body.additionalNotes === "string") input.additionalNotes = body.additionalNotes;
    if (body.estimatedCost !== undefined && body.estimatedCost !== null) input.estimatedCost = Number(body.estimatedCost);
    if (typeof body.status === "string") input.status = body.status;
    if (typeof body.notes === "string") input.notes = body.notes;

    if (body.customer && typeof body.customer === "object") {
      const raw = body.customer as Record<string, unknown>;
      const customer: NonNullable<UpdateRepairJobInput["customer"]> = {};
      if (typeof raw.fullName === "string") customer.fullName = raw.fullName;
      if (typeof raw.phone === "string") customer.phone = raw.phone;
      if (typeof raw.email === "string") customer.email = raw.email;
      if (typeof raw.address === "string") customer.address = raw.address;
      if (Object.keys(customer).length > 0) input.customer = customer;
    }

    if (body.vehicle && typeof body.vehicle === "object") {
      const raw = body.vehicle as Record<string, unknown>;
      const vehicle: NonNullable<UpdateRepairJobInput["vehicle"]> = {};
      if (typeof raw.registrationNumber === "string") vehicle.registrationNumber = raw.registrationNumber;
      if (typeof raw.typeName === "string") vehicle.typeName = raw.typeName;
      if (typeof raw.make === "string") vehicle.make = raw.make;
      if (typeof raw.model === "string") vehicle.model = raw.model;
      if (raw.year === null) vehicle.year = null;
      else if (typeof raw.year === "number" || typeof raw.year === "string") vehicle.year = raw.year;
      if (typeof raw.colour === "string") vehicle.colour = raw.colour;
      if (Object.keys(vehicle).length > 0) input.vehicle = vehicle;
    }

    const job = await updateRepairJob(id, input);
    await writeAudit(req, res, "UPDATE_REPAIR_JOB", id, `Updated repair job ${job.id} (${job.status})`);
    res.status(200).json({ success: true, message: "Repair job updated successfully.", data: job });
  } catch (error) {
    sendError(res, error, "Unable to update repair job.");
  }
};

export const updateRepairJobStatusHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid repair job id." }); return; }
    const body = (req.body ?? {}) as any;
    const status = typeof body.status === "string" ? body.status : "";
    if (!status) { res.status(400).json({ success: false, message: "A status value is required." }); return; }
    const { userId, roles } = actor(req, res);
    const job = await updateRepairJobStatus(id, status, typeof body.notes === "string" ? body.notes : undefined, userId, roles);
    await writeAudit(req, res, "UPDATE_REPAIR_JOB_STATUS", id, `Changed repair job ${job.id} status to ${job.status}`);
    res.status(200).json({ success: true, message: `Repair job status changed to ${job.status}.`, data: job });
  } catch (error) {
    sendError(res, error, "Unable to update repair job status.");
  }
};

export const deleteRepairJobHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid repair job id." }); return; }
    const existing = await getRepairJobById(id);
    if (!existing) { res.status(404).json({ success: false, message: "Repair job not found." }); return; }
    await deleteRepairJob(id);
    await writeAudit(req, res, "DELETE_REPAIR_JOB", id, `Deleted repair job ${existing.id} for ${existing.customer} (${existing.reg})`);
    res.status(200).json({ success: true, message: "Repair job deleted." });
  } catch (error) {
    console.error("Delete repair job error:", error);
    res.status(500).json({ success: false, message: "Unable to delete repair job. It may be linked to an invoice or other records." });
  }
};

export const addRepairJobPartHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid repair job id." }); return; }
    const { userId, roles } = actor(req, res);
    const job = await addRepairJobPart(id, req.body ?? {}, userId, roles);
    await writeAudit(req, res, "REPAIR_PART_ADD", id, `Added part with stock deduction to repair job ${job.id}`);
    res.status(201).json({ success: true, message: "Part added and stock deducted.", data: job });
  } catch (error) { sendError(res, error, "Unable to add part."); }
};

export const updateRepairJobPartHandler: RequestHandler = async (req, res) => {
  try {
    const jobId = parseId(req.params.id);
    const partId = parseId(req.params.partId);
    if (!jobId) { res.status(400).json({ success: false, message: "Invalid repair job id." }); return; }
    if (!partId) { res.status(400).json({ success: false, message: "Invalid repair job part id." }); return; }
    const { userId, roles } = actor(req, res);
    const job = await updateRepairJobPart(partId, req.body ?? {}, userId, roles, jobId);
    await writeAudit(req, res, "REPAIR_PART_UPDATE", jobId, `Updated requested repair job part ${partId} on ${job.id}`);
    res.status(200).json({ success: true, message: "Requested part updated.", data: job });
  } catch (error) { sendError(res, error, "Unable to update part."); }
};

export const removeRepairJobPartHandler: RequestHandler = async (req, res) => {
  try {
    const jobId = parseId(req.params.id);
    const partId = parseId(req.params.partId);
    if (!jobId) { res.status(400).json({ success: false, message: "Invalid repair job id." }); return; }
    if (!partId) { res.status(400).json({ success: false, message: "Invalid repair job part id." }); return; }
    const { userId, roles } = actor(req, res);
    const job = await removeRepairJobPart(partId, userId, roles, jobId);
    await writeAudit(req, res, "REPAIR_PART_REMOVE", jobId, `Removed requested repair job part ${partId} from ${job.id}`);
    res.status(200).json({ success: true, message: "Requested part removed.", data: job });
  } catch (error) { sendError(res, error, "Unable to remove part."); }
};

export const issueRepairJobPartHandler: RequestHandler = async (req, res) => {
  try {
    const jobId = parseId(req.params.id);
    const partId = parseId(req.params.partId);
    if (!jobId) { res.status(400).json({ success: false, message: "Invalid repair job id." }); return; }
    if (!partId) { res.status(400).json({ success: false, message: "Invalid repair job part id." }); return; }
    const { userId, roles } = actor(req, res);
    const qty = req.body?.quantity !== undefined ? Number(req.body.quantity) : undefined;
    const result = await issueRepairJobPart(partId, userId, qty, roles, jobId);
    await writeAudit(req, res, "REPAIR_PART_ISSUE", jobId, `Issued repair job part ${partId} on ${result.job.id}`);
    res.status(200).json({ success: true, message: result.alreadyIssued ? "Part was already issued." : "Part issued and stock deducted.", data: result.job, alreadyIssued: result.alreadyIssued });
  } catch (error) { sendError(res, error, "Unable to issue part."); }
};

export const returnRepairJobPartHandler: RequestHandler = async (req, res) => {
  try {
    const jobId = parseId(req.params.id);
    const partId = parseId(req.params.partId);
    if (!jobId) { res.status(400).json({ success: false, message: "Invalid repair job id." }); return; }
    if (!partId) { res.status(400).json({ success: false, message: "Invalid repair job part id." }); return; }
    const { userId, roles } = actor(req, res);
    const qty = req.body?.quantity !== undefined ? Number(req.body.quantity) : undefined;
    const job = await returnRepairJobPart(partId, userId, qty, roles, jobId);
    await writeAudit(req, res, "REPAIR_PART_RETURN", jobId, `Returned repair job part ${partId} on ${job.id}`);
    res.status(200).json({ success: true, message: "Part returned and stock restored.", data: job });
  } catch (error) { sendError(res, error, "Unable to return part."); }
};

export const addRepairJobLabourHandler: RequestHandler = async (req, res) => {
  try {
    const jobId = parseId(req.params.id);
    if (!jobId) { res.status(400).json({ success: false, message: "Invalid repair job id." }); return; }
    const { userId, roles } = actor(req, res);
    const job = await addRepairJobLabour(jobId, req.body ?? {}, userId, roles);
    await writeAudit(req, res, "REPAIR_LABOUR_ADD", jobId, `Added labour to repair job ${job.id}`);
    res.status(201).json({ success: true, message: "Labour added to repair job.", data: job });
  } catch (error) { sendError(res, error, "Unable to add labour."); }
};

export const updateRepairJobLabourHandler: RequestHandler = async (req, res) => {
  try {
    const jobId = parseId(req.params.id);
    const labourId = parseId(req.params.labourId);
    if (!jobId) { res.status(400).json({ success: false, message: "Invalid repair job id." }); return; }
    if (!labourId) { res.status(400).json({ success: false, message: "Invalid labour line id." }); return; }
    const { userId, roles } = actor(req, res);
    const job = await updateRepairJobLabour(jobId, labourId, req.body ?? {}, userId, roles);
    await writeAudit(req, res, "REPAIR_LABOUR_UPDATE", jobId, `Updated labour ${labourId} on repair job ${job.id}`);
    res.status(200).json({ success: true, message: "Labour updated.", data: job });
  } catch (error) { sendError(res, error, "Unable to update labour."); }
};

export const removeRepairJobLabourHandler: RequestHandler = async (req, res) => {
  try {
    const jobId = parseId(req.params.id);
    const labourId = parseId(req.params.labourId);
    if (!jobId) { res.status(400).json({ success: false, message: "Invalid repair job id." }); return; }
    if (!labourId) { res.status(400).json({ success: false, message: "Invalid labour line id." }); return; }
    const { userId, roles } = actor(req, res);
    const job = await removeRepairJobLabour(jobId, labourId, userId, roles);
    await writeAudit(req, res, "REPAIR_LABOUR_REMOVE", jobId, `Removed labour ${labourId} from repair job ${job.id}`);
    res.status(200).json({ success: true, message: "Labour removed.", data: job });
  } catch (error) { sendError(res, error, "Unable to remove labour."); }
};

export const updateRepairJobInvoiceHandler: RequestHandler = async (req, res) => {
  try {
    const jobId = parseId(req.params.id);
    if (!jobId) { res.status(400).json({ success: false, message: "Invalid repair job id." }); return; }
    const body = (req.body ?? {}) as any;
    const { userId, roles } = actor(req, res);
    const input: { discount?: number; additionalCharges?: number; notes?: string | null } = {};
    if (body.discount !== undefined) input.discount = Number(body.discount);
    if (body.additionalCharges !== undefined) input.additionalCharges = Number(body.additionalCharges);
    if (body.notes === null) input.notes = null;
    else if (typeof body.notes === "string") input.notes = body.notes;
    await updateRepairJobInvoice(jobId, input, userId, roles);
    const job = await getRepairJobById(jobId);
    await writeAudit(req, res, "REPAIR_INVOICE_UPDATE", jobId, `Updated repair invoice ${job?.invoice?.code ?? ""} (${job?.invoice?.status ?? ""})`);
    res.status(200).json({ success: true, message: "Repair invoice updated.", data: job, invoice: job?.invoice ?? null });
  } catch (error) { sendError(res, error, "Unable to update repair invoice."); }
};
