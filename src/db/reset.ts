import { createScriptPool } from "./scriptPool.js";

// DANGER: deletes ALL users, events and bookings (tables are kept, ids restart at 1).
// Use it to clean test data before the final submission:
//   npm run db:reset -- --yes
const run = async (): Promise<void> => {
  if (!process.argv.includes("--yes")) {
    console.error("Refusing to run without confirmation. This DELETES ALL DATA.");
    console.error("Run:  npm run db:reset -- --yes");
    process.exitCode = 1;
    return;
  }

  const pool = createScriptPool();
  try {
    await pool.query("TRUNCATE TABLE bookings, events, users RESTART IDENTITY CASCADE");
    console.log("All data deleted. Tables are empty and ids restart from 1.");
  } catch (error) {
    console.error("Failed to reset database:", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
};

void run();
