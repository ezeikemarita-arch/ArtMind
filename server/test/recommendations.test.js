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

const [{ pool }, { createSessionCookie }, { default: recommendationsRouter }] = await Promise.all([
  import("../src/db/pool.js"),
  import("../src/middleware/auth.js"),
  import("../src/routes/recommendations.js"),
]);

const userId = "123e4567-e89b-42d3-a456-426614174000";

async function withRecommendationsServer(callback) {
  const app = express();
  app.use(cookieParser());
  app.use("/api/recommendations", recommendationsRouter);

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

test("personalized recommendations query avoids PostgreSQL reserved OVERLAPS identifier", async (t) => {
  let capturedSql = "";
  t.mock.method(pool, "query", async (sql) => {
    if (sql.includes("SELECT id, name, email, role FROM users")) {
      return { rows: [{ id: userId, name: "Test", email: "test@example.com", role: "user" }] };
    }
    capturedSql = sql;
    return {
      rows: [{ id: "p-1", title: "Sample", reason: "Matches the Impressionism style from a painting you saved: Source" }],
    };
  });

  await withRecommendationsServer(async (url, token) => {
    const response = await fetch(`${url}/api/recommendations?limit=6`, {
      headers: { cookie: `artmind_session=${token}` },
    });
    const result = await response.json();
    assert.equal(response.status, 200);
    assert.equal(result.personalized, true);
    assert.equal(result.items.length, 1);
    assert.ok(!/\bAS\s+overlaps\b/i.test(capturedSql));
  });
});
