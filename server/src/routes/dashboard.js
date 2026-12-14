import { Router } from "express";
import { pool } from "../db/pool.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.use(requireAuth);

router.get("/", async (request, response, next) => {
  try {
    const [recentResult, categoryResult] = await Promise.all([
      pool.query(
        `SELECT recent.id, recent.title, recent.artist_id, recent.artist_name,
                recent.year, recent.surface, recent.medium, recent.category,
                recent.style, recent.description, recent.image_url,
                recent.dominant_colors, recent.popularity, recent.viewed_at
         FROM (
           SELECT DISTINCT ON (v.painting_id)
                  p.id, p.title, p.artist_id, a.name AS artist_name, p.year,
                  p.surface, p.medium, p.category, p.style, p.description,
                  p.image_url, p.dominant_colors, p.popularity, v.viewed_at
           FROM views v
           JOIN paintings p ON p.id = v.painting_id
           LEFT JOIN artists a ON a.id = p.artist_id
           WHERE v.user_id = $1
           ORDER BY v.painting_id, v.viewed_at DESC
         ) AS recent
         ORDER BY recent.viewed_at DESC
         LIMIT 20`,
        [request.user.id],
      ),
      pool.query(
        `SELECT p.category AS value, count(*)::integer AS count
         FROM favorites f
         JOIN paintings p ON p.id = f.painting_id
         WHERE f.user_id = $1
         GROUP BY p.category
         ORDER BY count DESC, p.category ASC
         LIMIT 6`,
        [request.user.id],
      ),
    ]);

    return response.json({
      recentlyViewed: recentResult.rows,
      favoriteCategories: categoryResult.rows,
    });
  } catch (error) {
    return next(error);
  }
});

router.delete("/history", async (request, response, next) => {
  try {
    const result = await pool.query(
      "DELETE FROM views WHERE user_id = $1",
      [request.user.id],
    );
    return response.json({ deleted: result.rowCount });
  } catch (error) {
    return next(error);
  }
});

export default router;
