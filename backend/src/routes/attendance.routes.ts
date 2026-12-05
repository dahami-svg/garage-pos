
import { Router } from "express";
import {
  listAttendancesHandler,
  getAttendanceHandler,
  createAttendanceHandler,
  updateAttendanceHandler,
  deleteAttendanceHandler,
} from "../controllers/attendance.controller";

const router = Router();

router.get("/", listAttendancesHandler);
router.get("/:id", getAttendanceHandler);
router.post("/", createAttendanceHandler);
router.patch("/:id", updateAttendanceHandler);
router.delete("/:id", deleteAttendanceHandler);

export default router;
