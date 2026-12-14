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

const [{ pool }, { createSessionCookie }, { requireAdmin, requireAuth }] = await Promise.all([
  import("../src/db/pool.js"),
  import("../src/middleware/auth.js"),
  import("../src/middleware/auth.js"),
]);

const userId = "123e4567-e89b-42d3-a456-426614174000";

async function withAdminServer(callback) {
  const app = express();
  app.use(cookieParser());
  app.get("/admin-only", requireAuth, requireAdmin, (request, response) => {
    response.json({ user: request.user });
  });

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

test("requireAuth loads the role needed by requireAdmin", async (t) => {
  t.mock.method(pool, "query", async (sql) => {
    if (sql.startsWith("SELECT id, name, email, role FROM users")) {
      return {
        rows: [{
          id: userId,
          name: "Admin User",
          email: "admin@example.com",
          role: "admin",
        }],
      };
    }
    throw new Error(`Unexpected auth query: ${sql}`);
  });

  await withAdminServer(async (url, token) => {
    const response = await fetch(`${url}/admin-only`, {
      headers: { Cookie: `artmind_session=${token}` },
    });
    const result = await response.json();

    assert.equal(response.status, 200);
    assert.equal(result.user.role, "admin");
  });
});

test("requireAdmin still rejects a non-administrator", async (t) => {
  t.mock.method(pool, "query", async (sql) => {
    if (sql.startsWith("SELECT id, name, email, role FROM users")) {
      return {
        rows: [{
          id: userId,
          name: "Regular User",
          email: "user@example.com",
          role: "user",
        }],
      };
    }
    throw new Error(`Unexpected auth query: ${sql}`);
  });

  await withAdminServer(async (url, token) => {
    const response = await fetch(`${url}/admin-only`, {
      headers: { Cookie: `artmind_session=${token}` },
    });

    assert.equal(response.status, 403);
  });
});
