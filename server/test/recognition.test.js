import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = "postgres://localhost/artmind_test";
}
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = randomBytes(32).toString("base64url");
}

const { isValidRecognitionResult } = await import("../src/routes/recognition.js");

function recognitionResult() {
  return {
    category: "Landscape",
    categoryScore: 0.6,
    topCategories: [
      { category: "Landscape", score: 0.6 },
      { category: "Nature", score: 0.2 },
      { category: "Abstract", score: 0.1 },
    ],
    topStyles: [{ style: "Romanticism", score: 0.7 }],
    dominantColors: [{ hex: "#123456", weight: 1 }],
    similarPaintings: [{
      id: "painting-id",
      title: "Landscape",
      image_url: "/api/paintings/painting-id/image",
      artist_name: null,
      matchScore: 0.8,
    }],
    lowConfidence: false,
    recognitionMethod: "clip-zero-shot+catalogue-colour-similarity",
  };
}

test("recognition response validator accepts consistent top-category candidates", () => {
  assert.equal(isValidRecognitionResult(recognitionResult()), true);
});

test("recognition response validator rejects missing or inconsistent top categories", () => {
  const missingCandidates = recognitionResult();
  delete missingCandidates.topCategories;
  assert.equal(isValidRecognitionResult(missingCandidates), false);

  const inconsistentTopCandidate = recognitionResult();
  inconsistentTopCandidate.topCategories[0].category = "Nature";
  assert.equal(isValidRecognitionResult(inconsistentTopCandidate), false);
});
