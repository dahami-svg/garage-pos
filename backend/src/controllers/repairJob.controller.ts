import type { Request, RequestHandler, Response } from "express";
import { prisma } from "../config/prisma";
import {
  addRepairJobPart,
  createRepairJob,
  deleteRepairJob,
  getRepairJobById,
  getRepairJobOptions,
  getNextRepairJobCode,
  issueRepairJobPart,
  listRepairJobs,
  returnRepairJobPart,
  updateRepairJob,
  updateRepairJobStatus,
  type CreateRepairJobInput,
  type UpdateRepairJobInput,
} from "../services/repairJob.service";

async function writeAudit(
  req: Request,
  res: Response,
  action: string,
  recordId: bigint | null,
  description: string,
) {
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
  try {
    return BigInt(String(value));
  } catch {
    return null;
  }
}

export const listRepairJobsHandler: RequestHandler = async (req, res) => {
  try {
    const jobs = await listRepairJobs({
      search: typeof req.query.search === "string" ? req.query.search : undefined,
      status: typeof req.query.status === "string" ? req.query.status : undefined,
      mechanicId: typeof req.query.mechanic_id === "string" ? req.query.mechanic_id : undefined,
    });

    res.status(200).json({ success: true, data: jobs, count: jobs.length });
  } catch (error) {
    console.error("List repair jobs error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to load repair jobs.",
    });
  }
};

export const getRepairJobOptionsHandler: RequestHandler = async (_req, res) => {
  try {
    const options = await getRepairJobOptions();
    res.status(200).json({ success: true, data: options });
  } catch (error) {
    console.error("Repair job options error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to load repair job form options.",
    });
  }
};

export const getNextRepairJobCodeHandler: RequestHandler = async (_req, res) => {
  try {
    const jobCode = await getNextRepairJobCode();
    res.status(200).json({ success: true, data: { jobCode } });
  } catch (error) {
    console.error("Next repair job code error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to generate the next job ID.",
    });
  }
};

export const getRepairJobHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid repair job id." });
      return;
    }

    const job = await getRepairJobById(id);
    if (!job) {
      res.status(404).json({ success: false, message: "Repair job not found." });
      return;
    }

    res.status(200).json({ success: true, data: job });
  } catch (error) {
    console.error("Get repair job error:", error);
    res.status(500).json({ success: false, message: "Unable to load repair job." });
  }
};

export const createRepairJobHandler: RequestHandler = async (req, res) => {
  try {
    const body = (req.body ?? {}) as any;
    const authUser = res.locals.authUser as { id: string } | undefined;

    const customer = body.customer && typeof body.customer === "object"
      ? {
          id: typeof body.customer.id === "string" ? body.customer.id : undefined,
          fullName:
            typeof body.customer.fullName === "string" ? body.customer.fullName : undefined,
          phone: typeof body.customer.phone === "string" ? body.customer.phone : undefined,
          email: typeof body.customer.email === "string" ? body.customer.email : undefined,
          address: typeof body.customer.address === "string" ? body.customer.address : undefined,
        }
      : undefined;

    const vehicle = body.vehicle && typeof body.vehicle === "object"
      ? {
          id: typeof body.vehicle.id === "string" ? body.vehicle.id : undefined,
          registrationNumber:
            typeof body.vehicle.registrationNumber === "string"
              ? body.vehicle.registrationNumber
              : undefined,
          model: typeof body.vehicle.model === "string" ? body.vehicle.model : undefined,
          make: typeof body.vehicle.make === "string" ? body.vehicle.make : undefined,
          typeName: typeof body.vehicle.typeName === "string" ? body.vehicle.typeName : undefined,
          year:
            body.vehicle.year === null || body.vehicle.year === undefined
              ? undefined
              : Number(body.vehicle.year),
          colour: typeof body.vehicle.colour === "string" ? body.vehicle.colour : undefined,
        }
      : undefined;

    const input: CreateRepairJobInput = {
      customer,
      vehicle,
      receivedAt: typeof body.receivedAt === "string" ? body.receivedAt : undefined,
      expectedCompletion:
        typeof body.expectedCompletion === "string" ? body.expectedCompletion : undefined,
      priority: typeof body.priority === "string" ? body.priority : undefined,
      mechanicId: typeof body.mechanicId === "string" ? body.mechanicId : undefined,
      services: typeof body.services === "string" ? body.services : undefined,
      complaint: typeof body.complaint === "string" ? body.complaint : undefined,
      inspectionNotes:
        typeof body.inspectionNotes === "string" ? body.inspectionNotes : undefined,
      additionalNotes:
        typeof body.additionalNotes === "string" ? body.additionalNotes : undefined,
      estimatedCost:
        body.estimatedCost === undefined || body.estimatedCost === null
          ? undefined
          : Number(body.estimatedCost),
      createdBy: authUser ? BigInt(authUser.id) : undefined,
    };

    const job = await createRepairJob(input);

    await writeAudit(
      req,
      res,
      "CREATE_REPAIR_JOB",
      BigInt(job.numericId),
      `Created repair job ${job.id} for ${job.customer} (${job.reg})`,
    );

    res.status(201).json({
      success: true,
      message: "Repair job created successfully.",
      data: job,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to create repair job.";
    res.status(400).json({ success: false, message });
  }
};

export const updateRepairJobHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid repair job id." });
      return;
    }

    const body = (req.body ?? {}) as any;
    const authUser = res.locals.authUser as { id: string } | undefined;

    const input: UpdateRepairJobInput = {
      changedBy: authUser ? BigInt(authUser.id) : undefined,
    };

    if (body.expectedCompletion === null) input.expectedCompletion = null;
    else if (typeof body.expectedCompletion === "string")
      input.expectedCompletion = body.expectedCompletion;

    if (typeof body.priority === "string") input.priority = body.priority;
    if (body.mechanicId === null) input.mechanicId = null;
    else if (typeof body.mechanicId === "string") input.mechanicId = body.mechanicId;

    if (typeof body.services === "string") input.services = body.services;
    if (typeof body.complaint === "string") input.complaint = body.complaint;
    if (typeof body.inspectionNotes === "string") input.inspectionNotes = body.inspectionNotes;
    if (typeof body.additionalNotes === "string") input.additionalNotes = body.additionalNotes;
    if (body.estimatedCost !== undefined && body.estimatedCost !== null)
      input.estimatedCost = Number(body.estimatedCost);
    if (typeof body.status === "string") input.status = body.status;
    if (typeof body.notes === "string") input.notes = body.notes;

    const job = await updateRepairJob(id, input);

    await writeAudit(
      req,
      res,
      "UPDATE_REPAIR_JOB",
      id,
      `Updated repair job ${job.id} (${job.status})`,
    );

    res.status(200).json({
      success: true,
      message: "Repair job updated successfully.",
      data: job,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to update repair job.";
    res
      .status(message.toLowerCase().includes("not found") ? 404 : 400)
      .json({ success: false, message });
  }
};

export const updateRepairJobStatusHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid repair job id." });
      return;
    }

    const body = (req.body ?? {}) as any;
    const status = typeof body.status === "string" ? body.status : "";
    if (!status) {
      res.status(400).json({ success: false, message: "A status value is required." });
      return;
    }

    const authUser = res.locals.authUser as { id: string } | undefined;
    const job = await updateRepairJobStatus(
      id,
      status,
      typeof body.notes === "string" ? body.notes : undefined,
      authUser ? BigInt(authUser.id) : undefined,
    );

    await writeAudit(
      req,
      res,
      "UPDATE_REPAIR_JOB_STATUS",
      id,
      `Changed repair job ${job.id} status to ${job.status}`,
    );

    res.status(200).json({
      success: true,
      message: `Repair job status changed to ${job.status}.`,
      data: job,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to update repair job status.";
    res
      .status(message.toLowerCase().includes("not found") ? 404 : 400)
      .json({ success: false, message });
  }
};

export const deleteRepairJobHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid repair job id." });
      return;
    }

    const existing = await getRepairJobById(id);
    if (!existing) {
      res.status(404).json({ success: false, message: "Repair job not found." });
      return;
    }

    await deleteRepairJob(id);

    await writeAudit(
      req,
      res,
      "DELETE_REPAIR_JOB",
      id,
      `Deleted repair job ${existing.id} for ${existing.customer} (${existing.reg})`,
    );

    res.status(200).json({ success: true, message: "Repair job deleted." });
  } catch (error) {
    console.error("Delete repair job error:", error);
    res.status(500).json({
      success: false,
      message:
        "Unable to delete repair job. It may be linked to an invoice or other records.",
    });
  }
};


export const addRepairJobPartHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) { res.status(400).json({ success: false, message: "Invalid repair job id." }); return; }
    const authUser = res.locals.authUser as { id: string } | undefined;
    const job = await addRepairJobPart(id, req.body ?? {}, authUser ? BigInt(authUser.id) : undefined);
    await writeAudit(req, res, "REPAIR_PART_REQUEST", id, `Requested part for repair job ${job.id}`);
    res.status(201).json({ success: true, message: "Part added to repair job.", data: job });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to add part.";
    res.status(400).json({ success: false, message });
  }
};

export const issueRepairJobPartHandler: RequestHandler = async (req, res) => {
  try {
    const partId = parseId(req.params.partId);
    if (!partId) { res.status(400).json({ success: false, message: "Invalid repair job part id." }); return; }
    const authUser = res.locals.authUser as { id: string } | undefined;
    const qty = req.body?.quantity !== undefined ? Number(req.body.quantity) : undefined;
    const result = await issueRepairJobPart(partId, authUser ? BigInt(authUser.id) : undefined, qty);
    await writeAudit(req, res, "REPAIR_PART_ISSUE", partId, `Issued repair job part ${partId}`);
    res.status(200).json({ success: true, message: result.alreadyIssued ? "Part was already issued." : "Part issued and stock deducted.", data: result.job, alreadyIssued: result.alreadyIssued });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to issue part.";
    res.status(400).json({ success: false, message });
  }
};

export const returnRepairJobPartHandler: RequestHandler = async (req, res) => {
  try {
    const partId = parseId(req.params.partId);
    if (!partId) { res.status(400).json({ success: false, message: "Invalid repair job part id." }); return; }
    const authUser = res.locals.authUser as { id: string } | undefined;
    const qty = req.body?.quantity !== undefined ? Number(req.body.quantity) : undefined;
    const job = await returnRepairJobPart(partId, authUser ? BigInt(authUser.id) : undefined, qty);
    await writeAudit(req, res, "REPAIR_PART_RETURN", partId, `Returned repair job part ${partId}`);
    res.status(200).json({ success: true, message: "Part returned and stock restored.", data: job });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to return part.";
    res.status(400).json({ success: false, message });
  }
};
