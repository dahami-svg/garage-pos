import type { RequestHandler } from "express";
import { hash } from "bcryptjs";
import { prisma } from "../config/prisma";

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
        lastLogin: u.last_login_at
          ? new Date(u.last_login_at).toLocaleString()
          : "Never",
        joined: new Date(u.created_at).toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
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
        lastLogin: u.last_login_at
          ? new Date(u.last_login_at).toLocaleString()
          : "Never",
        joined: new Date(u.created_at).toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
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

    await prisma.$transaction(async (tx) => {
      await tx.user_permission_overrides.deleteMany({
        where: { user_id: userId },
      });

      for (const o of overrides) {
        const perm = await tx.permissions.findUnique({
          where: { permission_key: o.permissionKey },
        });
        if (perm) {
          await tx.user_permission_overrides.create({
            data: {
              user_id: userId,
              permission_id: perm.id,
              effect: o.effect,
              changed_by: adminUserId,
            },
          });
        }
      }
    });

    res.status(200).json({ success: true, message: "User permissions updated successfully." });
  } catch (error) {
    console.error("Update user permissions error:", error);
    res.status(500).json({ success: false, message: "Failed to update user permissions." });
  }
};

export const createUser: RequestHandler = async (req, res) => {
  try {
    const { fullName, email, phone, username, role, status, password } = req.body;

    if (!fullName || !username || !password) {
      res.status(400).json({ success: false, message: "Missing required fields." });
      return;
    }

    const existingUser = await prisma.users.findFirst({
      where: { OR: [{ username }, ...(email ? [{ email }] : [])] },
    });

    if (existingUser) {
      res.status(400).json({ success: false, message: "Username or email already exists." });
      return;
    }

    const passwordHash = await hash(password, 10);
    const userCode = `USR-${Math.floor(100 + Math.random() * 900)}`;

    const targetRoleName = role || "Cashier";
    const dbRole = await prisma.roles.findUnique({
      where: { role_name: targetRoleName },
    });

    const isActive = status !== "Inactive";

    const newUser = await prisma.users.create({
      data: {
        user_code: userCode,
        username,
        email: email || null,
        phone: phone || null,
        full_name: fullName,
        password_hash: passwordHash,
        is_active: isActive,
        user_roles: dbRole
          ? {
            create: {
              role_id: dbRole.id,
            },
          }
          : undefined,
      },
      include: {
        user_roles: {
          include: {
            roles: true,
          },
        },
      },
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
        role: targetRoleName,
        status: newUser.is_active ? "Active" : "Inactive",
      },
    });
  } catch (error) {
    console.error("Create user error:", error);
    res.status(500).json({ success: false, message: "Failed to create user." });
  }
};

export const updateUser: RequestHandler = async (req, res) => {
  try {
    const id = BigInt(String(req.params.id));
    const { fullName, email, phone, username, role, status } = req.body;

    const isActive = status !== "Inactive";

    await prisma.$transaction(async (tx) => {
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

      if (role) {
        const dbRole = await tx.roles.findUnique({
          where: { role_name: role },
        });
        if (dbRole) {
          await tx.user_roles.deleteMany({ where: { user_id: id } });
          await tx.user_roles.create({
            data: {
              user_id: id,
              role_id: dbRole.id,
            },
          });
        }
      }
    });

    res.status(200).json({ success: true, message: "User updated successfully." });
  } catch (error) {
    console.error("Update user error:", error);
    res.status(500).json({ success: false, message: "Failed to update user." });
  }
};

export const setUserStatus: RequestHandler = async (req, res) => {
  try {
    const id = BigInt(String(req.params.id));
    const { status } = req.body;
    const isActive = status === "Active";

    await prisma.users.update({
      where: { id },
      data: { is_active: isActive },
    });

    res.status(200).json({ success: true, message: `User status updated to ${status}.` });
  } catch (error) {
    console.error("Set user status error:", error);
    res.status(500).json({ success: false, message: "Failed to update user status." });
  }
};

export const resetUserPassword: RequestHandler = async (req, res) => {
  try {
    const id = BigInt(String(req.params.id));
    const { newPassword } = req.body;

    if (!newPassword || newPassword.length < 8) {
      res.status(400).json({ success: false, message: "Password must be at least 8 characters." });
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
