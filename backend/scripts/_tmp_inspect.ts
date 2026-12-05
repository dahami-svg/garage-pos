import { prisma } from "../src/config/prisma";

async function main() {
  const cols: any[] = await prisma.$queryRawUnsafe(
    "SELECT column_name FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'attendances' ORDER BY ordinal_position",
  );
  console.log("ATTENDANCE_COLUMNS:", JSON.stringify(cols.map((c) => Object.values(c)[0])));
  const empCols: any[] = await prisma.$queryRawUnsafe(
    "SELECT column_name FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'employees' ORDER BY ordinal_position",
  );
  console.log("EMPLOYEE_COLUMNS:", JSON.stringify(empCols.map((c) => Object.values(c)[0])));
  await prisma.$disconnect();
}
main().catch(async (e) => { console.error("ERR:", e instanceof Error ? e.message : e); await prisma.$disconnect(); process.exit(1); });