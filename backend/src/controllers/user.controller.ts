import type { RequestHandler } from "express";
import { hash } from "bcryptjs";
import { prisma } from "../config/prisma";
import { displayDate, displayDateTime, parseId } from "../utils/http";

class UserValidationError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "UserValidationError";
    this.status = status;
  }
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}

/**
 * Generates the next sequential user code (e.g. USR-0004) without colliding
 * with any existing code. Codes are never reused.
 */
async function generateUserCode(tx: any): Promise<string> {
  const rows: Array<{ user_code: string }> = await tx.users.findMany({
    where: { user_code: { startsWith: "USR-" } },
    select: { user_code: true },
  });

  let highest = 0;
  for (const row of rows) {
    const suffix = Number(row.user_code.slice("USR-".length));
    if (Number.isInteger(suffix) && suffix > highest) {
      highest = suffix;
    }
  }

  let next = highest + 1;
  while (true) {
    const candidate = `USR-${String(next).padStart(4, "0")}`;
    const existing = await tx.users.findUnique({
      where: { user_code: candidate },
      select: { id: true },
    });
    if (!existing) {
      return candidate;
    }
    next += 1;
  }
}

export const getUsers: RequestHandler = async (req, res) => {
  try {
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const role = typeof req.query.role === "string" ? req.query.role.trim() : "All Roles";
    const status = typeof req.query.status === "string" ? req.query.status.trim() : "All Statuses";

    const where: any = {};
    if (search) {
      where.OR = [
        { full_name: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } },
        { username: { contains: search } },
        { user_code: { contains: search } },
      ];
    }
    if (status !== "All Statuses") {
      where.is_active = status === "Active";
    }
    if (role !== "All Roles") {
      where.user_roles = {
        some: {
          roles: {
            role_name: role,
          },
        },
      };
    }

    const users = await prisma.users.findMany({
      where,
      include: {
        user_roles: {
          include: {
            roles: true,
          },
        },
        permission_overrides: {
          include: {
            permissions: true,
          },
        },
      },
      orderBy: { created_at: "desc" },
    });

    const formatted = users.map((u) => {
      const primaryRole = u.user_roles[0]?.roles?.role_name || "Cashier";
      const initials = u.full_name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0] || "")
        .join("")
        .toUpperCase();

      return {
        id: u.id.toString(),
        userCode: u.user_code,
        name: u.full_name,
        initials: initials || "U",
        email: u.email || "",
        phone: u.phone || "",
        username: u.username,
        role: primaryRole,
        roles: u.user_roles.map((ur) => ur.roles.role_name),
        status: u.is_active ? "Active" : "Inactive",
        lastLogin: displayDateTime(u.last_login_at) || "Never",
        joined: displayDate(u.created_at),
        color: "#2563eb",
      };
    });

    res.status(200).json({ success: true, users: formatted });
  } catch (error) {
    console.error("Get users error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch users." });
  }
};

export const getUserById: RequestHandler = async (req, res) => {
  try {
    const id = BigInt(String(req.params.id));
    const u = await prisma.users.findUnique({
      where: { id },
      include: {
        user_roles: {
          include: {
            roles: true,
          },
        },
        permission_overrides: {
          include: {
            permissions: true,
          },
        },
      },
    });

    if (!u) {
      res.status(404).json({ success: false, message: "User not found." });
      return;
    }

    const primaryRole = u.user_roles[0]?.roles?.role_name || "Cashier";
    const initials = u.full_name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0] || "")
      .join("")
      .toUpperCase();

    res.status(200).json({
      success: true,
      user: {
        id: u.id.toString(),
        userCode: u.user_code,
        name: u.full_name,
        initials: initials || "U",
        email: u.email || "",
        phone: u.phone || "",
        username: u.username,
        role: primaryRole,
        roles: u.user_roles.map((ur) => ur.roles.role_name),
        status: u.is_active ? "Active" : "Inactive",
        lastLogin: displayDateTime(u.last_login_at) || "Never",
        joined: displayDate(u.created_at),
        color: "#2563eb",
      },
    });
  } catch (error) {
    console.error("Get user by ID error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch user." });
  }
};

export const getPermissions: RequestHandler = async (_req, res) => {
  try {
    const permissions = await prisma.permissions.findMany({
      orderBy: { id: "asc" },
    });

    const formatted = permissions.map((p) => ({
      id: p.id.toString(),
      key: p.permission_key,
      name: p.permission_name,
      module: p.module_name,
      description: p.description,
    }));

    res.status(200).json({ success: true, permissions: formatted });
  } catch (error) {
    console.error("Get permissions error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch permissions." });
  }
};

export const getUserPermissions: RequestHandler = async (req, res) => {
  try {
    const userId = BigInt(String(req.params.id));
    const user = await prisma.users.findUnique({
      where: { id: userId },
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
    });

    if (!user) {
      res.status(404).json({ success: false, message: "User not found." });
      return;
    }

    const rolePermissionKeys = new Set<string>();
    for (const ur of user.user_roles) {
      for (const rp of ur.roles.role_permissions) {
        rolePermissionKeys.add(rp.permissions.permission_key);
      }
    }

    const overrides = user.permission_overrides.map((po) => ({
      permissionKey: po.permissions.permission_key,
      effect: po.effect,
    }));

    res.status(200).json({
      success: true,
      rolePermissions: Array.from(rolePermissionKeys),
      overrides,
    });
  } catch (error) {
    console.error("Get user permissions error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch user permissions." });
  }
};

export const updateUserPermissions: RequestHandler = async (req, res) => {
  try {
    const userId = BigInt(String(req.params.id));
    const { overrides } = req.body;
    const adminUserId = res.locals.authUser ? BigInt(res.locals.authUser.id) : null;

    if (!Array.isArray(overrides)) {
      res.status(400).json({ success: false, message: "Invalid overrides format." });
      return;
    }

    if (
      overrides.some(
        (override) =>
          !override ||
          typeof override.permissionKey !== "string" ||
          !override.permissionKey.trim() ||
          (override.effect !== "ALLOW" && override.effect !== "DENY"),
      )
    ) {
      res.status(400).json({
        success: false,
        message: "Each override must include a permission key and an ALLOW or DENY effect.",
      });
      return;
    }

    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      res.status(404).json({ success: false, message: "User not found." });
      return;
    }

    // Keep only the last value for each permission so the unique
    // (user_id, permission_id) constraint can never be violated.
    const requestedOverrides = new Map<string, "ALLOW" | "DENY">();
    for (const override of overrides) {
      const key = String(override.permissionKey).trim();
      requestedOverrides.set(key, override.effect);
    }

    await prisma.$transaction(async (tx) => {
      await tx.user_permission_overrides.deleteMany({
        where: { user_id: userId },
      });

      for (const [permissionKey, effect] of requestedOverrides) {
        const perm = await tx.permissions.findUnique({
          where: { permission_key: permissionKey },
        });

        if (!perm) {
          throw new UserValidationError(
            `Unknown permission "${permissionKey}".`,
          );
        }

        await tx.user_permission_overrides.create({
          data: {
            user_id: userId,
            permission_id: perm.id,
            effect,
            changed_by: adminUserId,
          },
        });
      }
    });

    res.status(200).json({ success: true, message: "User permissions updated successfully." });
  } catch (error) {
    if (error instanceof UserValidationError) {
      res.status(error.status).json({ success: false, message: error.message });
      return;
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "P2025"
    ) {
      res.status(404).json({ success: false, message: "User not found." });
      return;
    }

    console.error("Update user permissions error:", error);
    res.status(500).json({ success: false, message: "Failed to update user permissions." });
  }
};

export const createUser: RequestHandler = async (req, res) => {
  try {
    const body = req.body ?? {};

    const fullName =
      typeof body.fullName === "string" ? body.fullName.trim() : "";
    const username =
      typeof body.username === "string" ? body.username.trim() : "";
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const phone =
      typeof body.phone === "string" ? body.phone.trim() : "";
    const password =
      typeof body.password === "string" ? body.password : "";
    const roleName =
      typeof body.role === "string" && body.role.trim()
        ? body.role.trim()
        : "Cashier";
    const status = typeof body.status === "string" ? body.status : "Active";

    if (!fullName || !username || !password) {
      throw new UserValidationError(
        "Full name, username and password are required.",
      );
    }

    if (fullName.length < 2) {
      throw new UserValidationError("Full name must contain at least 2 characters.");
    }

    if (username.length < 3) {
      throw new UserValidationError(
        "Username must contain at least 3 characters.",
      );
    }

    if (!/^[A-Za-z0-9._-]+$/.test(username)) {
      throw new UserValidationError(
        "Username may only contain letters, numbers, dots, underscores and hyphens.",
      );
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new UserValidationError("Please enter a valid email address.");
    }

    if (password.length < 8) {
      throw new UserValidationError(
        "Password must contain at least 8 characters.",
      );
    }

    const existingUser = await prisma.users.findFirst({
      where: { OR: [{ username }, ...(email ? [{ email }] : [])] },
    });

    if (existingUser) {
      throw new UserValidationError(
        "That username or email is already registered.",
        409,
      );
    }

    const passwordHash = await hash(password, 10);
    const isActive =
      typeof body.isActive === "boolean" ? body.isActive : status !== "Inactive";

    const newUser = await prisma.$transaction(async (tx) => {
      const dbRole = await tx.roles.findUnique({
        where: { role_name: roleName },
      });

      if (!dbRole) {
        throw new UserValidationError(
          `The selected role "${roleName}" does not exist.`,
        );
      }

      const userCode = await generateUserCode(tx);

      return tx.users.create({
        data: {
          user_code: userCode,
          username,
          email: email || null,
          phone: phone || null,
          full_name: fullName,
          password_hash: passwordHash,
          is_active: isActive,
          user_roles: {
            create: {
              role_id: dbRole.id,
            },
          },
        },
        include: {
          user_roles: {
            include: {
              roles: true,
            },
          },
        },
      });
    });

    res.status(201).json({
      success: true,
      message: "User created successfully.",
      user: {
        id: newUser.id.toString(),
        userCode: newUser.user_code,
        name: newUser.full_name,
        username: newUser.username,
        email: newUser.email,
        phone: newUser.phone,
        role: newUser.user_roles[0]?.roles.role_name ?? roleName,
        roles: newUser.user_roles.map((userRole) => userRole.roles.role_name),
        status: newUser.is_active ? "Active" : "Inactive",
      },
    });
  } catch (error) {
    if (error instanceof UserValidationError) {
      res.status(error.status).json({ success: false, message: error.message });
      return;
    }

    if (isUniqueConstraintError(error)) {
      res.status(409).json({
        success: false,
        message: "That username or email is already registered.",
      });
      return;
    }

    console.error("Create user error:", error);
    res.status(500).json({ success: false, message: "Failed to create user." });
  }
};

export const updateUser: RequestHandler = async (req, res) => {
  try {
    const id = BigInt(String(req.params.id));
    const body = req.body ?? {};

    const fullName =
      typeof body.fullName === "string" ? body.fullName.trim() : "";
    const username =
      typeof body.username === "string" ? body.username.trim() : "";
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const role = typeof body.role === "string" ? body.role.trim() : "";
    const status = typeof body.status === "string" ? body.status : "Active";

    if (fullName.length < 2) {
      throw new UserValidationError("Full name must contain at least 2 characters.");
    }

    if (username.length < 3) {
      throw new UserValidationError(
        "Username must contain at least 3 characters.",
      );
    }

    if (!/^[A-Za-z0-9._-]+$/.test(username)) {
      throw new UserValidationError(
        "Username may only contain letters, numbers, dots, underscores and hyphens.",
      );
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new UserValidationError("Please enter a valid email address.");
    }

    if (status !== "Active" && status !== "Inactive") {
      throw new UserValidationError("Invalid account status.");
    }

    const duplicate = await prisma.users.findFirst({
      where: {
        id: { not: id },
        OR: [{ username }, ...(email ? [{ email }] : [])],
      },
      select: { id: true },
    });

    if (duplicate) {
      throw new UserValidationError(
        "That username or email is already registered.",
        409,
      );
    }

    const isActive = status !== "Inactive";

    await prisma.$transaction(async (tx) => {
      if (role) {
        const dbRole = await tx.roles.findUnique({
          where: { role_name: role },
        });

        if (!dbRole) {
          throw new UserValidationError(
            `The selected role "${role}" does not exist.`,
          );
        }

        await tx.users.update({
          where: { id },
          data: {
            full_name: fullName,
            email: email || null,
            phone: phone || null,
            username,
            is_active: isActive,
          },
        });

        await tx.user_roles.deleteMany({ where: { user_id: id } });
        await tx.user_roles.create({
          data: {
            user_id: id,
            role_id: dbRole.id,
          },
        });
        return;
      }

      await tx.users.update({
        where: { id },
        data: {
          full_name: fullName,
          email: email || null,
          phone: phone || null,
          username,
          is_active: isActive,
        },
      });
    });

    res.status(200).json({ success: true, message: "User updated successfully." });
  } catch (error) {
    if (error instanceof UserValidationError) {
      res.status(error.status).json({ success: false, message: error.message });
      return;
    }

    if (isUniqueConstraintError(error)) {
      res.status(409).json({
        success: false,
        message: "That username or email is already registered.",
      });
      return;
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "P2025"
    ) {
      res.status(404).json({ success: false, message: "User not found." });
      return;
    }

    console.error("Update user error:", error);
    res.status(500).json({ success: false, message: "Failed to update user." });
  }
};

export const setUserStatus: RequestHandler = async (req, res) => {
  try {
    const id = BigInt(String(req.params.id));
    const { status } = req.body;

    if (status !== "Active" && status !== "Inactive") {
      res.status(400).json({ success: false, message: "Invalid account status." });
      return;
    }

    const isActive = status === "Active";

    await prisma.users.update({
      where: { id },
      data: { is_active: isActive },
    });

    // Deactivating a user must also end their existing sessions so a stale
    // cookie cannot keep accessing the application.
    if (!isActive) {
      await prisma.sessions.deleteMany({ where: { user_id: id } });
    }

    res.status(200).json({ success: true, message: `User status updated to ${status}.` });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "P2025"
    ) {
      res.status(404).json({ success: false, message: "User not found." });
      return;
    }

    console.error("Set user status error:", error);
    res.status(500).json({ success: false, message: "Failed to update user status." });
  }
};

export const resetUserPassword: RequestHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid user id." });
      return;
    }
    const { newPassword } = req.body;

    if (!newPassword || newPassword.length < 8) {
      res.status(400).json({ success: false, message: "Password must be at least 8 characters." });
      return;
    }

    const existing = await prisma.users.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      res.status(404).json({ success: false, message: "User not found." });
      return;
    }

    const passwordHash = await hash(newPassword, 10);

    await prisma.users.update({
      where: { id },
      data: { password_hash: passwordHash },
    });

    res.status(200).json({ success: true, message: "Password reset successfully." });
  } catch (error) {
    console.error("Reset password error:", error);
    res.status(500).json({ success: false, message: "Failed to reset password." });
  }
};

export const getRoles: RequestHandler = async (_req, res) => {
  try {
    const roles = await prisma.roles.findMany({
      include: {
        role_permissions: {
          include: {
            permissions: true,
          },
        },
      },
    });

    const formatted = roles.map((r) => ({
      id: r.id.toString(),
      roleName: r.role_name,
      description: r.description,
      permissions: r.role_permissions.map((rp) => rp.permissions.permission_key),
    }));

    res.status(200).json({ success: true, roles: formatted });
  } catch (error) {
    console.error("Get roles error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch roles." });
  }
};
