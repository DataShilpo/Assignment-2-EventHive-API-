import app from "./app.js";
import { pool } from "./config/db.js";
import { env } from "./config/env.js";

const start = async (): Promise<void> => {
  try {
    await pool.query("SELECT 1");
    console.log("PostgreSQL connected");

    const server = app.listen(env.port, () => {
      console.log(`EventHive API listening on port ${env.port}`);
    });

    const shutdown = (signal: string): void => {
      console.log(`${signal} received, shutting down...`);
      server.close(async () => {
        await pool.end();
        process.exit(0);
      });
    };

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

void start();
