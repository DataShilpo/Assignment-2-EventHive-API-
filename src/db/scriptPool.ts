import { Pool } from "pg";
import { env } from "../config/env.js";

/**
 * Pool for one-off admin scripts (db:init, db:reset).
 * Uses DIRECT_URL (Neon "direct", non-pooled connection) when set, otherwise DATABASE_URL.
 */
export const createScriptPool = (): Pool =>
  new Pool({ connectionString: process.env.DIRECT_URL || env.databaseUrl, max: 1 });
