import "dotenv/config";
import { prisma } from "../backend/src/config/prisma";
import {
  PERMISSION_DEFINITIONS,
  ROLE_DEFAULT_PERMISSIONS,
} from "../backend/src/config/permissions";

async function ensurePermissionDefinitions() {
  const permissionIds = new Map<string, bigint>();

  for (const definition of PERMISSION_DEFINITIONS) {
    const permission = await prisma.permissions.upsert({
      where: { permission_key: definition.key },
      update: {
        permission_name: definition.name,
        module_name: definition.module,
        description: definition.description,
      },
      create: {
        permission_key: definition.key,
        permission_name: definition.name,
        module_name: definition.module,
        description: definition.description,
      },
    });

    permissionIds.set(definition.key, permission.id);
  }

  return permissionIds;
}

async function ensureRole(roleName: string) {
  const existing = await prisma.roles.findUnique({
    where: { role_name: roleName },
  });

  if (existing) {
    return existing;
  }

  return prisma.roles.create({
    data: {
      role_name: roleName,
      description: `${roleName} role`,
    },
  });
}

async function grantRolePermission(roleId: bigint, permissionId: bigint) {
  await prisma.role_permissions.upsert({
    where: {
      role_id_permission_id: {
        role_id: roleId,
        permission_id: permissionId,
      },
    },
    update: {},
    create: {
      role_id: roleId,
      permission_id: permissionId,
    },
  });
}

async function seed() {
  const permissionIds = await ensurePermissionDefinitions();

  // Grant the default module permissions for every built-in role.
  for (const [roleName, permissionKeys] of Object.entries(
    ROLE_DEFAULT_PERMISSIONS,
  )) {
    const role = await ensureRole(roleName);

    for (const permissionKey of permissionKeys) {
      const permissionId = permissionIds.get(permissionKey);
      if (permissionId === undefined) {
        console.warn(
          `Skipping unknown permission "${permissionKey}" for ${roleName}.`,
        );
        continue;
      }
      await grantRolePermission(role.id, permissionId);
    }
  }

  // Administrators always receive full access, including any custom
  // permissions that may have been added to the table.
  const administrator = await ensureRole("Administrator");
  const allPermissions = await prisma.permissions.findMany({
    select: { id: true },
  });

  for (const permission of allPermissions) {
    await grantRolePermission(administrator.id, permission.id);
  }

  const [permissionCount, rolePermissionCount, overrideCount] =
    await Promise.all([
      prisma.permissions.count(),
      prisma.role_permissions.count(),
      prisma.user_permission_overrides.count(),
    ]);

  console.log(
    `Permissions seeded: ${permissionCount} definitions, ${rolePermissionCount} role grants. Existing overrides preserved: ${overrideCount}.`,
  );
}

seed()
  .catch((error) => {
    console.error("Permission seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
