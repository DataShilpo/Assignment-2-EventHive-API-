import { z } from "zod";
import { emailField, requiredString } from "../../utils/schemas.js";

export const signupSchema = z.object({
  name: requiredString("Name", 100),
  email: emailField,
  password: z
    .string({ error: (i) => (i.input === undefined ? "Password is required" : "Password must be a string") })
    .min(6, "Password must be at least 6 characters")
    .max(72, "Password must be at most 72 characters"),
  role: z.enum(["attendee", "organizer"], { error: "Role must be either attendee or organizer" }).optional(),
});

export const loginSchema = z.object({
  email: emailField,
  password: z
    .string({ error: (i) => (i.input === undefined ? "Password is required" : "Password must be a string") })
    .min(1, "Password is required"),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
