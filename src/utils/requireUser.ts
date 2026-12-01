import type { Request } from "express";
import type { AuthUser } from "../types/express.js";
import { AppError } from "./AppError.js";

/** Returns the authenticated user (set by `authenticate`) or throws 401. */
export const requireUser = (req: Request): AuthUser => {
  if (!req.user) {
    throw new AppError(401, "Authentication required");
  }
  return req.user;
};
