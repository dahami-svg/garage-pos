
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../config/prisma";

const SESSION_COOKIE_NAME = "chamal_session";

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

  await prisma.sessions.create({
    data: {
      user_id: userId,
      session_token_hash: hashSessionToken(token),
      expires_at: expiresAt,
    },
  });

  return { token, expiresAt };
}

export async function getSessionUser(token: string) {
  const session = await prisma.sessions.findFirst({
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
              roles: true,
            },
          },
        },
      },
    },
  });

  if (!session || !session.users.is_active) {
    return null;
  }

  return {
    id: session.users.id.toString(),
    userCode: session.users.user_code,
    username: session.users.username,
    email: session.users.email,
    fullName: session.users.full_name,
    roles: session.users.user_roles.map(
      (userRole) => userRole.roles.role_name,
    ),
  };
}
