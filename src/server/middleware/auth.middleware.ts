
import type { RequestHandler } from "express";
import {
  getSessionCookieName,
  getSessionUser,
} from "../services/auth.service";

export const requireAuth: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const token = req.cookies?.[getSessionCookieName()];

    if (!token || typeof token !== "string") {
      res.status(401).json({
        success: false,
        message: "Please sign in to continue.",
      });
      return;
    }

    const user = await getSessionUser(token);

    if (!user) {
      res.clearCookie(getSessionCookieName(), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
      });

      res.status(401).json({
        success: false,
        message: "Your session has expired. Please sign in again.",
      });
      return;
    }

    res.locals.authUser = user;
    next();
  } catch (error) {
    console.error("Authentication middleware error:", error);

    res.status(500).json({
      success: false,
      message: "Authentication could not be completed.",
    });
  }
};
