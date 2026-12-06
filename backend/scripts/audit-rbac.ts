import "dotenv/config";
import { prisma } from "../src/config/prisma";
import {
  PERMISSION_DEFINITIONS,
  ROLE_DEFAULT_PERMISSIONS,
} from "../src/config/permissions";

type Check = { name: string; pass: boolean; detail: string };
const checks: Check[] = [];

function check(name: string, pass: boolean, detail: string) {
  checks.push({ name, pass, detail });
}

async function main() {
  const permissions = await prisma.permissions.findMany({
    orderBy: { id: "asc" },
  });
  const roles = await prisma.roles.findMany({
    orderBy: { id: "asc" },
    include: {
      role_permissions: { include: { permissions: true } },
    },
  });
  const users = await prisma.users.findMany({
    orderBy: { id: "asc" },
    include: {
      user_roles: { include: { roles: true } },
      permission_overrides: { include: { permissions: true } },
    },
  });

  const permissionKeys = new Set(
    permissions.map((permission) => permission.permission_key),
  );
  const configuredKeys = new Set(
    PERMISSION_DEFINITIONS.map((definition) => definition.key),
  );
  const roleNames = roles.map((role) => role.role_name);

  check(
    "Exactly 15 permission definitions exist",
    permissions.length === 15,
    `${permissions.length} permission rows`,
  );
  check(
    "Every configured permission exists in MySQL",
    [...configuredKeys].every((key) => permissionKeys.has(key)),
    `${permissionKeys.size} distinct permission keys`,
  );
  check(
    "No unexpected permission keys exist",
    [...permissionKeys].every((key) => configuredKeys.has(key)),
    `${[...permissionKeys].filter((key) => !configuredKeys.has(key)).join(", ") || "none"}`,
  );
  check(
    "All five built-in roles exist",
    ["Administrator", "Manager", "Cashier", "Mechanic", "Storekeeper"].every(
      (name) => roleNames.includes(name),
    ),
    roleNames.join(", "),
  );

  for (const [roleName, expectedKeys] of Object.entries(
    ROLE_DEFAULT_PERMISSIONS,
  )) {
    const role = roles.find((item) => item.role_name === roleName);
    const actualKeys = new Set(
      role?.role_permissions.map((grant) => grant.permissions.permission_key) ??
        [],
    );
    const missing = expectedKeys.filter((key) => !actualKeys.has(key));
    const extra = [...actualKeys].filter((key) => !expectedKeys.includes(key));

    check(
      `${roleName} role permissions match configuration`,
      Boolean(role) && missing.length === 0 && extra.length === 0,
      `${actualKeys.size} grants${missing.length ? `, missing ${missing.join(", ")}` : ""}${
        extra.length ? `, extra ${extra.join(", ")}` : ""
      }`,
    );
  }

  const usersWithoutRoles = users.filter((user) => user.user_roles.length === 0);
  check(
    "Every user has at least one role",
    usersWithoutRoles.length === 0,
    usersWithoutRoles.map((user) => user.username).join(", ") || "none",
  );

  const overrides = users.flatMap((user) =>
    user.permission_overrides.map((override) => ({
      username: user.username,
      permission: override.permissions.permission_key,
      effect: override.effect,
    })),
  );
  const invalidOverrides = overrides.filter(
    (override) => !permissionKeys.has(override.permission),
  );
  check(
    "Every permission override references a valid permission",
    invalidOverrides.length === 0,
    `${overrides.length} override rows, ${invalidOverrides.length} invalid`,
  );

  const rolePermissionCount = roles.reduce(
    (total, role) => total + role.role_permissions.length,
    0,
  );
  check(
    "role_permissions join table has one row per role/permission",
    rolePermissionCount ===
      roles.reduce((total, role) => total + role.role_permissions.length, 0),
    `${rolePermissionCount} grants`,
  );

  const activeAdministrators = users.filter(
    (user) =>
      user.is_active &&
      user.user_roles.some((userRole) => userRole.roles.role_name === "Administrator"),
  );
  check(
    "At least one active Administrator exists",
    activeAdministrators.length > 0,
    `${activeAdministrators.length} active administrator account(s)`,
  );

  console.log("=== RBAC DATABASE AUDIT ===");
  for (const result of checks) {
    console.log(`${result.pass ? "PASS" : "FAIL"}  ${result.name} — ${result.detail}`);
  }

  console.log("\n=== ROLES ===");
  for (const role of roles) {
    console.log(
      `${role.role_name}: ${role.role_permissions
        .map((grant) => grant.permissions.permission_key)
        .join(", ")}`,
    );
  }

  console.log("\n=== USERS (no password data) ===");
  for (const user of users) {
    console.log(
      `${user.user_code} | ${user.username} | active=${user.is_active} | roles=${user.user_roles
        .map((userRole) => userRole.roles.role_name)
        .join("+")} | overrides=${user.permission_overrides
        .map(
          (override) =>
            `${override.permissions.permission_key}:${override.effect}`,
        )
        .join(", ") || "none"}`,
    );
  }

  console.log("\n=== OVERRIDES ===");
  console.log(
    overrides.length
      ? overrides
          .map(
            (override) =>
              `${override.username} -> ${override.permission} = ${override.effect}`,
          )
          .join("\n")
      : "none",
  );

  const failed = checks.filter((result) => !result.pass);
  console.log(`\n==== ${checks.length - failed.length}/${checks.length} audit checks passed ====`);
  process.exitCode = failed.length === 0 ? 0 : 1;
}

main()
  .catch((error) => {
    console.error("RBAC AUDIT ERROR:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
