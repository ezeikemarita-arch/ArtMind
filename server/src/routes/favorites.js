import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { pool } from "../db/pool.js";

const router = Router();
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

router.use(requireAuth);

router.get("/", async (request, response, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT p.id, p.title, p.artist_id, a.name AS artist_name, p.year,
              p.surface, p.medium, p.category, p.style, p.description,
              p.image_url, p.dominant_colors, p.popularity,
              f.created_at AS favorited_at
       FROM favorites f
       JOIN paintings p ON p.id = f.painting_id
       LEFT JOIN artists a ON a.id = p.artist_id
       WHERE f.user_id = $1
       ORDER BY f.created_at DESC, p.title ASC`,
      [request.user.id],
    );
    return response.json({ items: rows });
  } catch (error) {
    return next(error);
  }
});

router.get("/:paintingId", async (request, response, next) => {
  const { paintingId } = request.params;
  if (!uuidPattern.test(paintingId)) {
    return response.status(400).json({ error: "Painting ID is invalid." });
  }

  try {
    const { rows } = await pool.query(
      `SELECT EXISTS(
         SELECT 1 FROM favorites WHERE user_id = $1 AND painting_id = $2
       ) AS is_favorite`,
      [request.user.id, paintingId],
    );
    return response.json({ isFavorite: rows[0].is_favorite });
  } catch (error) {
    return next(error);
  }
});

router.put("/:paintingId", async (request, response, next) => {
  const { paintingId } = request.params;
  if (!uuidPattern.test(paintingId)) {
    return response.status(400).json({ error: "Painting ID is invalid." });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO favorites (user_id, painting_id)
       SELECT $1, p.id FROM paintings p WHERE p.id = $2
       ON CONFLICT (user_id, painting_id) DO NOTHING
       RETURNING painting_id`,
      [request.user.id, paintingId],
    );
    if (!rows.length) {
      const exists = await pool.query("SELECT 1 FROM paintings WHERE id = $1", [paintingId]);
      if (!exists.rowCount) {
        return response.status(404).json({ error: "Painting not found." });
      }
    }
    return response.json({ isFavorite: true });
  } catch (error) {
    return next(error);
  }
});

router.delete("/:paintingId", async (request, response, next) => {
  const { paintingId } = request.params;
  if (!uuidPattern.test(paintingId)) {
    return response.status(400).json({ error: "Painting ID is invalid." });
  }

  try {
    await pool.query(
      "DELETE FROM favorites WHERE user_id = $1 AND painting_id = $2",
      [request.user.id, paintingId],
    );
    return response.status(204).end();
  } catch (error) {
    return next(error);
  }
});

export default router;
