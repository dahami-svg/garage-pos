import { prisma } from "../src/config/prisma";

async function main() {
  const emps = await prisma.employees.findMany({ orderBy: { id: "asc" } });
  console.log("EMPLOYEES", emps.map((e) => ({
    id: e.id.toString(), code: e.employee_code, name: e.full_name,
    pos: e.position, dept: e.department, active: e.is_active, user: e.user_id?.toString() ?? null,
  })));
  const parts = await prisma.parts.findMany({ take: 20, orderBy: { id: "asc" } });
  console.log("PARTS", parts.length, parts.map((p) => ({
    id: p.id.toString(), code: p.part_code, name: p.part_name, active: p.is_active,
  })));
  const suppliers = await prisma.suppliers.findMany({ take: 10 });
  console.log("SUPPLIERS", suppliers.length, suppliers.map((s) => ({ id: s.id.toString(), name: s.supplier_name, active: s.is_active })));
  const cats = await prisma.expense_categories.findMany();
  console.log("EXPENSE CATEGORIES", cats.map((c) => ({ id: c.id.toString(), name: c.category_name })));
  const roles = await prisma.roles.findMany();
  console.log("ROLES", roles.map((r) => ({ id: r.id.toString(), name: r.role_name })));
  await prisma.$disconnect();
}

main().catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
