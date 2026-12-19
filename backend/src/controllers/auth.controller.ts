
import type { RequestHandler } from "express";
import { compare, hash } from "bcryptjs";
import { prisma } from "../config/prisma";
import {
  createSession,
  getSessionCookieName,
  getSessionUser,
  hashSessionToken,
} from "../services/auth.service";

function setSessionCookie(
  res: Parameters<RequestHandler>[1],
  token: string,
  expiresAt: Date,
) {
  res.cookie(getSessionCookieName(), token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" || process.env.VERCEL === "1",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export const login: RequestHandler = async (req, res) => {
  const identifier =
    typeof req.body?.username === "string"
      ? req.body.username.trim()
      : "";

  const submittedPassword =
    typeof req.body?.password === "string"
      ? req.body.password
      : "";

  const rememberMe = req.body?.rememberMe === true;

  if (!identifier || !submittedPassword) {
    res.status(400).json({
      success: false,
      message: "Please enter both username and password.",
    });
    return;
  }

  try {
    const user = await prisma.users.findFirst({
      where: {
        OR: [
          { username: identifier },
          { email: identifier },
          { email: identifier.toLowerCase() },
        ],
      },
      include: {
        user_roles: {
          include: {
            roles: true,
          },
        },
      },
    });

    const passwordIsValid =
      user && user.is_active
        ? await compare(submittedPassword, user.password_hash)
        : false;

    await prisma.login_attempts.create({
      data: {
        username_or_email: identifier.slice(0, 150),
        successful: Boolean(passwordIsValid),
        ip_address: req.ip ?? null,
      },
    });

    if (!user || !passwordIsValid) {
      res.status(401).json({
        success: false,
        message: "Invalid username/email or password.",
      });
      return;
    }

    const session = await createSession(user.id, rememberMe);

    await prisma.users.update({
      where: { id: user.id },
      data: { last_login_at: new Date() },
    });

    setSessionCookie(res, session.token, session.expiresAt);

    const sessionUser = await getSessionUser(session.token);

    if (!sessionUser) {
      res.status(401).json({
        success: false,
        message: "Your account is no longer active. Please contact an administrator.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Login successful.",
      user: sessionUser,
    });
  } catch (error) {
    console.error("Login error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to sign in. Please try again.",
    });
  }
};

export const register: RequestHandler = async (req, res) => {
  const body = req.body ?? {};

  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const username = typeof body.username === "string" ? body.username.trim() : "";
  const emailInput =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const phoneInput = typeof body.phone === "string" ? body.phone.trim() : "";
  const submittedPassword =
    typeof body.password === "string" ? body.password : "";

  if (fullName.length < 2) {
    res.status(400).json({
      success: false,
      message: "Please enter your full name.",
    });
    return;
  }

  if (username.length < 3) {
    res.status(400).json({
      success: false,
      message: "Username must contain at least 3 characters.",
    });
    return;
  }

  if (!/^[A-Za-z0-9._-]+$/.test(username)) {
    res.status(400).json({
      success: false,
      message:
        "Username may only contain letters, numbers, dots, underscores and hyphens.",
    });
    return;
  }

  if (emailInput && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput)) {
    res.status(400).json({
      success: false,
      message: "Please enter a valid email address.",
    });
    return;
  }

  if (submittedPassword.length < 8) {
    res.status(400).json({
      success: false,
      message: "Password must contain at least 8 characters.",
    });
    return;
  }

  try {
    const existingUser = await prisma.users.findFirst({
      where: {
        OR: [
          { username },
          ...(emailInput ? [{ email: emailInput }] : []),
        ],
      },
    });

    if (existingUser) {
      res.status(409).json({
        success: false,
        message: "That username or email is already registered.",
      });
      return;
    }

    const role = await prisma.roles.findUnique({
      where: { role_name: "Cashier" },
    });
    const passwordHash = await hash(submittedPassword, 12);

    const user = await prisma.users.create({
      data: {
        user_code: `USR-${Date.now()}`,
        username,
        email: emailInput || null,
        phone: phoneInput || null,
        full_name: fullName,
        password_hash: passwordHash,
        is_active: true,
        user_roles: role
          ? {
              create: {
                role_id: role.id,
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

    const session = await createSession(user.id, false);

    setSessionCookie(res, session.token, session.expiresAt);

    const sessionUser = await getSessionUser(session.token);

    if (!sessionUser) {
      res.status(500).json({
        success: false,
        message: "The account was created but the session could not be started.",
      });
      return;
    }

    res.status(201).json({
      success: true,
      message: "Account created successfully.",
      user: sessionUser,
    });
  } catch (error) {
    console.error("Registration error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to create the account. Please try again.",
    });
  }
};

export const me: RequestHandler = (_req, res) => {
  res.status(200).json({
    success: true,
    user: res.locals.authUser,
  });
};

export const logout: RequestHandler = async (req, res) => {
  try {
    const token = req.cookies?.[getSessionCookieName()];

    if (typeof token === "string" && token.length > 0) {
      await prisma.sessions.deleteMany({
        where: {
          session_token_hash: hashSessionToken(token),
        },
      });
    }

    res.clearCookie(getSessionCookieName(), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" || process.env.VERCEL === "1",
      sameSite: "lax",
      path: "/",
    });

    res.status(200).json({
      success: true,
      message: "Logged out successfully.",
    });
  } catch (error) {
    console.error("Logout error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to log out. Please try again.",
    });
  }
};
