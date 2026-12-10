import type { RequestHandler } from "express";
import { createVehicle, getVehicle, listVehicles, updateVehicle, type VehicleInput } from "../services/vehicle.service";
import { parseId, sendError, writeAudit } from "../utils/http";

function readInput(body: any): VehicleInput {
  return {
    customerId: typeof body.customerId === "string" ? body.customerId : body.customerId != null ? String(body.customerId) : undefined,
    customerName: typeof body.customerName === "string" ? body.customerName : undefined,
    customerPhone: typeof body.customerPhone === "string" ? body.customerPhone : undefined,
    registrationNumber: typeof body.registrationNumber === "string" ? body.registrationNumber : undefined,
    type: typeof body.type === "string" ? body.type : undefined,
    brand: typeof body.brand === "string" ? body.brand : undefined,
    model: typeof body.model === "string" ? body.model : undefined,
    year: body.year,
    colour: typeof body.colour === "string" ? body.colour : undefined,
    fuel: typeof body.fuel === "string" ? body.fuel : undefined,
    chassis: typeof body.chassis === "string" ? body.chassis : undefined,
    engine: typeof body.engine === "string" ? body.engine : undefined,
    notes: typeof body.notes === "string" ? body.notes : undefined,
  };
}

export const listVehiclesHandler: RequestHandler = async (_req, res) => {
  try {
    const vehicles = await listVehicles();
    res.status(200).json({ success: true, data: vehicles, count: vehicles.length });
  } catch (error) {
    console.error("List vehicles error:", error);
    res.status(500).json({ success: false, message: "Unable to load vehicles." });
  }
};

export const getVehicleHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid vehicle id." });
      return;
    }
    const vehicle = await getVehicle(id);
    if (!vehicle) {
      res.status(404).json({ success: false, message: "Vehicle not found." });
      return;
    }
    res.status(200).json({ success: true, data: vehicle });
  } catch (error) {
    console.error("Get vehicle error:", error);
    res.status(500).json({ success: false, message: "Unable to load vehicle." });
  }
};

export const createVehicleHandler: RequestHandler = async (req, res) => {
  try {
    const vehicle = await createVehicle(readInput(req.body ?? {}));
    await writeAudit(
      req,
      res,
      "CREATE_VEHICLE",
      "vehicles",
      BigInt(vehicle.numericId),
      `Created vehicle ${vehicle.id} (${vehicle.reg})`,
    );
    res.status(201).json({ success: true, message: "Vehicle created successfully.", data: vehicle });
  } catch (error) {
    sendError(res, error, "Unable to create vehicle.");
  }
};

export const updateVehicleHandler: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid vehicle id." });
      return;
    }
    const vehicle = await updateVehicle(id, readInput(req.body ?? {}));
    await writeAudit(
      req,
      res,
      "UPDATE_VEHICLE",
      "vehicles",
      id,
      `Updated vehicle ${vehicle.id} (${vehicle.reg})`,
    );
    res.status(200).json({ success: true, message: "Vehicle updated successfully.", data: vehicle });
  } catch (error) {
    sendError(res, error, "Unable to update vehicle.");
  }
};
