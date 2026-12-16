import { createHash, randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import { prisma } from "../src/config/prisma";

const API = "http://localhost:5000/api";
const COOKIE = "chamal_session";
const TEST_PW = "TestPass!12345";

type Check = { name: string; pass: boolean; detail: string };
const results: Check[] = [];

function check(name: string, pass: boolean, detail: string) {
  results.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name} — ${detail}`);
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function ensureUser(
  username: string,
  fullName: string,
  roleName: string,
) {
  const role = await prisma.roles.findUniqueOrThrow({
    where: { role_name: roleName },
  });

  let user = await prisma.users.findUnique({ where: { username } });

  if (!user) {
    user = await prisma.users.create({
      data: {
        user_code: `RBAC-${username}`,
        username,
        full_name: fullName,
        password_hash: await hash(TEST_PW, 12),
        is_active: true,
      },
    });
  }

  await prisma.user_roles.deleteMany({ where: { user_id: user.id } });
  await prisma.user_roles.create({
    data: { user_id: user.id, role_id: role.id },
  });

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
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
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
    /* no json body */
  }

  return { status: res.status, json };
}

async function setOverrides(
  cookie: string,
  userId: bigint,
  overrides: Array<{ permissionKey: string; effect: "ALLOW" | "DENY" }>,
) {
  return api("PUT", `/users/${userId.toString()}/permissions`, {
    cookie,
    body: { overrides },
  });
}

async function main() {
  const admin = await ensureUser(
    "test_rbac_admin",
    "RBAC Test Admin",
    "Administrator",
  );
  const manager = await ensureUser(
    "test_rbac_manager",
    "RBAC Test Manager",
    "Manager",
  );
  const cashier = await ensureUser(
    "test_rbac_cashier",
    "RBAC Test Cashier",
    "Cashier",
  );

  const tempUserIds = [admin.id, manager.id, cashier.id];
  await prisma.user_permission_overrides.deleteMany({
    where: { user_id: { in: tempUserIds } },
  });

  const adminCookie = await sessionCookie(admin.id);
  const managerCookie = await sessionCookie(manager.id);
  const cashierCookie = await sessionCookie(cashier.id);

  try {
    // 1. Authentication still works.
    const login = await api("POST", "/auth/login", {
      body: { username: admin.username, password: TEST_PW },
    });
    check(
      "Authentication login works",
      login.status === 200 && login.json?.success === true,
      `status ${login.status}, user ${login.json?.user?.username ?? "n/a"}`,
    );

    // 2. Unauthenticated requests are rejected.
    const noAuth = await api("GET", "/employees");
    check(
      "Employees API rejects unauthenticated requests",
      noAuth.status === 401,
      `status ${noAuth.status}`,
    );

    // 3. Administrator can list employees with the expected shape.
    const adminList = await api("GET", "/employees", { cookie: adminCookie });
    const employees = Array.isArray(adminList.json?.data)
      ? adminList.json.data
      : [];
    const dbEmployees = await prisma.employees.findMany({
      orderBy: { full_name: "asc" },
    });

    const requiredKeys = [
      "id",
      "fullName",
      "phone",
      "designation",
      "status",
      "userId",
      "createdDate",
    ];
    const shapeOk =
      adminList.status === 200 &&
      adminList.json?.success === true &&
      employees.length === dbEmployees.length &&
      employees.every(
        (employee: any) =>
          requiredKeys.every((key) => key in employee) &&
          typeof employee.id === "string" &&
          typeof employee.fullName === "string" &&
          typeof employee.phone === "string" &&
          typeof employee.designation === "string" &&
          (employee.status === "Active" || employee.status === "Inactive") &&
          (employee.userId === null || typeof employee.userId === "string") &&
          typeof employee.createdDate === "string" &&
          employee.createdDate.length > 0,
      );

    check(
      "Employees API matches frontend Employee type",
      shapeOk,
      `status ${adminList.status}, records ${employees.length}/${dbEmployees.length}`,
    );

    const mappedCorrectly = dbEmployees.every((row) => {
      const employee = employees.find(
        (item: any) => item.numericId === row.id.toString(),
      );
      if (!employee) return false;
      const expectedDesignation = [
        "Administrator",
        "Manager",
        "Cashier",
        "Mechanic",
        "Storekeeper",
      ].includes(row.position ?? "")
        ? row.position
        : "Other";
      return (
        employee.id === row.employee_code &&
        employee.fullName === row.full_name &&
        employee.phone === (row.phone ?? "") &&
        employee.userId === (row.user_id ? row.user_id.toString() : null) &&
        employee.status === (row.is_active ? "Active" : "Inactive") &&
        employee.designation === expectedDesignation
      );
    });

    check(
      "Employee DB fields are mapped correctly",
      mappedCorrectly,
      `checked ${dbEmployees.length} employee record(s)`,
    );

    // 4. Cashier lacks the Employees permission by default.
    const cashierList = await api("GET", "/employees", {
      cookie: cashierCookie,
    });
    check(
      "Cashier denied Employees access by default",
      cashierList.status === 403,
      `status ${cashierList.status}`,
    );

    // 5. Manager has the Employees permission by default.
    const managerList = await api("GET", "/employees", {
      cookie: managerCookie,
    });
    check(
      "Manager allowed Employees access by default",
      managerList.status === 200,
      `status ${managerList.status}`,
    );

    // 6. Default permission definitions and role grants.
    const permissionList = await api("GET", "/users/permissions", {
      cookie: adminCookie,
    });
    const permissions = Array.isArray(permissionList.json?.permissions)
      ? permissionList.json.permissions
      : [];
    check(
      "All 15 module permissions are seeded",
      permissionList.status === 200 && permissions.length === 15,
      `status ${permissionList.status}, count ${permissions.length}`,
    );

    const roleList = await api("GET", "/users/roles", {
      cookie: adminCookie,
    });
    const roles = Array.isArray(roleList.json?.roles) ? roleList.json.roles : [];
    const byRole = (name: string) =>
      roles.find((role: any) => role.roleName === name)?.permissions ?? [];

    const defaultsOk =
      roleList.status === 200 &&
      byRole("Administrator").length === 15 &&
      byRole("Manager").length === 13 &&
      !byRole("Manager").includes("settings.view") &&
      !byRole("Manager").includes("users.view") &&
      byRole("Cashier").length === 6 &&
      byRole("Cashier").includes("attendance.view") &&
      byRole("Mechanic").length === 4 &&
      !byRole("Mechanic").includes("inventory.view") &&
      !byRole("Mechanic").includes("users.view") &&
      byRole("Storekeeper").length === 4;

    check(
      "Default role permissions match the application defaults",
      defaultsOk,
      `Admin ${byRole("Administrator").length}, Manager ${byRole("Manager").length}, Cashier ${byRole("Cashier").length}, Mechanic ${byRole("Mechanic").length}, Storekeeper ${byRole("Storekeeper").length}`,
    );

    // 7. Individual ALLOW override grants access.
    const allow = await setOverrides(adminCookie, cashier.id, [
      { permissionKey: "employees.view", effect: "ALLOW" },
    ]);
    const cashierAfterAllow = await api("GET", "/employees", {
      cookie: cashierCookie,
    });
    check(
      "Individual ALLOW override grants access",
      allow.status === 200 && cashierAfterAllow.status === 200,
      `update ${allow.status}, employees ${cashierAfterAllow.status}`,
    );

    // 8. Individual DENY override removes role access.
    const deny = await setOverrides(adminCookie, manager.id, [
      { permissionKey: "employees.view", effect: "DENY" },
    ]);
    const managerAfterDeny = await api("GET", "/employees", {
      cookie: managerCookie,
    });
    check(
      "Individual DENY override blocks role access",
      deny.status === 200 && managerAfterDeny.status === 403,
      `update ${deny.status}, employees ${managerAfterDeny.status}`,
    );

    // 9. Administrator ignores DENY overrides (always full access).
    const denyAdmin = await setOverrides(adminCookie, admin.id, [
      { permissionKey: "employees.view", effect: "DENY" },
    ]);
    const adminAfterDeny = await api("GET", "/employees", {
      cookie: adminCookie,
    });
    check(
      "Administrator always has full access",
      denyAdmin.status === 200 && adminAfterDeny.status === 200,
      `update ${denyAdmin.status}, employees ${adminAfterDeny.status}`,
    );

    // 10. Clearing overrides restores role defaults.
    const clearManager = await setOverrides(adminCookie, manager.id, []);
    const managerAfterClear = await api("GET", "/employees", {
      cookie: managerCookie,
    });
    check(
      "Clearing overrides restores role defaults",
      clearManager.status === 200 && managerAfterClear.status === 200,
      `update ${clearManager.status}, employees ${managerAfterClear.status}`,
    );

    // 11. User Management endpoints still work.
    const users = await api("GET", "/users", { cookie: adminCookie });
    check(
      "User Management still works",
      users.status === 200 &&
        users.json?.success === true &&
        Array.isArray(users.json?.users),
      `status ${users.status}, users ${users.json?.users?.length ?? "n/a"}`,
    );

    // 12. Attendance endpoint still works.
    const attendance = await api("GET", "/attendances", {
      cookie: adminCookie,
    });
    check(
      "Attendance API still works",
      attendance.status === 200 && Array.isArray(attendance.json?.data),
      `status ${attendance.status}, records ${attendance.json?.data?.length ?? "n/a"}`,
    );
  } finally {
    // Employees may be auto-created for these temp users by the Employees
    // list endpoint (ensureEmployeesForUsers). Remove them first to satisfy
    // the employees.user_id FK before deleting the users.
    const tempEmployeeIds = (
      await prisma.employees.findMany({
        where: { user_id: { in: tempUserIds } },
        select: { id: true },
      })
    ).map((e) => e.id);

    if (tempEmployeeIds.length > 0) {
      await prisma.attendances.deleteMany({
        where: { employee_id: { in: tempEmployeeIds } },
      });
      await prisma.employees.deleteMany({
        where: { id: { in: tempEmployeeIds } },
      });
    }

    await prisma.user_permission_overrides.deleteMany({
      where: { user_id: { in: tempUserIds } },
    });
    await prisma.sessions.deleteMany({
      where: { user_id: { in: tempUserIds } },
    });
    await prisma.user_roles.deleteMany({
      where: { user_id: { in: tempUserIds } },
    });
    await prisma.users.deleteMany({
      where: { id: { in: tempUserIds } },
    });
    await prisma.login_attempts.deleteMany({
      where: {
        username_or_email: {
          in: [admin.username, manager.username, cashier.username],
        },
      },
    });
  }

  const passed = results.filter((result) => result.pass).length;
  console.log(`\n==== ${passed}/${results.length} checks passed ====`);
  await prisma.$disconnect();
  process.exit(passed === results.length ? 0 : 1);
}

main().catch(async (error) => {
  console.error("TEST ERROR:", error instanceof Error ? error.stack : error);
  await prisma.$disconnect();
  process.exit(1);
});
