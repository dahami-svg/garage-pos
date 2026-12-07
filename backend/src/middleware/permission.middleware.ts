import type { RequestHandler } from "express";
import { prisma } from "../config/prisma";

type AuthUser = {
  id: string;
  roles?: string[];
};

/**
 * Resolves the effective permission for a user, applying individual
 * ALLOW/DENY overrides on top of the permissions granted by their roles.
 * Administrators always have full access.
 */
export async function userHasPermission(
  user: AuthUser,
  permissionKey: string,
): Promise<boolean> {
  const roles = user.roles ?? [];

  if (roles.includes("Administrator")) {
    return true;
  }

  const permission = await prisma.permissions.findUnique({
    where: { permission_key: permissionKey },
    select: { id: true },
  });

  if (!permission) {
    return false;
  }

  const userId = BigInt(user.id);

  const override = await prisma.user_permission_overrides.findFirst({
    where: {
      user_id: userId,
      permission_id: permission.id,
    },
    select: { effect: true },
  });

  // An explicit user override takes precedence over role permissions.
  if (override) {
    return override.effect === "ALLOW";
  }

  const roleGrant = await prisma.role_permissions.findFirst({
    where: {
      permission_id: permission.id,
      roles: {
        user_roles: {
          some: { user_id: userId },
        },
      },
    },
    select: { role_id: true },
  });

  return Boolean(roleGrant);
}

export function requirePermission(permissionKey: string): RequestHandler {
  return async (_req, res, next) => {
    try {
      const authUser = res.locals.authUser as AuthUser | undefined;

      if (!authUser) {
        res.status(401).json({
          success: false,
          message: "Please sign in to continue.",
        });
        return;
      }

      const allowed = await userHasPermission(authUser, permissionKey);

      if (!allowed) {
        res.status(403).json({
          success: false,
          message:
            "Forbidden: You do not have permission to perform this action.",
        });
        return;
      }

      next();
    } catch (error) {
      console.error("Permission middleware error:", error);

      res.status(500).json({
        success: false,
        message: "Permission check could not be completed.",
      });
    }
  };
}

/**
 * Allows access when the user has ANY of the listed permissions.
 * Used where a workflow legitimately spans modules (e.g. cashier/storekeeper
 * participating in repair parts flow) without granting broad extra permissions.
 */
export function requireAnyPermission(permissionKeys: string[]): RequestHandler {
  return async (_req, res, next) => {
    try {
      const authUser = res.locals.authUser as AuthUser | undefined;
      if (!authUser) {
        res.status(401).json({ success: false, message: "Please sign in to continue." });
        return;
      }
      for (const key of permissionKeys) {
        if (await userHasPermission(authUser, key)) {
          next();
          return;
        }
      }
      res.status(403).json({
        success: false,
        message: "Forbidden: You do not have permission to perform this action.",
      });
    } catch (error) {
      console.error("Permission middleware error:", error);
      res.status(500).json({ success: false, message: "Permission check could not be completed." });
    }
  };
}

/**
 * Restricts a route to the Administrator role. Roles are resolved on the
 * server from the session, never from the client. Used for destructive actions
 * that are not represented by a dedicated module permission key.
 */
export const requireAdministrator: RequestHandler = (_req, res, next) => {
  const authUser = res.locals.authUser as AuthUser | undefined;

  if (!authUser) {
    res.status(401).json({
      success: false,
      message: "Please sign in to continue.",
    });
    return;
  }

  if (!(authUser.roles ?? []).includes("Administrator")) {
    res.status(403).json({
      success: false,
      message:
        "Forbidden: You do not have permission to perform this action.",
    });
    return;
  }

  next();
};
