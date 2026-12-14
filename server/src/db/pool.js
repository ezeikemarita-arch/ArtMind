import pg from "pg";
import { settings } from "../config/env.js";

const { Pool } = pg;

if (!settings.databaseUrl) {
  throw new Error("DATABASE_URL is missing. Add the Neon pooled URL to the root .env file.");
}

export const pool = new Pool({
  connectionString: settings.databaseUrl,
  max: 15,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 15000,
  keepAlive: true,
});

pool.on("error", (error) => {
  console.error("Unexpected idle database client error:", error.message);
});
