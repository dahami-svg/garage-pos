import { Router } from "express";
import {
  createVehicleHandler,
  getVehicleHandler,
  listVehiclesHandler,
  updateVehicleHandler,
} from "../controllers/vehicle.controller";
import { requireAuth } from "../middleware/auth.middleware";
import { requirePermission } from "../middleware/permission.middleware";
import { VEHICLES_PERMISSION } from "../config/permissions";

const router = Router();

router.use(requireAuth, requirePermission(VEHICLES_PERMISSION));

router.get("/", listVehiclesHandler);
router.get("/:id", getVehicleHandler);
router.post("/", createVehicleHandler);
router.patch("/:id", updateVehicleHandler);

export default router;
