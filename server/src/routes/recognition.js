
import { randomUUID } from "node:crypto";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { fileTypeFromBuffer } from "file-type";
import { settings } from "../config/env.js";
import { pool } from "../db/pool.js";
import { optionalAuth } from "../middleware/auth.js";
import { paintingImageUpload } from "../middleware/upload.js";

const router = Router();

const allowedImageTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const recognitionLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_request, response) => response.status(429).json({
    error: "You have reached the image analysis limit. Please try again later.",
  }),
});

export function isValidRecognitionResult(result) {
  const isScore = (value) =>
    Number.isFinite(value) && value >= 0 && value <= 1;

  return Boolean(
    result
    && (result.category === null || typeof result.category === "string")
    && isScore(result.categoryScore)
    && typeof result.lowConfidence === "boolean"
    && result.recognitionMethod === "gemini+catalogue-colour-similarity"
    && Array.isArray(result.topCategories)
    && result.topCategories.length > 0
    && result.topCategories.length <= 3
    && result.topCategories[0].category === result.category
    && result.topCategories[0].score === result.categoryScore
    && result.topCategories.every((category) => (
      Boolean(category)
      && typeof category.category === "string"
      && isScore(category.score)
    ))
    && Array.isArray(result.dominantColors)
    && result.dominantColors.length <= 5
    && result.dominantColors.every((color) => (
      Boolean(color)
      && typeof color.hex === "string"
      && /^#[0-9a-f]{6}$/i.test(color.hex)
      && isScore(color.weight)
    ))
    && Array.isArray(result.topStyles)
    && result.topStyles.length > 0
    && result.topStyles.length <= 3
    && result.topStyles.every((style) => (
      Boolean(style)
      && typeof style.style === "string"
      && isScore(style.score)
    ))
    && Array.isArray(result.similarPaintings)
    && result.similarPaintings.length <= 3
    && result.similarPaintings.every((painting) => (
      Boolean(painting)
      && typeof painting.id === "string"
      && typeof painting.title === "string"
      && typeof painting.image_url === "string"
      && isScore(painting.matchScore)
      && (painting.artist_name === null || typeof painting.artist_name === "string")
    )),
  );
}

router.use(recognitionLimit, optionalAuth);

router.post("/", paintingImageUpload.single("image"), async (request, response, next) => {
  try {
    const file = request.file;

    if (!file) {
      return response.status(400).json({
        error: "Choose an image to analyze.",
      });
    }

    if (!file.size) {
      return response.status(400).json({
        error: "Choose a non-empty image to analyze.",
      });
    }

    const detectedType = await fileTypeFromBuffer(file.buffer);

    if (!detectedType || !allowedImageTypes.has(detectedType.mime)) {
      return response.status(400).json({
        error: "Upload a valid JPG, PNG, or WebP image.",
      });
    }

    let aiResponse;

    try {
      aiResponse = await fetch(
        `${settings.aiServiceUrl.replace(/\/+$/, "")}/recognize`,
        {
          method: "POST",
          headers: {
            "Content-Type": detectedType.mime,
          },
          body: file.buffer,
          signal: AbortSignal.timeout(180000),
        },
      );
    } catch (error) {
      console.error("AI recognition request failed:", error);

      return response.status(503).json({
        error: "Image recognition is unavailable. Check that the AI service is running.",
      });
    }

    const result = await aiResponse.json().catch(() => null);

    if (!aiResponse.ok) {
      const status = [400, 413].includes(aiResponse.status)
        ? aiResponse.status
        : 503;

      return response.status(status).json({
        error: typeof result?.error === "string"
          ? result.error
          : "Image recognition is temporarily unavailable.",
      });
    }

    if (!isValidRecognitionResult(result)) {
      console.error("AI recognition service returned an invalid response.");

      return response.status(502).json({
        error: "Image recognition returned an invalid result.",
      });
    }

    const uploadId = randomUUID();

    await pool.query("DELETE FROM uploads WHERE expires_at <= now()");

    await pool.query(
      `INSERT INTO uploads (id, user_id, file_path, result, expires_at)
       VALUES ($1, $2, $3, $4, now() + interval '1 day')`,
      [
        uploadId,
        request.user?.id || null,
        `memory://${uploadId}`,
        result,
      ],
    );

    return response.json({
      uploadId,
      ...result,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
