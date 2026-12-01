import bcrypt from "bcrypt";
import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";
import type { LoginInput, SignupInput } from "./auth.schema.js";
import * as authRepository from "./auth.repository.js";
import type { PublicUser } from "./auth.types.js";

const SALT_ROUNDS = 10; // spec: between 8 and 12

// Used to keep login timing similar when the email does not exist.
const DUMMY_HASH = bcrypt.hashSync("dummy-password-for-timing", SALT_ROUNDS);

export const signup = async (input: SignupInput): Promise<PublicUser> => {
  const existing = await authRepository.findUserByEmail(input.email);
  if (existing) {
    throw new AppError(409, "Email already registered");
  }

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

  try {
    return await authRepository.createUser({
      name: input.name,
      email: input.email,
      passwordHash,
      role: input.role ?? "attendee",
    });
  } catch (error) {
    // Two simultaneous signups with the same email: the UNIQUE constraint wins.
    if (typeof error === "object" && error !== null && (error as { code?: string }).code === "23505") {
      throw new AppError(409, "Email already registered");
    }
    throw error;
  }
};

export const login = async (
  input: LoginInput,
): Promise<{ token: string; user: Pick<PublicUser, "id" | "name" | "email" | "role"> }> => {
  const user = await authRepository.findUserByEmail(input.email);

  const passwordOk = await bcrypt.compare(input.password, user ? user.password : DUMMY_HASH);

  // Same message for "unknown email" and "wrong password"
  if (!user || !passwordOk) {
    throw new AppError(401, "Invalid email or password");
  }

  const token = jwt.sign({ id: user.id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as SignOptions["expiresIn"],
  });

  return {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
};
