import { randomUUID } from "node:crypto";
import { unlink } from "node:fs/promises";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { fileTypeFromBuffer } from "file-type";
import { basename, resolve } from "node:path";
import { pool } from "../db/pool.js";
import { settings } from "../config/env.js";
import { uploadsDirectory } from "../config/uploads.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { paintingImageUpload } from "../middleware/upload.js";
import {
  deletePaintingImage,
  inspectPaintingImage,
  savePaintingImage,
} from "../services/paintingImages.js";

const router = Router();
const allowedCategories = new Set([
  "Abstract",
  "Landscape",
  "Flower",
  "Nature",
  "Figurative",
  "Religious",
]);
const allowedImageTypes = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);
const tagSuggestionLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_request, response) => response.status(429).json({
    error: "You have reached the AI tag suggestion limit. Please try again later.",
  }),
});
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

router.use(requireAuth, requireAdmin);

function parseTagNames(value) {
  if (value === undefined) return { value: null };
  if (typeof value !== "string") {
    return { error: "Painting tags must be a JSON list of tag names." };
  }

  let names;
  try {
    names = JSON.parse(value);
  } catch {
    return { error: "Painting tags must be a valid JSON list." };
  }
  if (!Array.isArray(names) || names.length > 8) {
    return { error: "Choose no more than 8 painting tags." };
  }

  const normalized = [];
  const seen = new Set();
  for (const name of names) {
    if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
      return { error: "Painting tags must be non-empty names of 100 characters or fewer." };
    }
    const trimmed = name.trim();
    const key = trimmed.toLocaleLowerCase("en");
    if (!seen.has(key)) {
      normalized.push(trimmed);
      seen.add(key);
    }
  }
  return { value: normalized };
}

async function savePaintingTags(client, paintingId, tagNames) {
  await client.query("DELETE FROM painting_tags WHERE painting_id = $1", [paintingId]);
  for (const name of tagNames) {
    const { rows } = await client.query(
      `INSERT INTO tags (name, source)
       VALUES ($1, 'ai')
       ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [name],
    );
    await client.query(
      "INSERT INTO painting_tags (painting_id, tag_id) VALUES ($1, $2)",
      [paintingId, rows[0].id],
    );
  }
}

async function runTransaction(callback) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Could not roll back painting changes:", rollbackError.message);
    }
    throw error;
  } finally {
    client.release();
  }
}

async function removeLegacyUpload(imageUrl) {
  if (!imageUrl?.startsWith("/uploads/")) return;
  const filename = imageUrl.slice("/uploads/".length);
  if (!filename || basename(filename) !== filename) return;

  try {
    await unlink(resolve(uploadsDirectory, filename));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

function parsePainting(body, uploadedImageUrl, existingImageUrl = "", paintingId) {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const category = typeof body.category === "string" ? body.category : "";
  const style = typeof body.style === "string" ? body.style.trim() : "";
  const artistId = typeof body.artist_id === "string" && body.artist_id ? body.artist_id : null;
  const yearText = typeof body.year === "string" ? body.year.trim() : "";
  const year = yearText ? Number(yearText) : null;
  const surface = typeof body.surface === "string" ? body.surface.trim() : "";
  const medium = typeof body.medium === "string" ? body.medium.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const requestedImageUrl =
    typeof body.image_url === "string" ? body.image_url.trim() : "";
  const imageUrl = uploadedImageUrl || requestedImageUrl || existingImageUrl;
  const parsedTags = parseTagNames(body.tag_names);

  if (!title || title.length > 200 || !allowedCategories.has(category) || !style || style.length > 100) {
    return { error: "Title, category, and style are required and must be valid." };
  }
  if (parsedTags.error) return parsedTags;
  if (year !== null && (!Number.isInteger(year) || year < 1 || year > 2100)) {
    return { error: "Year must be a whole number between 1 and 2100." };
  }
  if (artistId && !uuidPattern.test(artistId)) {
    return { error: "Choose a valid artist." };
  }
  if (surface.length > 80 || medium.length > 100 || description.length > 5000) {
    return { error: "One or more painting fields are too long." };
  }
  if (!imageUrl || imageUrl.length > 2048) {
    return { error: "Provide an image URL or upload an image." };
  }
  const databaseImageUrl = `/api/paintings/${paintingId}/image`;
  if (imageUrl !== databaseImageUrl) {
    if (!imageUrl.startsWith("/uploads/")) {
      try {
        const parsedUrl = new URL(imageUrl);
        if (!["http:", "https:"].includes(parsedUrl.protocol)) {
          return { error: "Image URL must use HTTP or HTTPS." };
        }
      } catch {
        return { error: "Provide a valid image URL or upload an image." };
      }
    } else if (!/^\/uploads\/[a-zA-Z0-9._-]+$/.test(imageUrl)) {
      return { error: "Uploaded image path is invalid." };
    }
  }

  return {
    value: {
      title,
      artistId,
      year,
      surface: surface || null,
      medium: medium || null,
      category,
      style,
      description: description || null,
      imageUrl,
      tagNames: parsedTags.value,
    },
  };
}

function handleAdminError(error, response, next) {
  if (error.code === "23503") {
    return response.status(400).json({ error: "The selected artist does not exist." });
  }
  if (error.code === "23505") {
    return response.status(409).json({ error: "That painting already exists for this artist." });
  }
  if (error.status) {
    return response.status(error.status).json({ error: error.message });
  }
  return next(error);
}

function isValidTagSuggestionResult(result) {
  const isScore = (value) => Number.isFinite(value) && value >= 0 && value <= 1;
  return Boolean(
    result
    && typeof result.model === "string"
    && result.model.length <= 100
    && Array.isArray(result.tags)
    && result.tags.length <= 5
    && result.tags.every((tag) => (
      Boolean(tag)
      && typeof tag.name === "string"
      && tag.name.trim().length > 0
      && tag.name.length <= 100
      && isScore(tag.score)
    )),
  );
}

router.post(
  "/suggest-tags",
  tagSuggestionLimit,
  paintingImageUpload.single("image"),
  async (request, response) => {
    const file = request.file;
    if (!file) {
      return response.status(400).json({ error: "Choose an image to generate tag suggestions." });
    }

    const detectedType = await fileTypeFromBuffer(file.buffer);
    if (!detectedType || !allowedImageTypes.has(detectedType.mime)) {
      return response.status(400).json({ error: "Upload a valid JPG, PNG, or WebP image." });
    }

    let aiResponse;
    try {
      aiResponse = await fetch(
        `${settings.aiServiceUrl.replace(/\/+$/, "")}/tag`,
        {
          method: "POST",
          headers: { "Content-Type": detectedType.mime },
          body: file.buffer,
          signal: AbortSignal.timeout(300000),
        },
      );
    } catch {
      return response.status(503).json({
        error: "AI tag suggestions are unavailable. Check that the AI service is running.",
      });
    }

    const result = await aiResponse.json().catch(() => null);
    if (!aiResponse.ok) {
      return response.status(aiResponse.status === 400 ? 400 : 503).json({
        error: typeof result?.error === "string"
          ? result.error
          : "AI tag suggestions are temporarily unavailable.",
      });
    }
    if (!isValidTagSuggestionResult(result)) {
      console.error("AI tagging service returned an invalid response.");
      return response.status(502).json({ error: "AI tagging returned invalid suggestions." });
    }

    return response.json(result);
  },
);

router.post("/", paintingImageUpload.single("image"), async (request, response, next) => {
  try {
    const paintingId = randomUUID();
    const image = await inspectPaintingImage(request.file);
    const uploadedImageUrl = image ? `/api/paintings/${paintingId}/image` : "";
    const parsed = parsePainting(request.body, uploadedImageUrl, "", paintingId);
    if (parsed.error) {
      return response.status(400).json({ error: parsed.error });
    }

    const painting = parsed.value;
    const createdPainting = await runTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO paintings (
           id, title, artist_id, year, surface, medium, category, style,
           description, image_url
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING id, title, artist_id, year, surface, medium, category,
                   style, description, image_url, popularity, created_at`,
        [
          paintingId,
          painting.title,
          painting.artistId,
          painting.year,
          painting.surface,
          painting.medium,
          painting.category,
          painting.style,
          painting.description,
          painting.imageUrl,
        ],
      );
      await savePaintingImage(client, paintingId, image);
      await savePaintingTags(client, paintingId, painting.tagNames || []);
      return rows[0];
    });
    return response.status(201).json({ painting: createdPainting });
  } catch (error) {
    return handleAdminError(error, response, next);
  }
});

router.put("/:id", paintingImageUpload.single("image"), async (request, response, next) => {
  if (!uuidPattern.test(request.params.id)) {
    return response.status(400).json({ error: "Painting ID is invalid." });
  }

  try {
    const currentResult = await pool.query(
      "SELECT image_url FROM paintings WHERE id = $1",
      [request.params.id],
    );
    if (!currentResult.rows[0]) {
      return response.status(404).json({ error: "Painting not found." });
    }

    const image = await inspectPaintingImage(request.file);
    const uploadedImageUrl = image ? `/api/paintings/${request.params.id}/image` : "";
    const parsed = parsePainting(
      request.body,
      uploadedImageUrl,
      currentResult.rows[0].image_url,
      request.params.id,
    );
    if (parsed.error) {
      return response.status(400).json({ error: parsed.error });
    }

    const painting = parsed.value;
    const updatedPainting = await runTransaction(async (client) => {
      const { rows } = await client.query(
        `UPDATE paintings
         SET title = $1, artist_id = $2, year = $3, surface = $4, medium = $5,
             category = $6, style = $7, description = $8, image_url = $9,
             updated_at = now()
         WHERE id = $10
         RETURNING id, title, artist_id, year, surface, medium, category,
                   style, description, image_url, popularity, created_at`,
        [
          painting.title,
          painting.artistId,
          painting.year,
          painting.surface,
          painting.medium,
          painting.category,
          painting.style,
          painting.description,
          painting.imageUrl,
          request.params.id,
        ],
      );
      if (!rows[0]) return null;

      if (image) {
        await savePaintingImage(client, request.params.id, image);
      } else if (painting.imageUrl !== `/api/paintings/${request.params.id}/image`) {
        await deletePaintingImage(client, request.params.id);
      }
      if (painting.tagNames !== null) {
        await savePaintingTags(client, rows[0].id, painting.tagNames);
      }
      return rows[0] || null;
    });
    if (!updatedPainting) {
      return response.status(404).json({ error: "Painting not found." });
    }

    if (currentResult.rows[0].image_url !== painting.imageUrl) {
      await removeLegacyUpload(currentResult.rows[0].image_url).catch((error) => {
        console.error("Could not remove the replaced painting image:", error.message);
      });
    }
    return response.json({ painting: updatedPainting });
  } catch (error) {
    return handleAdminError(error, response, next);
  }
});

router.delete("/:id", async (request, response, next) => {
  if (!uuidPattern.test(request.params.id)) {
    return response.status(400).json({ error: "Painting ID is invalid." });
  }

  try {
    const { rows } = await pool.query(
      "DELETE FROM paintings WHERE id = $1 RETURNING image_url",
      [request.params.id],
    );
    if (!rows[0]) {
      return response.status(404).json({ error: "Painting not found." });
    }
    await removeLegacyUpload(rows[0].image_url).catch((error) => {
      console.error("Could not remove the deleted painting image:", error.message);
    });
    return response.status(204).end();
  } catch (error) {
    return handleAdminError(error, response, next);
  }
});

export default router;
