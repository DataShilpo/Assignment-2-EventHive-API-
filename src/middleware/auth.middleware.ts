import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import type { AuthUser, UserRole } from "../types/express.js";
import { AppError } from "../utils/AppError.js";

/**
 * Extracts the token from the Authorization header.
 * Accepts both:  "Authorization: Bearer <JWT_TOKEN>"  and  "Authorization: <JWT_TOKEN>"
 */
const extractToken = (header: string | undefined): string => {
  if (!header || !header.trim()) {
    throw new AppError(401, "Authentication token is missing");
  }

  const parts = header.trim().split(/\s+/);

  if (parts.length === 1) {
    return parts[0] as string;
  }

  if (parts.length === 2 && (parts[0] as string).toLowerCase() === "bearer") {
    return parts[1] as string;
  }

  throw new AppError(401, "Malformed authorization header");
};

export const authenticate = (req: Request, _res: Response, next: NextFunction): void => {
  const token = extractToken(req.headers.authorization);

  let user: AuthUser;
  try {
    const decoded = jwt.verify(token, env.jwtSecret, { algorithms: ["HS256"] });

    if (
      typeof decoded === "string" ||
      typeof decoded.id !== "number" ||
      (decoded.role !== "attendee" && decoded.role !== "organizer")
    ) {
      throw new Error("Invalid payload");
    }

    user = { id: decoded.id, role: decoded.role as UserRole };
  } catch {
    throw new AppError(401, "Invalid or expired token");
  }

  req.user = user;
  next();
};

/**
 * Role-based access control. Use AFTER `authenticate`.
 * Example: router.post("/", authenticate, authorize("organizer"), controller)
 */
export const authorize =
  (...allowedRoles: UserRole[]) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new AppError(401, "Authentication required");
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw new AppError(403, "You do not have permission to perform this action");
    }

    next();
  };
