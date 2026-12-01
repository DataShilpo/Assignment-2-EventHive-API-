import { readFileSync } from "node:fs";
import path from "node:path";
import { createScriptPool } from "./scriptPool.js";

// Run from the project root:  npm run db:init
const run = async (): Promise<void> => {
  const sqlPath = path.join(process.cwd(), "src", "db", "schema.sql");
  const sql = readFileSync(sqlPath, "utf8");
  const pool = createScriptPool();

  try {
    await pool.query(sql);
    console.log("Database schema initialised successfully");
  } catch (error) {
    console.error("Failed to initialise database schema:", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
};

void run();
