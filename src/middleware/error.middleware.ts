import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/AppError.js";

// PostgreSQL error codes we translate into clean API errors.
const PG_ERRORS: Record<string, { status: number; message: string }> = {
  "23505": { status: 409, message: "Resource already exists" }, // unique_violation
  "23503": { status: 400, message: "Referenced resource does not exist" }, // foreign_key_violation
  "23514": { status: 400, message: "Data violates a validation constraint" }, // check_violation
  "23502": { status: 400, message: "A required field is missing" }, // not_null_violation
  "22P02": { status: 400, message: "Invalid input format" }, // invalid_text_representation
  "22003": { status: 400, message: "Numeric value out of range" }, // numeric_value_out_of_range
};

const hasProp = <K extends string>(value: unknown, key: K): value is Record<K, unknown> =>
  typeof value === "object" && value !== null && key in value;

export const notFoundHandler = (req: Request, res: Response): void => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
  });
};

// Must keep all 4 parameters so Express recognises it as an error-handling middleware.
export const errorHandler = (err: unknown, _req: Request, res: Response, _next: NextFunction): void => {
  // 1. Our own errors
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.errors ? { errors: err.errors } : {}),
    });
    return;
  }

  // 2. Zod errors thrown directly (e.g. schema.parse in a service)
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: "Validation Error",
      errors: err.issues.map((issue) => ({
        field: issue.path.join(".") || "body",
        message: issue.message,
      })),
    });
    return;
  }

  // 3. Malformed JSON body
  if (hasProp(err, "type") && err.type === "entity.parse.failed") {
    res.status(400).json({ success: false, message: "Invalid JSON in request body" });
    return;
  }

  // 4. JWT errors (fallback, normally handled in auth middleware)
  if (hasProp(err, "name") && (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError")) {
    res.status(401).json({ success: false, message: "Invalid or expired token" });
    return;
  }

  // 5. PostgreSQL errors (never expose raw SQL errors)
  if (hasProp(err, "code") && typeof err.code === "string") {
    const mapped = PG_ERRORS[err.code];
    if (mapped) {
      res.status(mapped.status).json({ success: false, message: mapped.message });
      return;
    }
  }

  // 6. Anything else -> 500 (log internally, hide details from the client)
  console.error("Unhandled error:", err);
  res.status(500).json({ success: false, message: "Internal server error" });
};
