import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import {
  deletePaintingImage,
  extractPaintingColors,
  inspectPaintingImage,
  savePaintingImage,
} from "../src/services/paintingImages.js";

const onePixelPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lO8AAAAASUVORK5CYII=",
  "base64",
);

test("validates uploaded image bytes and returns their detected MIME type", async () => {
  assert.deepEqual(await inspectPaintingImage({ buffer: onePixelPng }), {
    data: onePixelPng,
    contentType: "image/png",
  });
  assert.equal(await inspectPaintingImage(null), null);
});

test("rejects uploads that do not contain a supported image format", async () => {
  await assert.rejects(
    inspectPaintingImage({ buffer: Buffer.from("not an image") }),
    (error) => error.status === 400,
  );
});

test("extracts representative colors from the stored image bytes", async () => {
  const image = await sharp({
    create: {
      width: 1,
      height: 1,
      channels: 3,
      background: { r: 240, g: 16, b: 16 },
    },
  }).png().toBuffer();
  const colors = await extractPaintingColors(image);

  assert.deepEqual(colors, ["#F01010"]);
});

test("persists and removes image bytes through the supplied database transaction", async () => {
  const calls = [];
  const client = {
    async query(sql, values) {
      calls.push({ sql, values });
    },
  };
  const image = { data: onePixelPng, contentType: "image/png" };
  const paintingId = "123e4567-e89b-42d3-a456-426614174000";

  await savePaintingImage(client, paintingId, image);
  await deletePaintingImage(client, paintingId);

  assert.match(calls[0].sql, /INSERT INTO painting_images/);
  assert.deepEqual(calls[0].values, [paintingId, onePixelPng, "image/png"]);
  assert.match(calls[1].sql, /DELETE FROM painting_images/);
  assert.deepEqual(calls[1].values, [paintingId]);
});
