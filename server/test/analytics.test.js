import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = "postgres://localhost/artmind_test";
}
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = randomBytes(32).toString("base64url");
}

const { validPayload } = await import("../src/routes/analytics.js");

test("analytics accepts aggregate search outcomes without storing query text", () => {
  assert.equal(validPayload("gallery_search", { resultCount: 0, filterCount: 2 }), true);
  assert.equal(
    validPayload("gallery_search", {
      resultCount: 0,
      filterCount: 2,
      query: "private search terms",
    }),
    false,
  );
});

test("analytics accepts only bounded chat topic labels", () => {
  assert.equal(validPayload("chat_topic", { topic: "technique" }), true);
  assert.equal(validPayload("chat_topic", { topic: "technique", message: "raw text" }), false);
  assert.equal(validPayload("chat_topic", { topic: "personal data" }), false);
});

test("analytics accepts recognition scores only as finite relative values", () => {
  assert.equal(
    validPayload("image_recognition", { category: "Landscape", categoryScore: 0.72 }),
    true,
  );
  assert.equal(
    validPayload("image_recognition", { category: "Landscape", categoryScore: 1.2 }),
    false,
  );
  assert.equal(
    validPayload("image_recognition", { category: "Landscape", categoryScore: "0.72" }),
    false,
  );
});

test("analytics accepts bounded page-duration data without page URLs", () => {
  assert.equal(
    validPayload("page_duration", { pageType: "painting_detail", durationSeconds: 30 }),
    true,
  );
  assert.equal(
    validPayload("page_duration", { pageType: "auth", durationSeconds: 12 }),
    true,
  );
  assert.equal(
    validPayload("page_duration", { pageType: "painting_detail", durationSeconds: 86401 }),
    false,
  );
  assert.equal(
    validPayload("page_duration", {
      pageType: "painting_detail",
      durationSeconds: 30,
      url: "/paintings/private-id",
    }),
    false,
  );
});
