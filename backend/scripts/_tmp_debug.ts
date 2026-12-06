import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../src/config/prisma";

const API = "http://localhost:5000/api";
function hashToken(t: string) { return createHash("sha256").update(t).digest("hex"); }
async function cookie(userId: bigint) {
  const token = randomBytes(32).toString("hex");
  await prisma.sessions.create({ data: { user_id: userId, session_token_hash: hashToken(token), expires_at: new Date(Date.now() + 3600000) } });
  return `chamal_session=${token}`;
}
function todayColombo() {
  const c = new Date(Date.now() + 330 * 60000);
  return `${c.getUTCFullYear()}-${String(c.getUTCMonth() + 1).padStart(2, "0")}-${String(c.getUTCDate()).padStart(2, "0")}`;
}
async function call(method: string, path: string, ck: string, body?: any) {
  const res = await fetch(`${API}${path}`, { method, headers: { "Content-Type": "application/json", Cookie: ck }, body: body !== undefined ? JSON.stringify(body) : undefined });
  return { status: res.status, body: (await res.json()) as any };
}
async function main() {
  const admin = await prisma.users.findUnique({ where: { username: "test_admin_att" } });
  const cashier = await prisma.users.findUnique({ where: { username: "test_cashier_att" } });
  const mech = await prisma.employees.findUnique({ where: { employee_code: "EMP-TEST-MECH" } });
  const today = todayColombo();
  await prisma.attendances.deleteMany({ where: { employee_id: mech!.id } });
  const ac = await cookie(admin!.id);
  const cc = await cookie(cashier!.id);
  const created = await call("POST", "/attendances", cc, { employee_id: mech!.id.toString(), employee_name: mech!.full_name, attendance_date: today, time_in: "08:00" });
  console.log("CREATE", created.status, JSON.stringify(created.body));
  const id = created.body?.data?.id;
  const out = await call("PATCH", `/attendances/${id}`, cc, { time_out: "17:00" });
  console.log("CASHIER OUT", out.status, JSON.stringify(out.body));
  const corr = await call("PATCH", `/attendances/${id}`, ac, { time_in: "08:30", remarks: "x" });
  console.log("ADMIN CORRECT", corr.status, JSON.stringify(corr.body));
  const get = await call("GET", `/attendances/${id}`, ac);
  console.log("GET", get.status, JSON.stringify(get.body));
  await prisma.attendances.deleteMany({ where: { employee_id: mech!.id } });
  await prisma.$disconnect();
}
main().catch(async (e) => { console.error("ERR", e instanceof Error ? e.stack : e); await prisma.$disconnect(); process.exit(1); });