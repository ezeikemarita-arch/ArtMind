import { Router } from "express";
import { pool } from "../db/pool.js";
import { optionalAuth, requireAdmin, requireAuth } from "../middleware/auth.js";
import {
  ensureCuratedCollections,
  refreshCuratedCollections,
} from "../services/curatedCollections.js";

const router = Router();

router.get("/", optionalAuth, async (_request, response, next) => {
  try {
    await ensureCuratedCollections();
    const { rows } = await pool.query(
      `SELECT c.id, c.title, c.description, c.rule, c.generated_at,
              COALESCE(json_agg(json_build_object(
                'id', p.id,
                'title', p.title,
                'artist_name', a.name,
                'category', p.category,
                'style', p.style,
                'medium', p.medium,
                'surface', p.surface,
                'image_url', p.image_url,
                'dominant_colors', p.dominant_colors,
                'popularity', p.popularity
              ) ORDER BY cp.position) FILTER (WHERE p.id IS NOT NULL), '[]'::json) AS items
       FROM collections c
       JOIN collection_paintings cp ON cp.collection_id = c.id
       JOIN paintings p ON p.id = cp.painting_id
       LEFT JOIN artists a ON a.id = p.artist_id
       WHERE c.rule->>'generatedBy' = 'artmind-curator'
       GROUP BY c.id
       ORDER BY c.generated_at DESC, c.title ASC
       LIMIT 12`,
    );

    return response.json({
      collections: rows,
      generatedAt: rows[0]?.generated_at || null,
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/refresh", requireAuth, requireAdmin, async (_request, response, next) => {
  try {
    const created = await refreshCuratedCollections();
    return response.json({ collectionsCreated: created });
  } catch (error) {
    return next(error);
  }
});

export default router;
