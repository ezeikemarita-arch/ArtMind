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

const [{ pool }, { default: exportsRouter }] = await Promise.all([
  import("../src/db/pool.js"),
  import("../src/routes/paintingExports.js"),
]);

const painting = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Café naïve – Étude №1",
  artist_name: "Zoë Müller",
  artist_era: "19th century",
  artist_bio: "Bio",
  year: 1888,
  category: "Landscape",
  style: "Impressionism",
  medium: "Oil",
  surface: "Canvas",
  description: "A quiet café scene with naïve charm.",
  ai_summary: "Cached summary with accents: naïve, Zoë, café.",
  image_url: "/api/paintings/11111111-1111-4111-8111-111111111111/image",
};

async function withServer(callback) {
  const app = express();
  app.use("/api/paintings", exportsRouter);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  try {
    await callback(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
  }
}

test("painting export endpoints return PDF and DOCX with safe Unicode filenames", async (t) => {
  t.mock.method(pool, "query", async (sql, values) => {
    if (sql.includes("FROM paintings p")) {
      return { rows: values[0] === painting.id ? [painting] : [] };
    }
    throw new Error(`Unexpected query: ${sql}`);
  });

  await withServer(async (url) => {
    for (const [kind, contentType, signature] of [
      ["pdf", "application/pdf", [0x25, 0x50, 0x44, 0x46]],
      ["word", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", [0x50, 0x4b, 0x03, 0x04]],
    ]) {
      const response = await fetch(`${url}/api/paintings/${painting.id}/export/${kind}`);
      const body = Buffer.from(await response.arrayBuffer());
      const disposition = response.headers.get("content-disposition") || "";

      assert.equal(response.status, 200);
      assert.match(response.headers.get("content-type") || "", new RegExp(contentType.replace(/[.+]/g, "\\$&")));
      assert.deepEqual([...body.subarray(0, 4)], signature);
      assert.match(disposition, /filename="Cafe-naive-Etude-No1\.(pdf|docx)"/);
      assert.match(disposition, /filename\*=UTF-8''/);
      assert.match(disposition, /Caf%C3%A9/);
      assert.ok(body.length > 1000);
    }
  });
});

test("painting export rejects invalid id and missing painting", async (t) => {
  t.mock.method(pool, "query", async () => ({ rows: [] }));
  await withServer(async (url) => {
    const bad = await fetch(`${url}/api/paintings/not-a-uuid/export/pdf`);
    assert.equal(bad.status, 400);
    const missing = await fetch(`${url}/api/paintings/22222222-2222-4222-8222-222222222222/export/word`);
    assert.equal(missing.status, 404);
  });
});
