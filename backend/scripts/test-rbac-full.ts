/**
 * Full RBAC integration test for all five built-in roles.
 *
 * Verifies:
 *  - unauthenticated requests return 401 and authenticated-but-forbidden 403
 *  - every backend route is protected and never trusts client-supplied roles
 *  - Administrator always has full access (even with DENY overrides)
 *  - individual ALLOW / DENY overrides take precedence and persist across
 *    logout / login
 *  - /auth/me and the login response return effective permissions
 *  - inactive users are rejected
 *  - the frontend navigation permission map hides modules correctly
 *    (Mechanic sees only Dashboard, Customers, Vehicles and Repair Jobs)
 *
 * Creates temporary users/records and removes only those in `finally`.
 */
import { createHash, randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import { prisma } from "../src/config/prisma";
import {
  ATTENDANCE_PERMISSION,
  EMPLOYEE_LIST_PERMISSION,
  ROLE_DEFAULT_PERMISSIONS,
  USER_MANAGEMENT_PERMISSION,
} from "../src/config/permissions";
import { NAV_PERMISSIONS, hasPermission } from "../../src/permissions";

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

function cookiePart(setCookieHeader: string | null): string {
  if (!setCookieHeader) return "";
  return setCookieHeader.split(";")[0]?.trim() ?? "";
}

type TestUser = {
  id: bigint;
  username: string;
  role: string;
  cookie: string;
};

async function ensureRoleUser(
  roleName: string,
): Promise<TestUser> {
  const username = `rbac_full_${roleName.toLowerCase()}`;
  const role = await prisma.roles.findUniqueOrThrow({
    where: { role_name: roleName },
  });

  let user = await prisma.users.findUnique({ where: { username } });
  if (user) {
    await prisma.users.update({
      where: { id: user.id },
      data: {
        password_hash: await hash(TEST_PW, 10),
        is_active: true,
      },
    });
    await prisma.user_roles.deleteMany({ where: { user_id: user.id } });
  } else {
    user = await prisma.users.create({
      data: {
        user_code: `RBACF-${roleName}`,
        username,
        email: null,
        full_name: `RBAC Full ${roleName}`,
        password_hash: await hash(TEST_PW, 10),
        is_active: true,
      },
    });
  }

  await prisma.user_roles.create({
    data: { user_id: user.id, role_id: role.id },
  });
  await prisma.user_permission_overrides.deleteMany({
    where: { user_id: user.id },
  });
  await prisma.sessions.deleteMany({ where: { user_id: user.id } });

  return {
    id: user.id,
    username,
    role: roleName,
    cookie: await sessionCookie(user.id),
  };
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
  opts: { cookie?: string; body?: unknown } = {},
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
    /* no JSON body */
  }

  return { status: res.status, json, setCookie: res.headers.get("set-cookie") };
}

async function setOverrides(
  adminCookie: string,
  userId: bigint,
  overrides: Array<{ permissionKey: string; effect: "ALLOW" | "DENY" }>,
) {
  return api("PUT", `/users/${userId.toString()}/permissions`, {
    cookie: adminCookie,
    body: { overrides },
  });
}

function visiblePages(permissions: string[], roles: string[]) {
  return Object.keys(NAV_PERMISSIONS).filter((label) =>
    hasPermission(permissions, NAV_PERMISSIONS[label], roles),
  );
}

async function main() {
  const users = {
    Administrator: await ensureRoleUser("Administrator"),
    Manager: await ensureRoleUser("Manager"),
    Cashier: await ensureRoleUser("Cashier"),
    Mechanic: await ensureRoleUser("Mechanic"),
    Storekeeper: await ensureRoleUser("Storekeeper"),
  } as Record<string, TestUser>;

  const roleNames = [
    "Administrator",
    "Manager",
    "Cashier",
    "Mechanic",
    "Storekeeper",
  ];

  // Temporary attendance record for delete tests.
  const employeeCode = "RBAC-FULL-EMP";
  const attendanceCode = "ATT-RBAC-FULL";
  let tempEmployeeId: bigint | null = null;
  let tempAttendanceId: bigint | null = null;
  let createdUserId: bigint | null = null;

  try {
    // Remove leftovers from an interrupted previous run of this test.
    const stale = await prisma.users.findUnique({
      where: { username: "rbac_full_created" },
    });
    if (stale) {
      await prisma.user_permission_overrides.deleteMany({
        where: { user_id: stale.id },
      });
      await prisma.sessions.deleteMany({ where: { user_id: stale.id } });
      await prisma.user_roles.deleteMany({ where: { user_id: stale.id } });
      await prisma.audit_logs.deleteMany({ where: { user_id: stale.id } });
      await prisma.users.delete({ where: { id: stale.id } });
    }

    // ---------------------------------------------------------------
    // 1. Unauthenticated requests are rejected with 401.
    // ---------------------------------------------------------------
    const unauth: Array<[string, string]> = [
      ["GET", "/users"],
      ["GET", "/users/roles"],
      ["GET", "/users/permissions"],
      ["GET", "/employees"],
      ["GET", "/attendances"],
      ["GET", "/customers"],
      ["GET", "/repair-jobs"],
      ["GET", "/auth/me"],
    ];
    const unauthResults = await Promise.all(
      unauth.map(async ([method, path]) => ({
        path,
        status: (await api(method, path)).status,
      })),
    );
    check(
      "Unauthenticated requests return 401",
      unauthResults.every((result) => result.status === 401),
      unauthResults.map((r) => `${r.path}=${r.status}`).join(", "),
    );

    // ---------------------------------------------------------------
    // 2. /auth/me returns the effective permissions for each role.
    // ---------------------------------------------------------------
    const meByRole: Record<string, any> = {};
    for (const role of roleNames) {
      const me = await api("GET", "/auth/me", { cookie: users[role].cookie });
      meByRole[role] = me.json?.user;
    }

    const expectedCounts = Object.fromEntries(
      roleNames.map((role) => [role, ROLE_DEFAULT_PERMISSIONS[role].length]),
    );

    check(
      "/auth/me returns roles and effective permissions for every role",
      roleNames.every((role) => {
        const me = meByRole[role];
        return (
          me &&
          Array.isArray(me.roles) &&
          me.roles.includes(role) &&
          Array.isArray(me.permissions) &&
          me.permissions.length === expectedCounts[role]
        );
      }),
      roleNames
        .map(
          (role) =>
            `${role}=${meByRole[role]?.permissions?.length ?? "n/a"}/${expectedCounts[role]}`,
        )
        .join(", "),
    );

    check(
      "Mechanic effective permissions exclude admin/financial modules",
      ["users.view", "settings.view", "expenses.view", "reports.view", "sales.view", "payments.view", "inventory.view", "employees.view", "attendance.view"].every(
        (key) => !meByRole.Mechanic.permissions.includes(key),
      ),
      meByRole.Mechanic.permissions.join(", "),
    );

    // ---------------------------------------------------------------
    // 3. Backend route matrix for all five roles.
    // ---------------------------------------------------------------
    const getMatrix: Array<{
      path: string;
      expected: Record<string, number>;
    }> = [
      {
        path: "/users",
        expected: {
          Administrator: 200,
          Manager: 403,
          Cashier: 403,
          Mechanic: 403,
          Storekeeper: 403,
        },
      },
      {
        path: "/users/roles",
        expected: {
          Administrator: 200,
          Manager: 403,
          Cashier: 403,
          Mechanic: 403,
          Storekeeper: 403,
        },
      },
      {
        path: "/users/permissions",
        expected: {
          Administrator: 200,
          Manager: 403,
          Cashier: 403,
          Mechanic: 403,
          Storekeeper: 403,
        },
      },
      {
        path: "/employees",
        expected: {
          Administrator: 200,
          Manager: 200,
          Cashier: 403,
          Mechanic: 403,
          Storekeeper: 403,
        },
      },
      {
        path: "/attendances",
        expected: {
          Administrator: 200,
          Manager: 200,
          Cashier: 200,
          Mechanic: 403,
          Storekeeper: 403,
        },
      },
    ];

    for (const { path, expected } of getMatrix) {
      const observed: Record<string, number> = {};
      for (const role of roleNames) {
        observed[role] = (
          await api("GET", path, { cookie: users[role].cookie })
        ).status;
      }
      const pass = roleNames.every((role) => observed[role] === expected[role]);
      check(
        `GET ${path} enforces permissions for all five roles`,
        pass,
        roleNames.map((role) => `${role}=${observed[role]}`).join(", "),
      );
    }

    const postAttendanceExpected: Record<string, number> = {
      Administrator: 400,
      Manager: 400,
      Cashier: 400,
      Mechanic: 403,
      Storekeeper: 403,
    };
    const postAttendance: Record<string, number> = {};
    for (const role of roleNames) {
      postAttendance[role] = (
        await api("POST", "/attendances", {
          cookie: users[role].cookie,
          body: {},
        })
      ).status;
    }
    check(
      "POST /attendances is permission-protected",
      roleNames.every(
        (role) => postAttendance[role] === postAttendanceExpected[role],
      ),
      roleNames.map((role) => `${role}=${postAttendance[role]}`).join(", "),
    );

    const patchAttendance: Record<string, number> = {};
    for (const role of roleNames) {
      patchAttendance[role] = (
        await api("PATCH", "/attendances/999999999", {
          cookie: users[role].cookie,
          body: { time_out: "17:00" },
        })
      ).status;
    }
    check(
      "PATCH /attendances is permission-protected",
      patchAttendance.Administrator === 404 &&
        patchAttendance.Manager === 404 &&
        patchAttendance.Cashier === 404 &&
        patchAttendance.Mechanic === 403 &&
        patchAttendance.Storekeeper === 403,
      roleNames.map((role) => `${role}=${patchAttendance[role]}`).join(", "),
    );

    // ---------------------------------------------------------------
    // 3b. Customer and repair-job routes enforce module permissions.
    // ---------------------------------------------------------------
    const customerReadExpected: Record<string, number> = {
      Administrator: 200,
      Manager: 200,
      Cashier: 200,
      Mechanic: 200,
      Storekeeper: 403,
    };
    const repairReadExpected: Record<string, number> = {
      Administrator: 200,
      Manager: 200,
      Cashier: 403,
      Mechanic: 200,
      Storekeeper: 403,
    };

    for (const { path, expected } of [
      { path: "/customers", expected: customerReadExpected },
      { path: "/repair-jobs", expected: repairReadExpected },
      { path: "/repair-jobs/options", expected: repairReadExpected },
    ]) {
      const observed: Record<string, number> = {};
      for (const role of roleNames) {
        observed[role] = (
          await api("GET", path, { cookie: users[role].cookie })
        ).status;
      }
      check(
        `GET ${path} enforces permissions for all five roles`,
        roleNames.every((role) => observed[role] === expected[role]),
        roleNames.map((role) => `${role}=${observed[role]}`).join(", "),
      );
    }

    const customerWriteExpected: Record<string, number> = {
      Administrator: 400,
      Manager: 400,
      Cashier: 400,
      Mechanic: 400,
      Storekeeper: 403,
    };
    const repairWriteExpected: Record<string, number> = {
      Administrator: 400,
      Manager: 400,
      Cashier: 403,
      Mechanic: 400,
      Storekeeper: 403,
    };

    for (const { method, path, body, expected } of [
      {
        method: "POST",
        path: "/customers",
        body: {},
        expected: customerWriteExpected,
      },
      {
        method: "POST",
        path: "/repair-jobs",
        body: {},
        expected: repairWriteExpected,
      },
    ]) {
      const observed: Record<string, number> = {};
      for (const role of roleNames) {
        observed[role] = (
          await api(method, path, { cookie: users[role].cookie, body })
        ).status;
      }
      check(
        `${method} ${path} enforces permissions for all five roles`,
        roleNames.every((role) => observed[role] === expected[role]),
        roleNames.map((role) => `${role}=${observed[role]}`).join(", "),
      );
    }

    const customerPatchExpected: Record<string, number> = {
      Administrator: 404,
      Manager: 404,
      Cashier: 404,
      Mechanic: 404,
      Storekeeper: 403,
    };
    const repairPatchExpected: Record<string, number> = {
      Administrator: 404,
      Manager: 404,
      Cashier: 403,
      Mechanic: 404,
      Storekeeper: 403,
    };

    for (const { path, body, expected } of [
      {
        path: "/customers/999999999",
        body: {},
        expected: customerPatchExpected,
      },
      {
        path: "/repair-jobs/999999999/status",
        body: { status: "In Progress" },
        expected: repairPatchExpected,
      },
    ]) {
      const observed: Record<string, number> = {};
      for (const role of roleNames) {
        observed[role] = (
          await api("PATCH", path, { cookie: users[role].cookie, body })
        ).status;
      }
      check(
        `PATCH ${path} enforces permissions for all five roles`,
        roleNames.every((role) => observed[role] === expected[role]),
        roleNames.map((role) => `${role}=${observed[role]}`).join(", "),
      );
    }

    const deleteExpected: Record<string, number> = {
      Administrator: 404,
      Manager: 404,
      Cashier: 403,
      Mechanic: 403,
      Storekeeper: 403,
    };

    for (const path of ["/customers/999999999", "/repair-jobs/999999999"]) {
      const observed: Record<string, number> = {};
      for (const role of roleNames) {
        observed[role] = (
          await api("DELETE", path, { cookie: users[role].cookie })
        ).status;
      }
      check(
        `DELETE ${path} enforces permissions for all five roles`,
        roleNames.every((role) => observed[role] === deleteExpected[role]),
        roleNames.map((role) => `${role}=${observed[role]}`).join(", "),
      );
    }

    // A Mechanic cannot escalate by injecting roles/permissions into the
    // query string or request body. Authorization is resolved from the
    // session/DB only.
    const spoofedQuery = await api(
      "GET",
      "/users?role=Administrator&roles=Administrator&permissions=users.view",
      { cookie: users.Mechanic.cookie },
    );
    const spoofedBody = await api("POST", "/users", {
      cookie: users.Mechanic.cookie,
      body: {
        fullName: "Spoof Admin",
        username: "spoof_admin_rbac",
        password: TEST_PW,
        role: "Administrator",
      },
    });
    check(
      "Client-supplied roles/permissions cannot escalate access",
      spoofedQuery.status === 403 && spoofedBody.status === 403,
      `query ${spoofedQuery.status}, body ${spoofedBody.status}`,
    );

    // ---------------------------------------------------------------
    // 4. Admin can create a user; everyone else is forbidden.
    // ---------------------------------------------------------------
    const createBody = {
      fullName: "RBAC Full Created",
      username: "rbac_full_created",
      password: TEST_PW,
      role: "Cashier",
      status: "Active",
    };
    const adminCreate = await api("POST", "/users", {
      cookie: users.Administrator.cookie,
      body: createBody,
    });
    if (adminCreate.status === 201 && adminCreate.json?.user?.id) {
      createdUserId = BigInt(adminCreate.json.user.id);
    }
    check(
      "Administrator can create users",
      adminCreate.status === 201 && createdUserId !== null,
      `status ${adminCreate.status}, id ${adminCreate.json?.user?.id ?? "n/a"}`,
    );

    const nonAdminCreate: Record<string, number> = {};
    for (const role of roleNames.filter((r) => r !== "Administrator")) {
      nonAdminCreate[role] = (
        await api("POST", "/users", {
          cookie: users[role].cookie,
          body: createBody,
        })
      ).status;
    }
    check(
      "Non-administrators cannot create users",
      Object.values(nonAdminCreate).every((status) => status === 403),
      Object.entries(nonAdminCreate)
        .map(([role, status]) => `${role}=${status}`)
        .join(", "),
    );

    if (createdUserId !== null) {
      const reset = await api(
        "POST",
        `/users/${createdUserId.toString()}/reset-password`,
        {
          cookie: users.Administrator.cookie,
          body: { newPassword: "NewPass!12345" },
        },
      );
      check(
        "Administrator can reset a user password",
        reset.status === 200,
        `status ${reset.status}`,
      );

      const nonAdminReset = await api(
        "POST",
        `/users/${createdUserId.toString()}/reset-password`,
        {
          cookie: users.Mechanic.cookie,
          body: { newPassword: "NewPass!12345" },
        },
      );
      check(
        "Mechanic cannot reset user passwords",
        nonAdminReset.status === 403,
        `status ${nonAdminReset.status}`,
      );
    }

    // ---------------------------------------------------------------
    // 5. Attendance delete: Administrator only.
    // ---------------------------------------------------------------
    const existingEmployee = await prisma.employees.findUnique({
      where: { employee_code: employeeCode },
    });
    if (existingEmployee) {
      await prisma.attendances.deleteMany({
        where: { employee_id: existingEmployee.id },
      });
      await prisma.employees.delete({ where: { id: existingEmployee.id } });
    }

    const tempEmployee = await prisma.employees.create({
      data: {
        employee_code: employeeCode,
        full_name: "RBAC Full Test Employee",
        position: "Mechanic",
        is_active: true,
        user_id: null,
      },
    });
    tempEmployeeId = tempEmployee.id;

    const tempAttendance = await prisma.attendances.create({
      data: {
        attendance_code: attendanceCode,
        employee_id: tempEmployee.id,
        employee_name: tempEmployee.full_name,
        attendance_date: new Date("2030-01-15T00:00:00.000Z"),
        time_in: new Date("2030-01-15T08:00:00.000Z"),
        created_by: users.Administrator.id,
      },
    });
    tempAttendanceId = tempAttendance.id;

    const deleteStatus: Record<string, number> = {};
    for (const role of ["Cashier", "Manager", "Mechanic", "Storekeeper"]) {
      deleteStatus[role] = (
        await api("DELETE", `/attendances/${tempAttendance.id.toString()}`, {
          cookie: users[role].cookie,
        })
      ).status;
    }
    check(
      "Attendance delete stays Administrator-only",
      Object.values(deleteStatus).every((status) => status === 403),
      Object.entries(deleteStatus)
        .map(([role, status]) => `${role}=${status}`)
        .join(", "),
    );

    const adminDelete = await api(
      "DELETE",
      `/attendances/${tempAttendance.id.toString()}`,
      { cookie: users.Administrator.cookie },
    );
    const stillExists = await prisma.attendances.findUnique({
      where: { id: tempAttendance.id },
    });
    tempAttendanceId = null;
    check(
      "Administrator can delete attendance records",
      adminDelete.status === 200 && stillExists === null,
      `status ${adminDelete.status}, record ${stillExists ? "present" : "deleted"}`,
    );

    // ---------------------------------------------------------------
    // 6. Individual ALLOW / DENY overrides take precedence.
    // ---------------------------------------------------------------
    const allowMechanic = await setOverrides(
      users.Administrator.cookie,
      users.Mechanic.id,
      [{ permissionKey: USER_MANAGEMENT_PERMISSION, effect: "ALLOW" }],
    );
    const mechanicAfterAllow = await api("GET", "/users", {
      cookie: users.Mechanic.cookie,
    });
    const meAfterAllow = await api("GET", "/auth/me", {
      cookie: users.Mechanic.cookie,
    });
    check(
      "Individual ALLOW override grants module access",
      allowMechanic.status === 200 &&
        mechanicAfterAllow.status === 200 &&
        meAfterAllow.json?.user?.permissions?.includes(USER_MANAGEMENT_PERMISSION),
      `update ${allowMechanic.status}, users ${mechanicAfterAllow.status}, /me includes ${meAfterAllow.json?.user?.permissions?.includes(USER_MANAGEMENT_PERMISSION)}`,
    );

    const denyMechanic = await setOverrides(
      users.Administrator.cookie,
      users.Mechanic.id,
      [{ permissionKey: USER_MANAGEMENT_PERMISSION, effect: "DENY" }],
    );
    const mechanicAfterDeny = await api("GET", "/users", {
      cookie: users.Mechanic.cookie,
    });
    check(
      "Individual DENY override revokes access",
      denyMechanic.status === 200 && mechanicAfterDeny.status === 403,
      `update ${denyMechanic.status}, users ${mechanicAfterDeny.status}`,
    );

    await setOverrides(users.Administrator.cookie, users.Mechanic.id, []);
    const mechanicAfterClear = await api("GET", "/users", {
      cookie: users.Mechanic.cookie,
    });
    check(
      "Clearing overrides restores role defaults",
      mechanicAfterClear.status === 403,
      `users ${mechanicAfterClear.status}`,
    );

    const denyCashier = await setOverrides(
      users.Administrator.cookie,
      users.Cashier.id,
      [{ permissionKey: ATTENDANCE_PERMISSION, effect: "DENY" }],
    );
    const cashierAfterDeny = await api("GET", "/attendances", {
      cookie: users.Cashier.cookie,
    });
    check(
      "DENY override beats a role-granted permission",
      denyCashier.status === 200 && cashierAfterDeny.status === 403,
      `update ${denyCashier.status}, attendances ${cashierAfterDeny.status}`,
    );

    const denyAdmin = await setOverrides(
      users.Administrator.cookie,
      users.Administrator.id,
      [{ permissionKey: USER_MANAGEMENT_PERMISSION, effect: "DENY" }],
    );
    const adminAfterDeny = await api("GET", "/users", {
      cookie: users.Administrator.cookie,
    });
    check(
      "Administrator cannot be locked out by overrides",
      denyAdmin.status === 200 && adminAfterDeny.status === 200,
      `update ${denyAdmin.status}, users ${adminAfterDeny.status}`,
    );
    await setOverrides(users.Administrator.cookie, users.Administrator.id, []);

    // ---------------------------------------------------------------
    // 7. Overrides persist across logout/login.
    // ---------------------------------------------------------------
    const cashierLogin = await api("POST", "/auth/login", {
      body: { username: users.Cashier.username, password: TEST_PW },
    });
    const cashierLoginCookie = cookiePart(cashierLogin.setCookie);
    const cashierLoginPermissions: string[] =
      cashierLogin.json?.user?.permissions ?? [];
    check(
      "Login response returns effective permissions",
      cashierLogin.status === 200 &&
        cashierLoginCookie.startsWith(`${COOKIE}=`) &&
        cashierLoginPermissions.includes("sales.view") &&
        !cashierLoginPermissions.includes(ATTENDANCE_PERMISSION),
      `status ${cashierLogin.status}, permissions ${cashierLoginPermissions.length
        .toString()
        .concat(` (attendance ${cashierLoginPermissions.includes(ATTENDANCE_PERMISSION) ? "present" : "absent"})`)}`,
    );

    const meBeforeLogout = await api("GET", "/auth/me", {
      cookie: cashierLoginCookie,
    });
    const logout = await api("POST", "/auth/logout", {
      cookie: cashierLoginCookie,
    });
    const meAfterLogout = await api("GET", "/auth/me", {
      cookie: cashierLoginCookie,
    });
    check(
      "Logout invalidates the existing session",
      meBeforeLogout.status === 200 &&
        logout.status === 200 &&
        meAfterLogout.status === 401,
      `/me before ${meBeforeLogout.status}, logout ${logout.status}, /me after ${meAfterLogout.status}`,
    );

    const cashierRelogin = await api("POST", "/auth/login", {
      body: { username: users.Cashier.username, password: TEST_PW },
    });
    const cashierReloginCookie = cookiePart(cashierRelogin.setCookie);
    const meAfterRelogin = await api("GET", "/auth/me", {
      cookie: cashierReloginCookie,
    });
    check(
      "DENY override persists across logout/login",
      cashierRelogin.status === 200 &&
        meAfterRelogin.status === 200 &&
        !meAfterRelogin.json?.user?.permissions?.includes(ATTENDANCE_PERMISSION),
      `relogin ${cashierRelogin.status}, /me ${meAfterRelogin.status}, attendance ${meAfterRelogin.json?.user?.permissions?.includes(ATTENDANCE_PERMISSION) ? "present" : "absent"}`,
    );
    await setOverrides(users.Administrator.cookie, users.Cashier.id, []);

    // ---------------------------------------------------------------
    // 8. Inactive users are rejected.
    // ---------------------------------------------------------------
    await prisma.users.update({
      where: { id: users.Mechanic.id },
      data: { is_active: false },
    });
    const inactiveMe = await api("GET", "/auth/me", {
      cookie: users.Mechanic.cookie,
    });
    const inactiveLogin = await api("POST", "/auth/login", {
      body: { username: users.Mechanic.username, password: TEST_PW },
    });
    await prisma.users.update({
      where: { id: users.Mechanic.id },
      data: { is_active: true },
    });
    check(
      "Inactive users cannot use a session or log in",
      inactiveMe.status === 401 && inactiveLogin.status === 401,
      `/me ${inactiveMe.status}, login ${inactiveLogin.status}`,
    );

    // ---------------------------------------------------------------
    // 9. Frontend navigation is driven by effective permissions.
    // ---------------------------------------------------------------
    const mechanicMe = await api("GET", "/auth/me", {
      cookie: users.Mechanic.cookie,
    });
    const mechanicPages = visiblePages(
      mechanicMe.json?.user?.permissions ?? [],
      mechanicMe.json?.user?.roles ?? [],
    );
    const expectedMechanicPages = [
      "Dashboard",
      "Customers",
      "Vehicles",
      "Repair Jobs",
    ];
    check(
      "Mechanic sidebar shows only allowed modules",
      JSON.stringify([...mechanicPages].sort()) ===
        JSON.stringify([...expectedMechanicPages].sort()),
      mechanicPages.join(", "),
    );

    const sensitivePages = [
      "Users",
      "Settings",
      "Inventory",
      "Suppliers",
      "Purchases",
      "Sales & Invoices",
      "Payments",
      "Expenses",
      "Reports",
      "Employee Management",
      "Employee Attendance",
      "Monthly Attendance Report",
    ];
    check(
      "Mechanic navigation hides all admin functions",
      sensitivePages.every(
        (label) =>
          !hasPermission(
            mechanicMe.json?.user?.permissions ?? [],
            NAV_PERMISSIONS[label],
            mechanicMe.json?.user?.roles ?? [],
          ),
      ),
      `blocked ${sensitivePages.length} module(s)`,
    );

    const adminMe = await api("GET", "/auth/me", {
      cookie: users.Administrator.cookie,
    });
    const adminPages = visiblePages(
      adminMe.json?.user?.permissions ?? [],
      adminMe.json?.user?.roles ?? [],
    );
    check(
      "Administrator sees every sidebar module",
      adminPages.length === Object.keys(NAV_PERMISSIONS).length,
      `${adminPages.length}/${Object.keys(NAV_PERMISSIONS).length}`,
    );

    const managerMe = await api("GET", "/auth/me", {
      cookie: users.Manager.cookie,
    });
    const managerPages = visiblePages(
      managerMe.json?.user?.permissions ?? [],
      managerMe.json?.user?.roles ?? [],
    );
    check(
      "Manager cannot see Users or Settings",
      !managerPages.includes("Users") &&
        !managerPages.includes("Settings") &&
        managerPages.includes("Employee Management"),
      managerPages.join(", "),
    );

    const cashierMe = await api("GET", "/auth/me", {
      cookie: users.Cashier.cookie,
    });
    const cashierPages = visiblePages(
      cashierMe.json?.user?.permissions ?? [],
      cashierMe.json?.user?.roles ?? [],
    );
    check(
      "Cashier sees only operational modules",
      JSON.stringify([...cashierPages].sort()) ===
        JSON.stringify(
          [
            "Dashboard",
            "Customers",
            "Vehicles",
            "Sales & Invoices",
            "Payments",
            "Employee Attendance",
          ].sort(),
        ),
      cashierPages.join(", "),
    );

    const storekeeperPages = visiblePages(
      (await api("GET", "/auth/me", { cookie: users.Storekeeper.cookie })).json
        ?.user?.permissions ?? [],
      ["Storekeeper"],
    );
    check(
      "Storekeeper sees only stock/purchasing modules",
      JSON.stringify([...storekeeperPages].sort()) ===
        JSON.stringify(
          ["Dashboard", "Inventory", "Purchases", "Reports"].sort(),
        ),
      storekeeperPages.join(", "),
    );

    // The same permission map is used by the Employee Management guard.
    check(
      "Permission keys used by backend routes exist in the frontend map",
      [USER_MANAGEMENT_PERMISSION, EMPLOYEE_LIST_PERMISSION, ATTENDANCE_PERMISSION].every(
        (key) => Object.values(NAV_PERMISSIONS).includes(key),
      ),
      `${USER_MANAGEMENT_PERMISSION}, ${EMPLOYEE_LIST_PERMISSION}, ${ATTENDANCE_PERMISSION}`,
    );
  } finally {
    const testUserIds = Object.values(users).map((user) => user.id);

    if (tempAttendanceId !== null) {
      await prisma.attendances.deleteMany({ where: { id: tempAttendanceId } });
    }
    if (tempEmployeeId !== null) {
      await prisma.attendances.deleteMany({
        where: { employee_id: tempEmployeeId },
      });
      await prisma.employees.deleteMany({ where: { id: tempEmployeeId } });
    }

    await prisma.user_permission_overrides.deleteMany({
      where: { user_id: { in: testUserIds } },
    });
    await prisma.sessions.deleteMany({
      where: { user_id: { in: testUserIds } },
    });
    await prisma.user_roles.deleteMany({
      where: { user_id: { in: testUserIds } },
    });
    // Attendance deletions above write audit log rows that reference the
    // administrator account (onDelete: Restrict), so remove those first.
    await prisma.audit_logs.deleteMany({
      where: { user_id: { in: testUserIds } },
    });
    if (createdUserId !== null) {
      await prisma.user_permission_overrides.deleteMany({
        where: { user_id: createdUserId },
      });
      await prisma.sessions.deleteMany({ where: { user_id: createdUserId } });
      await prisma.user_roles.deleteMany({ where: { user_id: createdUserId } });
      await prisma.audit_logs.deleteMany({ where: { user_id: createdUserId } });
      await prisma.users.deleteMany({ where: { id: createdUserId } });
    }
    await prisma.users.deleteMany({ where: { id: { in: testUserIds } } });

    await prisma.login_attempts.deleteMany({
      where: {
        username_or_email: {
          in: [
            ...Object.values(users).map((user) => user.username),
            "rbac_full_created",
          ],
        },
      },
    });
  }

  const passed = results.filter((result) => result.pass).length;
  console.log(`\n==== ${passed}/${results.length} RBAC checks passed ====`);
  await prisma.$disconnect();
  process.exit(passed === results.length ? 0 : 1);
}

main().catch(async (error) => {
  console.error("TEST ERROR:", error instanceof Error ? error.stack : error);
  await prisma.$disconnect();
  process.exit(1);
});
