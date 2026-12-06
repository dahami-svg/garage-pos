import { Router } from "express";
import { listEmployeesHandler } from "../controllers/employee.controller";
import { requireAuth } from "../middleware/auth.middleware";

const router = Router();

router.get("/", requireAuth, listEmployeesHandler);

export default router;
