import app from "./app.js";
import { pool } from "./db/pool.js";
import { settings } from "./config/env.js";

const server = app.listen(settings.port, "127.0.0.1", () => {
  console.log(`ArtMind API listening on http://127.0.0.1:${settings.port}`);
});

async function shutDown(signal) {
  console.log(`${signal} received; closing the API server.`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on("SIGINT", () => shutDown("SIGINT"));
process.on("SIGTERM", () => shutDown("SIGTERM"));
