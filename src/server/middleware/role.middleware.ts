import type { NextFunction, Request, Response } from "express";

/** Allows the request when the authenticated user has at least one of the given roles. */
export function requireRole(...roles: string[]) {
  return (_req: Request, res: Response, next: NextFunction) => {
    const authUser = res.locals.authUser as { roles?: string[] } | undefined;
    if (
      !authUser ||
      !Array.isArray(authUser.roles) ||
      !authUser.roles.some((role) => roles.includes(role))
    ) {
      res.status(403).json({
        success: false,
        message: "Forbidden: You do not have permission to perform this action.",
      });
      return;
    }
    next();
  };
}
