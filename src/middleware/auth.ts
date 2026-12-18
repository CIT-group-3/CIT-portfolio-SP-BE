// Protects routes by requiring a valid JWT from the auth cookie.
// The verified user ID is attached to the request for downstream
// route handlers to use.
import type { RequestHandler } from "express";
import { verifyToken } from "../auth/token.js";
import { ApiError } from "./errors.js";

declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: number;
      };
    }
  }
}

export const requireAuth: RequestHandler = (req, _res, next) => {
  const token = req.cookies?.auth_token;

  if (typeof token !== "string" || token.length === 0) {
    return next(
      new ApiError(401, "UNAUTHORIZED", "Authentication required"),
    );
  }

  try {
    const payload = verifyToken(token);
    req.user = { userId: payload.userId };
    return next();
  } catch {
    return next(
      new ApiError(
        401,
        "UNAUTHORIZED",
        "Invalid or expired authentication token",
      ),
    );
  }
};

// For routes that work for everyone but do more for a logged-in user.
// Sets req.user when the auth cookie is valid; otherwise continues anonymously.
export const optionalAuth: RequestHandler = (req, _res, next) => {
  const token = req.cookies?.auth_token;

  if (typeof token === "string" && token.length > 0) {
    try {
      req.user = { userId: verifyToken(token).userId };
    } catch {
      // An invalid or expired token is treated as not logged in.
    }
  }

  next();
};