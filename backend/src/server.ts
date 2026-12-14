import cookieParser from "cookie-parser";
import authRoutes from "./routes/auth.routes";
import attendanceRoutes from "./routes/attendance.routes";
import customerRoutes from "./routes/customer.routes";
import dashboardRoutes from "./routes/dashboard.routes";
import employeeRoutes from "./routes/employee.routes";
import expenseRoutes from "./routes/expense.routes";
import inventoryRoutes from "./routes/inventory.routes";
import paymentRoutes from "./routes/payment.routes";
import purchaseRoutes from "./routes/purchase.routes";
import repairJobRoutes from "./routes/repairJob.routes";
import reportRoutes from "./routes/report.routes";
import salesRoutes from "./routes/sales.routes";
import userRoutes from "./routes/user.routes";
import settingsRoutes from "./routes/settings.routes";
import supplierRoutes from "./routes/supplier.routes";
import vehicleRoutes from "./routes/vehicle.routes";
import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { prisma } from "./config/prisma";

const app = express();

const PORT = Number(process.env.API_PORT || 5000);

// Security and request configuration
app.use(helmet());

app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
      ) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  })
);


app.use(express.json({ limit: "10mb" }));
app.use(cookieParser());

app.use("/api/auth", authRoutes);
app.use("/api/attendances", attendanceRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/expenses", expenseRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/purchases", purchaseRoutes);
app.use("/api/suppliers", supplierRoutes);
app.use("/api/repair-jobs", repairJobRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/sales", salesRoutes);
app.use("/api/users", userRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/vehicles", vehicleRoutes);

// Basic API route
app.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "CHAMAL AUTO PARTS API is running",
  });
});

// Database health check
app.get("/api/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      success: true,
      message: "Backend and MySQL database are connected",
      database: "Connected",
    });
  } catch (error) {
    console.error("Database health check failed:", error);

    res.status(503).json({
      success: false,
      message: "Backend is running, but database connection failed",
      database: "Disconnected",
    });
  }
});

app.listen(PORT, () => {
  console.log(`CHAMAL AUTO PARTS API running at http://localhost:${PORT}`);
});
