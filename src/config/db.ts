import { attachDatabasePool } from "@vercel/functions";
import { Pool, type PoolClient } from "pg";
import { env } from "./env.js";

// Single shared connection pool for the whole app.
// NOTE: always use parameterized queries -> pool.query("... WHERE id = $1", [id])
export const pool = new Pool({
  connectionString: env.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});

// On Vercel (Fluid compute) this closes idle connections before the function is suspended.
// Outside Vercel it does nothing.
attachDatabasePool(pool);

pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL pool error:", err.message);
});

/** Anything we can run a query on: the Pool itself or a client inside a transaction. */
export type Queryable = Pick<PoolClient, "query">;

/**
 * Runs `fn` inside a transaction (BEGIN ... COMMIT, ROLLBACK on any error).
 * Repositories receive the transaction client so all queries share it.
 */
export const withTransaction = async <T>(fn: (client: PoolClient) => Promise<T>): Promise<T> => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
};
