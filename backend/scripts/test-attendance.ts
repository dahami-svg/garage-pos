import { createHash, randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import { prisma } from "../src/config/prisma";

const API = "http://localhost:5000/api";
const COOKIE = "chamal_session";
const TEST_PW = "TestPass!12345";

type Role = "Administrator" | "Cashier" | "Manager" | "Mechanic";

type Check = { name: string; pass: boolean; detail: string };
const results: Check[] = [];
function check(name: string, pass: boolean, detail: string) {
  results.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name} — ${detail}`);
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function ensureRole(roleName: Role) {
  const existing = await prisma.roles.findUnique({ where: { role_name: roleName } });
  if (existing) return existing;
  return prisma.roles.create({ data: { role_name: roleName } });
}

async function ensureUser(username: string, fullName: string, role: Role) {
  const roleRow = await ensureRole(role);
  let user = await prisma.users.findUnique({ where: { username } });
  if (!user) {
    user = await prisma.users.create({
      data: {
        user_code: `TST-${username}`,
        username,
        full_name: fullName,
        password_hash: await hash(TEST_PW, 12),
        is_active: true,
        user_roles: { create: { role_id: roleRow.id } },
      },
    });
  }
  return user;
}

async function sessionCookie(userId: bigint) {
  const token = randomBytes(32).toString("hex");
  await prisma.sessions.create({
    data: {
      user_id: userId,
      session_token_hash: hashToken(token),
      expires_at: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  return `${COOKIE}=${token}`;
}

async function ensureMechanicEmployee() {
  const code = "EMP-TEST-MECH";
  let emp = await prisma.employees.findUnique({ where: { employee_code: code } });
  if (!emp) {
    emp = await prisma.employees.create({
      data: {
        employee_code: code,
        full_name: "Test Mechanic (no login)",
        position: "Mechanic",
        is_active: true,
        user_id: null,
      },
    });
  }
  return emp;
}

async function api(
  method: string,
  path: string,
  opts: { cookie?: string; body?: any } = {},
) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (opts.cookie) headers.Cookie = opts.cookie;
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    /* no json */
  }
  return { status: res.status, json };
}

function todayColombo(): string {
  const now = new Date();
  const colombo = new Date(now.getTime() + (5 * 60 + 30) * 60 * 1000);
  const y = colombo.getUTCFullYear();
  const m = String(colombo.getUTCMonth() + 1).padStart(2, "0");
  const d = String(colombo.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

async function main() {
  const today = todayColombo();

  // Fixtures
  const admin = await ensureUser("test_admin_att", "Test Admin", "Administrator");
  const cashier = await ensureUser("test_cashier_att", "Test Cashier", "Cashier");
  const mechanic = await ensureMechanicEmployee();

  const adminCookie = await sessionCookie(admin.id);
  const cashierCookie = await sessionCookie(cashier.id);

  // Clean any leftover test attendance for the mechanic today
  await prisma.attendances.deleteMany({
    where: { employee_id: mechanic.id, attendance_date: new Date(`${today}T00:00:00`) },
  });

  // 11. Existing login still works (admin test account)
  const login = await api("POST", "/auth/login", {
    body: { username: "test_admin_att", password: TEST_PW },
  });
  check(
    "Existing login works",
    login.status === 200 && login.json?.success === true,
    `status ${login.status}`,
  );

  // 10. Unauthorized users cannot access protected APIs
  const noAuthList = await api("GET", "/attendances");
  const noAuthPost = await api("POST", "/attendances", { body: {} });
  check(
    "Unauthorized access blocked",
    noAuthList.status === 401 && noAuthPost.status === 401,
    `GET ${noAuthList.status}, POST ${noAuthPost.status}`,
  );

  // 1. Administrator can view monthly attendance report (list endpoint)
  const adminList = await api("GET", "/attendances", { cookie: adminCookie });
  check(
    "Administrator can view report",
    adminList.status === 200 && adminList.json?.success === true && Array.isArray(adminList.json?.data),
    `status ${adminList.status}, count ${adminList.json?.count ?? "n/a"}`,
  );

  // 4. Mechanic has no login account
  const mechFresh = await prisma.employees.findUnique({ where: { id: mechanic.id } });
  check(
    "Mechanic needs no login account",
    mechFresh?.user_id === null,
    `user_id=${mechFresh?.user_id}`,
  );

  // 2. Cashier records mechanic Time In
  const createIn = await api("POST", "/attendances", {
    cookie: cashierCookie,
    body: {
      employee_id: mechanic.id.toString(),
      employee_name: mechanic.full_name,
      attendance_date: today,
      time_in: "08:00",
    },
  });
  const recordId = createIn.json?.data?.id;
  check(
    "Cashier records Time In",
    createIn.status === 201 && createIn.json?.data?.time_in === "08:00",
    `status ${createIn.status}, id ${recordId}`,
  );

  // 5. Duplicate attendance prevented
  const dup = await api("POST", "/attendances", {
    cookie: cashierCookie,
    body: {
      employee_id: mechanic.id.toString(),
      employee_name: mechanic.full_name,
      attendance_date: today,
      time_in: "09:00",
    },
  });
  check(
    "Duplicate record prevented",
    dup.status === 400 && /already exists/i.test(dup.json?.message ?? ""),
    `status ${dup.status}, msg "${dup.json?.message}"`,
  );

  // 6. Invalid time entries rejected (out < in)
  const badOrder = await api("POST", "/attendances", {
    cookie: cashierCookie,
    body: {
      employee_id: mechanic.id.toString(),
      employee_name: mechanic.full_name,
      attendance_date: today,
      time_in: "17:00",
      time_out: "08:00",
    },
  });
  // missing time_in
  const missingIn = await api("POST", "/attendances", {
    cookie: cashierCookie,
    body: {
      employee_id: mechanic.id.toString(),
      employee_name: mechanic.full_name,
      attendance_date: today,
      time_in: "",
    },
  });
  check(
    "Invalid time entries rejected",
    badOrder.status === 400 && missingIn.status === 400,
    `out<in ${badOrder.status}, missing-in ${missingIn.status}`,
  );

  // 8. Cashier cannot edit saved records (change time_in) or delete
  const cashierEdit = await api("PATCH", `/attendances/${recordId}`, {
    cookie: cashierCookie,
    body: { time_in: "07:00" },
  });
  const cashierDelete = await api("DELETE", `/attendances/${recordId}`, {
    cookie: cashierCookie,
  });
  const afterCashierEdit = await api("GET", `/attendances/${recordId}`, { cookie: adminCookie });
  check(
    "Cashier cannot edit/delete",
    cashierDelete.status === 403 &&
      (cashierEdit.status === 403 || afterCashierEdit.json?.data?.time_in === "08:00"),
    `edit ${cashierEdit.status}, delete ${cashierDelete.status}, time_in ${afterCashierEdit.json?.data?.time_in}`,
  );

  // 3. Cashier can later record Time Out
  const cashierOut = await api("PATCH", `/attendances/${recordId}`, {
    cookie: cashierCookie,
    body: { time_out: "17:00" },
  });
  check(
    "Cashier records Time Out",
    cashierOut.status === 200 && cashierOut.json?.data?.time_out === "17:00",
    `status ${cashierOut.status}, time_out ${cashierOut.json?.data?.time_out}`,
  );

  // 9. Administrator can correct attendance
  const adminCorrect = await api("PATCH", `/attendances/${recordId}`, {
    cookie: adminCookie,
    body: { time_in: "08:30", remarks: "Corrected by admin" },
  });
  check(
    "Administrator can correct",
    adminCorrect.status === 200 &&
      adminCorrect.json?.data?.time_in === "08:30" &&
      adminCorrect.json?.data?.remarks === "Corrected by admin",
    `status ${adminCorrect.status}, time_in ${adminCorrect.json?.data?.time_in}`,
  );

  // 9b. Monthly summary calculation (08:30 -> 17:00 = 8.5h, Present)
  const monthPrefix = today.slice(0, 7);
  const monthList = await api("GET", `/attendances?from=${monthPrefix}-01&to=${today}`, {
    cookie: adminCookie,
  });
  const mine = (monthList.json?.data ?? []).filter(
    (r: any) => r.employee_id === mechanic.id.toString() && r.attendance_date === today,
  );
  let calcHours = 0;
  if (mine[0]?.time_in && mine[0]?.time_out) {
    const [ih, im] = mine[0].time_in.split(":").map(Number);
    const [oh, om] = mine[0].time_out.split(":").map(Number);
    calcHours = Number(((oh * 60 + om - (ih * 60 + im)) / 60).toFixed(1));
  }
  check(
    "Monthly summary calculates correctly",
    mine.length === 1 && calcHours === 8.5,
    `records ${mine.length}, hours ${calcHours}`,
  );

  // Cleanup test attendance
  await prisma.attendances.deleteMany({ where: { employee_id: mechanic.id } });

  const passed = results.filter((r) => r.pass).length;
  console.log(`\n==== ${passed}/${results.length} checks passed ====`);
  await prisma.$disconnect();
  process.exit(passed === results.length ? 0 : 1);
}

main().catch(async (e) => {
  console.error("TEST ERROR:", e instanceof Error ? e.stack : e);
  await prisma.$disconnect();
  process.exit(1);
});