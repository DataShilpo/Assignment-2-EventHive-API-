import { z } from "zod";

/** Friendly message for missing / wrong-type values. */
const typeError = (label: string, expected: string) => ({
  error: (issue: { input?: unknown }) =>
    issue.input === undefined ? `${label} is required` : `${label} must be ${expected}`,
});

export const requiredString = (label: string, max: number) =>
  z
    .string(typeError(label, "a string"))
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be at most ${max} characters`);

export const emailField = z
  .string(typeError("Email", "a string"))
  .trim()
  .toLowerCase()
  .min(1, "Email is required")
  .max(255, "Email must be at most 255 characters")
  .email("Invalid email address");

const INT4_MAX = 2_147_483_647;

export const positiveInt = (label: string) =>
  z
    .number(typeError(label, "a number"))
    .int(`${label} must be an integer`)
    .min(1, `${label} must be at least 1`)
    .max(INT4_MAX, `${label} is too large`);

export const priceField = z
  .number(typeError("Price", "a number"))
  .min(0, "Price must be 0 or greater")
  .max(99_999_999.99, "Price is too large")
  .refine((v) => Math.round(v * 100) / 100 === v, "Price must have at most 2 decimal places");

/** ISO-like date string -> normalised ISO string (safe to pass to PostgreSQL). */
export const dateField = z
  .string(typeError("Date", "a date string"))
  .trim()
  .refine((v) => /^\d{4}-\d{2}-\d{2}/.test(v) && !Number.isNaN(Date.parse(v)), "Date must be a valid ISO date")
  .transform((v) => new Date(v).toISOString());

/** Path param ":id" -> positive integer (digits only, so "abc", "1.5", "-1", "1e3" are all rejected). */
export const idParams = z.object({
  id: z
    .string()
    .regex(/^\d+$/, "Invalid id")
    .transform(Number)
    .refine((n) => n >= 1 && n <= INT4_MAX, "Invalid id"),
});
