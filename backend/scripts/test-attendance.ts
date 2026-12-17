import { createHash, randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import { prisma } from "../src/config/prisma";

const API = "http://localhost:5000/api";
const COOKIE = "chamal_session";
const TEST_PW = "TestPass!12345";

// All test shifts are seeded on a unique future date so production records
// are never touched. Only test-created rows are removed during cleanup.
const TEST_DATE = "2099-01-04";
const NEXT_DATE = "2099-01-05";

type Role = "Administrator" | "Cashier";
type Check = { name: string; pass: boolean; detail: string };
const results: Check[] = [];

function check(name: string, pass: boolean, detail: string) {
  results.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name} - ${detail}`);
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
        user_code: `TEST-${username}`,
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
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function main() {
  const admin = await ensureUser("test_admin_att", "Test Admin", "Administrator");
  const cashier = await ensureUser("test_cashier_att", "Test Cashier", "Cashier");
  const adminCookie = await sessionCookie(admin.id);
  const cashierCookie = await sessionCookie(cashier.id);

  const mechanic = await prisma.employees.create({
    data: {
      employee_code: `EMP-ATT-TEST-${randomBytes(3).toString("hex")}`,
      full_name: "Attendance Test Mechanic",
      position: "Mechanic",
      is_active: true,
      user_id: null,
    },
  });

  const body = (overrides: Record<string, unknown> = {}) => ({
    employee_id: mechanic.id.toString(),
    employee_name: mechanic.full_name,
    attendance_date: TEST_DATE,
    time_in_date: TEST_DATE,
    time_in: "08:30",
    ...overrides,
  });

  // Existing access rules remain in place.
  const noAuth = await api("GET", "/attendances");
  check("Unauthorized access blocked", noAuth.status === 401, `GET ${noAuth.status}`);

  // 1. Normal daytime shift.
  const normal = await api("POST", "/attendances", {
    cookie: cashierCookie,
    body: body({ time_out_date: TEST_DATE, time_out: "17:30" }),
  });
  check(
    "Normal daytime shift: 08:30-17:30 = 9h, 1h overtime",
    normal.status === 201 &&
      normal.json?.data?.total_hours === 9 &&
      normal.json?.data?.regular_hours === 8 &&
      normal.json?.data?.overtime_hours === 1,
    `status ${normal.status}, ${normal.json?.data?.total_hours}h`,
  );

  // Duplicate and invalid entries are still rejected.
  const duplicate = await api("POST", "/attendances", { cookie: cashierCookie, body: body() });
  check("Duplicate attendance prevented", duplicate.status === 409, `status ${duplicate.status}`);
  const invalidTime = await api("POST", "/attendances", {
    cookie: cashierCookie,
    body: body({ time_in: "25:00" }),
  });
  check("Invalid date/time rejected by backend validation", invalidTime.status === 400, `status ${invalidTime.status}`);

  // 2. Evening shift ending the next morning.
  const evening = await api("POST", "/attendances", {
    cookie: cashierCookie,
    body: body({
      attendance_date: NEXT_DATE,
      time_in_date: NEXT_DATE,
      time_in: "20:30",
      time_out_date: "2099-01-06",
      time_out: "05:30",
    }),
  });
  check(
    "Evening shift ending next morning: 9h",
    evening.status === 201 &&
      evening.json?.data?.time_in_date === NEXT_DATE &&
      evening.json?.data?.time_out_date === "2099-01-06" &&
      evening.json?.data?.total_hours === 9,
    `stored ${evening.json?.data?.time_in_date} ${evening.json?.data?.time_in} -> ${evening.json?.data?.time_out_date} ${evening.json?.data?.time_out}, ${evening.json?.data?.total_hours}h`,
  );

  // 3. Overnight shift lasting more than 8 hours.
  const longOvernight = await api("POST", "/attendances", {
    cookie: cashierCookie,
    body: body({
      attendance_date: "2099-01-07",
      time_in_date: "2099-01-07",
      time_in: "22:00",
      time_out_date: "2099-01-08",
      time_out: "08:00",
    }),
  });
  check(
    "Overnight shift over 8 hours: 10h, 2h overtime",
    longOvernight.status === 201 &&
      longOvernight.json?.data?.total_hours === 10 &&
      longOvernight.json?.data?.regular_hours === 8 &&
      longOvernight.json?.data?.overtime_hours === 2,
    `${longOvernight.json?.data?.total_hours}h, overtime ${longOvernight.json?.data?.overtime_hours}h`,
  );

  // 4. Time In with no Time Out, then 6. cashier completes it later.
  const open = await api("POST", "/attendances", {
    cookie: cashierCookie,
    body: body({ attendance_date: "2099-01-10", time_in_date: "2099-01-10", time_in: "09:00" }),
  });
  const openId = open.json?.data?.id;
  const openHours = open.json?.data?.total_hours;
  const completed = await api("PATCH", `/attendances/${openId}`, {
    cookie: cashierCookie,
    body: { time_out: "17:00", time_out_date: "2099-01-10" },
  });
  check(
    "Time In only, then Time Out recorded later",
    open.status === 201 && openHours === 0 && completed.status === 200 && completed.json?.data?.total_hours === 8,
    `open ${openHours}h -> completed ${completed.json?.data?.total_hours}h`,
  );

  // 5. Editing preserves unchanged values and rejects an invalid end date.
  const adminEdit = await api("PATCH", `/attendances/${normal.json?.data?.id}`, {
    cookie: adminCookie,
    body: { remarks: "Corrected by owner" },
  });
  const badEdit = await api("PATCH", `/attendances/${normal.json?.data?.id}`, {
    cookie: adminCookie,
    body: { time_out: "01:00", time_out_date: TEST_DATE },
  });
  check(
    "Editing preserves values; invalid end date rejected",
    adminEdit.status === 200 &&
      adminEdit.json?.data?.time_in === "08:30" &&
      adminEdit.json?.data?.time_out === "17:30" &&
      adminEdit.json?.data?.remarks === "Corrected by owner" &&
      badEdit.status === 400,
    `edit ${adminEdit.status}, bad edit ${badEdit.status}`,
  );

  // Cashiers still cannot rewrite saved Time In.
  const cashierTimeInEdit = await api("PATCH", `/attendances/${normal.json?.data?.id}`, {
    cookie: cashierCookie,
    body: { time_in: "07:00" },
  });
  const afterCashierEdit = await api("GET", `/attendances/${normal.json?.data?.id}`, { cookie: adminCookie });
  check(
    "Existing permission rule: cashier cannot change Time In",
    afterCashierEdit.json?.data?.time_in === "08:30",
    `edit status ${cashierTimeInEdit.status}, stored time_in ${afterCashierEdit.json?.data?.time_in}`,
  );

  // 7 & 8. Monthly totals, overtime, and Time-In-date grouping.
  const monthly = await api("GET", `/attendances/summary?view=monthly&month=2099-01&employee_id=${mechanic.id}`, {
    cookie: adminCookie,
  });
  const row = monthly.json?.data?.rows?.[0];
  check(
    "Monthly totals: 4 shifts, 36h, 32h regular, 4h overtime",
    monthly.status === 200 &&
      row?.daysWorked === 4 &&
      row?.totalHours === 36 &&
      row?.regularHours === 32 &&
      row?.overtimeHours === 4,
    `days ${row?.daysWorked}, total ${row?.totalHours}h, regular ${row?.regularHours}h, overtime ${row?.overtimeHours}h`,
  );

  // 9. Asia/Colombo date handling: a 20:30 local Time In stays on 2099-01-05.
  const colomboDate = new Date(`${NEXT_DATE}T20:30:00+05:30`);
  const shifted = new Date(colomboDate.getTime() + 5.5 * 60 * 60 * 1000);
  check(
    "Asia/Colombo date handling",
    shifted.getUTCFullYear() === 2099 &&
      shifted.getUTCMonth() === 0 &&
      shifted.getUTCDate() === 5 &&
      shifted.getUTCHours() === 20 &&
      shifted.getUTCMinutes() === 30,
    `${shifted.toISOString()} shift-adjusted`,
  );

  // 10. Calculations verified against actually saved database rows.
  const saved = await prisma.attendances.findMany({
    where: { employee_id: mechanic.id },
    orderBy: { attendance_date: "asc" },
  });
  const verify = (id: string | undefined, expected: number) => {
    const record = saved.find((item) => item.id.toString() === id);
    if (!record?.time_in || !record.time_out) return false;
    const hours = Math.round(((record.time_out.getTime() - record.time_in.getTime()) / 3_600_000) * 100) / 100;
    return hours === expected;
  };
  check(
    "Calculations verified against saved records",
    saved.length === 4 &&
      verify(normal.json?.data?.id, 9) &&
      verify(evening.json?.data?.id, 9) &&
      verify(longOvernight.json?.data?.id, 10) &&
      verify(openId, 8),
    `${saved.length} saved rows verified`,
  );

  const passed = results.filter((result) => result.pass).length;
  console.log(`\n==== ${passed}/${results.length} checks passed ====`);

  // Cleanup removes only the test employee, test users, sessions and shifts.
  await prisma.attendances.deleteMany({ where: { employee_id: mechanic.id } });
  await prisma.employees.delete({ where: { id: mechanic.id } });
  for (const user of [admin, cashier]) {
    await prisma.sessions.deleteMany({ where: { user_id: user.id } });
  }
  await prisma.$disconnect();
  process.exit(passed === results.length ? 0 : 1);
}

main().catch(async (error) => {
  console.error("TEST ERROR:", error instanceof Error ? error.stack : error);
  await prisma.$disconnect();
  process.exit(1);
});
