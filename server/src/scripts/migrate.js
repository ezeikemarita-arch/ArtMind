import { runner } from "node-pg-migrate";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import "../config/env.js";

const direction = process.argv[2];

if (!["up", "down"].includes(direction)) {
  throw new Error("Choose a migration direction: up or down.");
}

if (!process.env.MIGRATION_DATABASE_URL) {
  throw new Error("MIGRATION_DATABASE_URL is missing. Add the direct Neon URL to the root .env file.");
}

const migrationsDirectory = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../../db/migrations",
);

await runner({
  databaseUrl: process.env.MIGRATION_DATABASE_URL,
  dir: migrationsDirectory,
  direction,
  migrationsTable: "pgmigrations",
  verbose: true,
});
