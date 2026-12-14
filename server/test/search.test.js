import assert from "node:assert/strict";
import express from "express";
import test from "node:test";

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = "postgres://localhost/artmind_test";
}

const [{ pool }, { default: searchRouter }] = await Promise.all([
  import("../src/db/pool.js"),
  import("../src/routes/search.js"),
]);

async function withSearchServer(callback) {
  const app = express();
  app.use(express.json());
  app.use("/api/search", searchRouter);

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

test("search parser ignores conversational filler before a recognized category", async (t) => {
  t.mock.method(pool, "query", async () => ({ rows: [] }));

  await withSearchServer(async (url) => {
    const response = await fetch(`${url}/api/search/parse`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: "Show me abstract paintings" }),
    });
    const result = await response.json();

    assert.equal(response.status, 200);
    assert.equal(result.text, "");
    assert.deepEqual(result.filters.category, ["Abstract"]);
  });
});

test("search parser expands warm colours and strips XSS brackets", async (t) => {
  t.mock.method(pool, "query", async () => ({ rows: [] }));

  await withSearchServer(async (url) => {
    const response = await fetch(`${url}/api/search/parse`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: "Show paintings with warm colours <script>" }),
    });
    const result = await response.json();

    assert.equal(response.status, 200);
    assert.equal(result.text, "");
    assert.ok(!result.query.includes("<"));
    assert.deepEqual(result.filters.color, ["red", "orange", "yellow", "gold"]);
  });
});
