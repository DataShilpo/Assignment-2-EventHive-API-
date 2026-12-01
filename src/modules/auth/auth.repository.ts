import { pool, type Queryable } from "../../config/db.js";
import type { PublicUser, UserRole, UserRow } from "./auth.types.js";

const PUBLIC_COLUMNS = "id, name, email, role, created_at, updated_at";

export const findUserByEmail = async (email: string, db: Queryable = pool): Promise<UserRow | null> => {
  const result = await db.query<UserRow>("SELECT * FROM users WHERE email = $1", [email]);
  return result.rows[0] ?? null;
};

export const createUser = async (
  data: { name: string; email: string; passwordHash: string; role: UserRole },
  db: Queryable = pool,
): Promise<PublicUser> => {
  const result = await db.query<PublicUser>(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING ${PUBLIC_COLUMNS}`,
    [data.name, data.email, data.passwordHash, data.role],
  );
  return result.rows[0] as PublicUser;
};
