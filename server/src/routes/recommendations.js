import { Router } from "express";
import { optionalAuth } from "../middleware/auth.js";
import { pool } from "../db/pool.js";

const router = Router();
const trendingCte = `trending AS (
  SELECT CASE
           WHEN payload->>'paintingId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
           THEN (payload->>'paintingId')::uuid
           ELSE NULL
         END AS painting_id,
         count(*)::numeric AS activity
  FROM events
  WHERE event_type IN ('painting_view', 'favorite_added')
    AND occurred_at >= now() - interval '30 days'
  GROUP BY 1
)`;

router.use(optionalAuth);

router.get("/", async (request, response, next) => {
  const limit = Number(request.query.limit || 6);
  if (!Number.isInteger(limit) || limit < 1 || limit > 12) {
    return response.status(400).json({ error: "Recommendation limit must be between 1 and 12." });
  }

  try {
    if (request.user) {
      const { rows } = await pool.query(
        `WITH ${trendingCte},
         interests AS (
           SELECT f.painting_id, 3.0::numeric AS weight,
                  'a painting you saved'::text AS source_label
           FROM favorites f
           WHERE f.user_id = $1
           UNION ALL
           SELECT recent.painting_id, 1.0::numeric AS weight,
                  'a painting you viewed'::text AS source_label
           FROM (
             SELECT DISTINCT ON (v.painting_id) v.painting_id
             FROM views v
             WHERE v.user_id = $1 AND v.viewed_at >= now() - interval '90 days'
             ORDER BY v.painting_id, v.viewed_at DESC
           ) AS recent
         ),
         scored_base AS (
           SELECT candidate.id AS candidate_id, interest.weight,
                  interest.source_label,
                  source.title AS source_title, source.style AS source_style,
                  source.category AS source_category, source.medium AS source_medium,
                  candidate.style AS candidate_style,
                  candidate.category AS candidate_category,
                  candidate.medium AS candidate_medium,
                  tag_overlaps.shared_tags, tag_overlaps.shared_colors,
                  CASE
                    WHEN candidate.embedding IS NOT NULL AND source.embedding IS NOT NULL
                    THEN GREATEST(0.0, 1.0 - (candidate.embedding <=> source.embedding))::numeric
                    ELSE 0::numeric
                  END AS embedding_similarity,
                  CASE WHEN candidate.style = source.style THEN 2.5 ELSE 0.0 END
                    + CASE WHEN candidate.category = source.category THEN 1.5 ELSE 0.0 END
                    + CASE WHEN candidate.medium = source.medium THEN 0.5 ELSE 0.0 END
                    + tag_overlaps.shared_tags * 1.5
                    + tag_overlaps.shared_colors * 0.4
                    + CASE
                        WHEN candidate.embedding IS NOT NULL AND source.embedding IS NOT NULL
                      THEN GREATEST(0.0, 1.0 - (candidate.embedding <=> source.embedding))::numeric * 3.0
                      ELSE 0::numeric
                      END AS match_score
           FROM paintings candidate
           CROSS JOIN interests interest
           JOIN paintings source ON source.id = interest.painting_id
           CROSS JOIN LATERAL (
             SELECT
               (SELECT count(*)::numeric
                FROM painting_tags candidate_tags
                JOIN painting_tags source_tags
                  ON source_tags.tag_id = candidate_tags.tag_id
                WHERE candidate_tags.painting_id = candidate.id
                  AND source_tags.painting_id = source.id) AS shared_tags,
               (SELECT count(*)::numeric
                FROM unnest(candidate.dominant_colors) AS colors(value)
                WHERE colors.value = ANY(source.dominant_colors)) AS shared_colors
           ) AS tag_overlaps
           WHERE candidate.id <> source.id
             AND NOT EXISTS (
               SELECT 1 FROM favorites f
               WHERE f.user_id = $1 AND f.painting_id = candidate.id
             )
             AND NOT EXISTS (
               SELECT 1 FROM views v
               WHERE v.user_id = $1 AND v.painting_id = candidate.id
                 AND v.viewed_at >= now() - interval '30 days'
             )
         ),
         scored AS (
           SELECT scored_base.*,
                  match_score * weight AS weighted_score,
                  CASE
                    WHEN shared_tags > 0
                      THEN 'Shares catalogue tags with ' || source_label || ': ' || source_title
                    WHEN embedding_similarity >= 0.65
                      THEN 'Visually similar to ' || source_label || ': ' || source_title
                    WHEN source_style = candidate_style
                      THEN 'Matches the ' || source_style || ' style from ' || source_label || ': ' || source_title
                    WHEN source_category = candidate_category
                      THEN 'Same ' || source_category || ' category as ' || source_label || ': ' || source_title
                    WHEN shared_colors > 0
                      THEN 'Shares dominant colours with ' || source_label || ': ' || source_title
                    WHEN source_medium = candidate_medium
                      THEN 'Same medium as ' || source_label || ': ' || source_title
                    ELSE 'Related to a painting in your activity'
                  END AS reason
           FROM scored_base
         ),
         ranked AS (
           SELECT candidate_id,
                  sum(weighted_score)::numeric
                    + ln(1 + p.popularity)::numeric * 0.1
                    + ln(1 + COALESCE(trending.activity, 0))::numeric * 0.5 AS score,
                  (array_agg(
                    CASE WHEN match_score > 0 THEN reason ELSE 'Popular in the gallery' END
                    ORDER BY weighted_score DESC
                  ))[1] AS reason
           FROM scored
           JOIN paintings p ON p.id = scored.candidate_id
           LEFT JOIN trending ON trending.painting_id = p.id
           GROUP BY candidate_id, p.popularity, trending.activity
         )
         SELECT p.id, p.title, p.artist_id, a.name AS artist_name, p.year,
                p.surface, p.medium, p.category, p.style, p.description,
                p.image_url, p.dominant_colors, p.popularity, ranked.reason
         FROM ranked
         JOIN paintings p ON p.id = ranked.candidate_id
         LEFT JOIN artists a ON a.id = p.artist_id
         ORDER BY ranked.score DESC, p.popularity DESC, p.title ASC
         LIMIT $2`,
        [request.user.id, limit],
      );
      if (rows.length) return response.json({ items: rows, personalized: true });
    }

    const { rows } = await pool.query(
      `WITH ${trendingCte}
       SELECT p.id, p.title, p.artist_id, a.name AS artist_name, p.year,
              p.surface, p.medium, p.category, p.style, p.description,
              p.image_url, p.dominant_colors, p.popularity,
              'Popular in the gallery' AS reason
       FROM paintings p
       LEFT JOIN artists a ON a.id = p.artist_id
       LEFT JOIN trending ON trending.painting_id = p.id
       ORDER BY COALESCE(trending.activity, 0) DESC, p.popularity DESC, p.title ASC
       LIMIT $1`,
      [limit],
    );
    return response.json({ items: rows, personalized: false });
  } catch (error) {
    return next(error);
  }
});

export default router;
