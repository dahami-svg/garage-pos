import { prisma } from "../src/config/prisma";

const counts = await Promise.all([
  prisma.parts.count(),
  prisma.part_stock.count(),
  prisma.purchases.count(),
  prisma.purchase_items.count(),
  prisma.sales.count(),
  prisma.sale_items.count(),
  prisma.repair_jobs.count(),
  prisma.repair_job_parts.count(),
  prisma.stock_movements.count(),
  prisma.stock_adjustments.count(),
  prisma.suppliers.count(),
  prisma.customers.count(),
  prisma.invoices.count(),
]);
const names = [
  "parts",
  "part_stock",
  "purchases",
  "purchase_items",
  "sales",
  "sale_items",
  "repair_jobs",
  "repair_job_parts",
  "stock_movements",
  "stock_adjustments",
  "suppliers",
  "customers",
  "invoices",
];
console.log(JSON.stringify(Object.fromEntries(names.map((n, i) => [n, counts[i]]))));

const mv = await prisma.stock_movements.findMany({ take: 8, orderBy: { id: "desc" } });
console.log(mv.map((m) => ({ code: m.movement_code, type: m.movement_type, ref: m.reference_type, change: m.quantity_change })));

const statuses = await prisma.purchases.groupBy({ by: ["purchase_status"], _count: { _all: true } });
console.log("purchase statuses", statuses);

await prisma.$disconnect();
