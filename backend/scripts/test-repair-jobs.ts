import { createHash, randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import { prisma } from "../src/config/prisma";

const API = "http://localhost:5000/api";
const PW = "TestPass!12345";
function hashToken(t: string) { return createHash("sha256").update(t).digest("hex"); }

type Check = { name: string; pass: boolean; detail: string };
const results: Check[] = [];
function check(name: string, pass: boolean, detail: string) {
  results.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name} — ${detail}`);
}

async function ensureAdmin() {
  let role = await prisma.roles.findUnique({ where: { role_name: "Administrator" } });
  if (!role) role = await prisma.roles.create({ data: { role_name: "Administrator" } });
  let user = await prisma.users.findUnique({ where: { username: "test_admin_rj" } });
  if (!user) {
    user = await prisma.users.create({
      data: {
        user_code: "TST-RJ-ADMIN",
        username: "test_admin_rj",
        full_name: "RJ Test Admin",
        password_hash: await hash(PW, 12),
        is_active: true,
        user_roles: { create: { role_id: role.id } },
      },
    });
  }
  const token = randomBytes(32).toString("hex");
  await prisma.sessions.create({ data: { user_id: user.id, session_token_hash: hashToken(token), expires_at: new Date(Date.now() + 3600000) } });
  return `chamal_session=${token}`;
}

async function call(method: string, path: string, ck: string, body?: any) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { "Content-Type": "application/json", Cookie: ck },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let json: any = null;
  try { json = await res.json(); } catch { /* none */ }
  return { status: res.status, json };
}

async function main() {
  const ck = await ensureAdmin();
  const stamp = Date.now();
  const reg = `TST-${stamp}`;
  const payload = {
    customer: { fullName: "RJ Test Customer", phone: "0771234567", email: "rj@test.local", address: "Colombo" },
    vehicle: { registrationNumber: reg, model: "Prius", make: "Toyota", typeName: "Car", year: 2018, colour: "White" },
    receivedAt: new Date().toISOString(),
    expectedCompletion: "2026-12-10",
    priority: "High",
    services: "General Repair",
    complaint: "Engine noise",
    inspectionNotes: "Checked belts",
    additionalNotes: "Follow up",
    estimatedCost: 15000,
  };

  // 1. Create
  const created = await call("POST", "/repair-jobs", ck, payload);
  const job = created.json?.data;
  const id = job?.numericId;
  check("Create repair job", created.status === 201 && !!job?.id && !!id, `status ${created.status}, id ${job?.id}, numericId ${id}`);

  // 2. List includes it
  const list = await call("GET", "/repair-jobs", ck);
  const found = (list.json?.data ?? []).some((j: any) => j.numericId === id);
  check("List returns job", list.status === 200 && found, `status ${list.status}, found ${found}`);

  // 3. Detail has rich fields
  const detail = await call("GET", `/repair-jobs/${id}`, ck);
  const d = detail.json?.data;
  check(
    "Detail returns rich fields",
    detail.status === 200 && d?.complaint === "Engine noise" && d?.reg === reg && d?.customer === "RJ Test Customer" && d?.priority === "High",
    `status ${detail.status}, complaint "${d?.complaint}", reg "${d?.reg}", priority ${d?.priority}`,
  );

  // 4. Options endpoint
  const opts = await call("GET", "/repair-jobs/options", ck);
  check(
    "Options endpoint",
    opts.status === 200 && Array.isArray(opts.json?.data?.customers) && Array.isArray(opts.json?.data?.mechanics),
    `status ${opts.status}, customers ${opts.json?.data?.customers?.length}`,
  );

  // 5. Update status + history
  const statusRes = await call("PATCH", `/repair-jobs/${id}/status`, ck, { status: "In Progress", notes: "Started" });
  const hist = statusRes.json?.data?.history ?? [];
  check(
    "Update status records history",
    statusRes.status === 200 && statusRes.json?.data?.status === "In Progress" && hist.some((h: any) => h.status === "In Progress"),
    `status ${statusRes.status}, status ${statusRes.json?.data?.status}, history ${hist.length}`,
  );

  // 6. Assign mechanic (first active employee)
  const mech = await prisma.employees.findFirst({ where: { is_active: true } });
  if (mech) {
    const assign = await call("PATCH", `/repair-jobs/${id}`, ck, { mechanicId: mech.id.toString() });
    check(
      "Assign mechanic",
      assign.status === 200 && assign.json?.data?.mechanicId === mech.id.toString(),
      `status ${assign.status}, mechanicId ${assign.json?.data?.mechanicId}`,
    );
  } else {
    check("Assign mechanic", false, "no active employee to assign");
  }

  // 7. Update cost/priority
  const upd = await call("PATCH", `/repair-jobs/${id}`, ck, { estimatedCost: 22000, priority: "Urgent" });
  check(
    "Update cost & priority",
    upd.status === 200 && upd.json?.data?.cost === 22000 && upd.json?.data?.priority === "Urgent",
    `status ${upd.status}, cost ${upd.json?.data?.cost}, priority ${upd.json?.data?.priority}`,
  );

  // 8. Delete
  const del = await call("DELETE", `/repair-jobs/${id}`, ck);
  const after = await call("GET", `/repair-jobs/${id}`, ck);
  check("Delete repair job", del.status === 200 && after.status === 404, `delete ${del.status}, get-after ${after.status}`);

  // cleanup just in case
  await prisma.repair_jobs.deleteMany({ where: { vehicle_number: reg } });

  const passed = results.filter((r) => r.pass).length;
  console.log(`\n==== ${passed}/${results.length} repair-job checks passed ====`);
  await prisma.$disconnect();
  process.exit(passed === results.length ? 0 : 1);
}

main().catch(async (e) => { console.error("TEST ERROR:", e instanceof Error ? e.stack : e); await prisma.$disconnect(); process.exit(1); });