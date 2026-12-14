import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import express from "express";
import test from "node:test";

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = "postgres://localhost/artmind_test";
}
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = randomBytes(32).toString("base64url");
}

const [{ pool }, { default: paintingsRouter }] = await Promise.all([
  import("../src/db/pool.js"),
  import("../src/routes/paintings.js"),
]);

async function withPaintingsServer(callback) {
  const app = express();
  app.use("/api/paintings", paintingsRouter);

  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  try {
    await callback(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test("painting search suggests close results after a filter returns no matches", async (t) => {
  const suggestion = {
    id: "painting-id",
    title: "Landscape suggestion",
    category: "Landscape",
    style: "Romanticism",
  };
  t.mock.method(pool, "query", async (sql) => {
    if (sql.includes("SELECT count(*)::integer AS total")) {
      return { rows: [{ total: sql.includes("p.medium = ANY") ? 0 : 1 }] };
    }
    if (sql.includes("SELECT p.id, p.title")) {
      return { rows: sql.includes("p.medium = ANY") ? [] : [suggestion] };
    }
    throw new Error(`Unexpected paintings query: ${sql}`);
  });

  await withPaintingsServer(async (url) => {
    const response = await fetch(
      `${url}/api/paintings?category=Landscape&medium=Watercolour&limit=1`,
    );
    const result = await response.json();

    assert.equal(response.status, 200);
    assert.equal(result.items.length, 0);
    assert.deepEqual(result.suggestions, [suggestion]);
    assert.equal(result.suggestionReason, "Closest matches after relaxing the medium filter.");
  });
});
