import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import cookieParser from "cookie-parser";
import express from "express";
import test from "node:test";

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = "postgres://localhost/artmind_test";
}
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = randomBytes(32).toString("base64url");
}

const [{ pool }, { createSessionCookie }, { default: dashboardRouter }] = await Promise.all([
  import("../src/db/pool.js"),
  import("../src/middleware/auth.js"),
  import("../src/routes/dashboard.js"),
]);

const userId = "123e4567-e89b-42d3-a456-426614174000";

async function withDashboardServer(callback) {
  const app = express();
  app.use(cookieParser());
  app.use("/api/dashboard", dashboardRouter);

  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  try {
    await callback(`http://127.0.0.1:${port}`, createSessionCookie(userId).token);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test("dashboard returns up to 20 unique recent paintings", async (t) => {
  let recentQuery = "";
  t.mock.method(pool, "query", async (sql) => {
    if (sql.startsWith("SELECT id, name, email, role FROM users")) return { rows: [{ id: userId }] };
    if (sql.includes("FROM (\n           SELECT DISTINCT ON")) {
      recentQuery = sql;
      return {
        rows: Array.from({ length: 20 }, (_value, index) => ({
          id: `painting-${index + 1}`,
          title: `Painting ${index + 1}`,
        })),
      };
    }
    if (sql.includes("FROM favorites")) return { rows: [] };
    throw new Error(`Unexpected dashboard query: ${sql}`);
  });

  await withDashboardServer(async (url, token) => {
    const response = await fetch(`${url}/api/dashboard`, {
      headers: { Cookie: `artmind_session=${token}` },
    });
    const result = await response.json();

    assert.equal(response.status, 200);
    assert.equal(result.recentlyViewed.length, 20);
    assert.match(recentQuery, /LIMIT 20/);
  });
});

test("dashboard history clear deletes only the signed-in user's views", async (t) => {
  let deleteValues;
  t.mock.method(pool, "query", async (sql, values) => {
    if (sql.startsWith("SELECT id, name, email, role FROM users")) return { rows: [{ id: userId }] };
    if (sql === "DELETE FROM views WHERE user_id = $1") {
      deleteValues = values;
      return { rowCount: 3 };
    }
    throw new Error(`Unexpected dashboard query: ${sql}`);
  });

  await withDashboardServer(async (url, token) => {
    const response = await fetch(`${url}/api/dashboard/history`, {
      method: "DELETE",
      headers: { Cookie: `artmind_session=${token}` },
    });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { deleted: 3 });
    assert.deepEqual(deleteValues, [userId]);
  });
});
