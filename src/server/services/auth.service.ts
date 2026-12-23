
import { createHash, randomBytes } from "node:crypto";
import { db } from "../config/db";

const SESSION_COOKIE_NAME = "chamal_session";
export const sessionCookieOptions = {
  httpOnly: true as const,
  secure: process.env.NODE_ENV === "production" || process.env.VERCEL === "1",
  sameSite: "lax" as const,
  path: "/" as const,
};

export function getSessionCookieName() {
  return SESSION_COOKIE_NAME;
}

export function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(
  userId: bigint,
  rememberMe: boolean,
) {
  const token = randomBytes(32).toString("hex");

  const sessionDuration = rememberMe
    ? 30 * 24 * 60 * 60 * 1000
    : 8 * 60 * 60 * 1000;

  const expiresAt = new Date(Date.now() + sessionDuration);

  await db.sessions.create({
    data: {
      user_id: userId,
      session_token_hash: hashSessionToken(token),
      expires_at: expiresAt,
    },
  });

  return { token, expiresAt };
}

export async function getSessionUser(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const session = await db.sessions.findFirst({
    where: {
      session_token_hash: hashSessionToken(token),
      expires_at: {
        gt: new Date(),
      },
    },
    include: {
      users: {
        include: {
          user_roles: {
            include: {
              roles: {
                include: {
                  role_permissions: {
                    include: {
                      permissions: true,
                    },
                  },
                },
              },
            },
          },
          permission_overrides: {
            include: {
              permissions: true,
            },
          },
        },
      },
    },
  });

  if (!session?.users?.is_active) {
    return null;
  }

  const roles = session.users.user_roles
    .filter((userRole) => userRole.roles)
    .map((userRole) => userRole.roles.role_name);
  const isAdministrator = roles.includes("Administrator");

  const permissionKeys = new Set<string>();
  for (const userRole of session.users.user_roles) {
    if (!userRole.roles) continue;
    for (const rolePermission of userRole.roles.role_permissions) {
      if (rolePermission.permissions) permissionKeys.add(rolePermission.permissions.permission_key);
    }
  }

  // Individual overrides take precedence over role permissions. An
  // Administrator always keeps full access, so DENY overrides are ignored.
  for (const override of session.users.permission_overrides) {
    if (!override.permissions) continue;
    if (override.effect === "ALLOW") {
      permissionKeys.add(override.permissions.permission_key);
    } else if (!isAdministrator) {
      permissionKeys.delete(override.permissions.permission_key);
    }
  }

  return {
    id: session.users.id.toString(),
    userCode: session.users.user_code,
    username: session.users.username,
    email: session.users.email,
    fullName: session.users.full_name,
    roles,
    permissions: Array.from(permissionKeys),
  };
}
