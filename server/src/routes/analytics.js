import { Router } from "express";
import { pool } from "../db/pool.js";
import { optionalAuth, requireAdmin, requireAuth } from "../middleware/auth.js";

const router = Router();
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const eventTypes = new Set([
  "chat_topic",
  "dashboard_view",
  "favorite_added",
  "favorite_removed",
  "gallery_search",
  "image_recognition",
  "page_duration",
  "painting_view",
  "recommendation_click",
]);
const chatTopics = new Set(["artist", "find_artwork", "navigation", "other", "style", "technique"]);
const recognitionCategories = new Set([
  "Abstract",
  "Figurative",
  "Flower",
  "Landscape",
  "Nature",
  "Religious",
]);
const pageTypes = new Set(["auth", "dashboard", "gallery", "image_finder", "other", "painting_detail"]);

function validCount(value, maximum) {
  return Number.isInteger(value) && value >= 0 && value <= maximum;
}

function hasOnlyKeys(payload, allowedKeys) {
  return Object.keys(payload).every((key) => allowedKeys.includes(key));
}

export function validPayload(eventType, payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return false;
  if (Buffer.byteLength(JSON.stringify(payload), "utf8") > 1024) return false;
  if (eventType === "gallery_search") {
    return hasOnlyKeys(payload, ["resultCount", "filterCount"])
      && validCount(payload.resultCount, 100000)
      && validCount(payload.filterCount, 60);
  }
  if (eventType === "dashboard_view") return Object.keys(payload).length === 0;
  if (eventType === "chat_topic") {
    return hasOnlyKeys(payload, ["topic"])
      && chatTopics.has(payload.topic);
  }
  if (eventType === "image_recognition") {
    return hasOnlyKeys(payload, ["category", "categoryScore"])
      && recognitionCategories.has(payload.category)
      && typeof payload.categoryScore === "number"
      && Number.isFinite(payload.categoryScore)
      && payload.categoryScore >= 0
      && payload.categoryScore <= 1;
  }
  if (eventType === "page_duration") {
    return hasOnlyKeys(payload, ["pageType", "durationSeconds"])
      && pageTypes.has(payload.pageType)
      && validCount(payload.durationSeconds, 86400);
  }
  return hasOnlyKeys(payload, ["paintingId"])
    && typeof payload.paintingId === "string"
    && uuidPattern.test(payload.paintingId);
}

router.post("/events", optionalAuth, async (request, response, next) => {
  const anonymousId = typeof request.body?.anonymousId === "string"
    ? request.body.anonymousId
    : "";
  const eventType = typeof request.body?.eventType === "string"
    ? request.body.eventType
    : "";
  const payload = request.body?.payload;

  if (!uuidPattern.test(anonymousId)) {
    return response.status(400).json({ error: "A valid anonymous analytics ID is required." });
  }
  if (!eventTypes.has(eventType) || !validPayload(eventType, payload)) {
    return response.status(400).json({ error: "Analytics event or event details are invalid." });
  }

  try {
    await pool.query(
      `INSERT INTO events (user_id, anon_id, event_type, payload)
       VALUES ($1, $2, $3, $4::jsonb)`,
      [request.user?.id || null, anonymousId, eventType, JSON.stringify(payload)],
    );
    return response.status(202).json({ accepted: true });
  } catch (error) {
    return next(error);
  }
});

router.delete("/events", optionalAuth, async (request, response, next) => {
  const anonymousId = typeof request.body?.anonymousId === "string"
    ? request.body.anonymousId
    : "";
  if (!uuidPattern.test(anonymousId)) {
    return response.status(400).json({ error: "A valid anonymous analytics ID is required." });
  }

  try {
    await pool.query("DELETE FROM events WHERE anon_id = $1", [anonymousId]);
    return response.status(204).end();
  } catch (error) {
    return next(error);
  }
});

router.get("/insights", requireAuth, async (request, response, next) => {
  try {
    const [categoryResult, mediumResult, activityResult] = await Promise.all([
      pool.query(
        `SELECT p.category AS value, count(*)::integer AS count
         FROM views v
         JOIN paintings p ON p.id = v.painting_id
         WHERE v.user_id = $1 AND v.viewed_at >= now() - interval '30 days'
         GROUP BY p.category
         ORDER BY count DESC, p.category ASC
         LIMIT 3`,
        [request.user.id],
      ),
      pool.query(
        `SELECT p.medium AS value, count(*)::integer AS count
         FROM favorites f
         JOIN paintings p ON p.id = f.painting_id
         WHERE f.user_id = $1 AND p.medium IS NOT NULL
         GROUP BY p.medium
         ORDER BY count DESC, p.medium ASC
         LIMIT 1`,
        [request.user.id],
      ),
      pool.query(
        `SELECT count(DISTINCT date_trunc('day', viewed_at))::integer AS active_days
         FROM views
         WHERE user_id = $1 AND viewed_at >= now() - interval '30 days'`,
        [request.user.id],
      ),
    ]);

    return response.json({
      mostViewedCategories: categoryResult.rows,
      favouriteMedium: mediumResult.rows[0] || null,
      activeDays: activityResult.rows[0].active_days,
    });
  } catch (error) {
    return next(error);
  }
});

router.get("/admin", requireAuth, requireAdmin, async (_request, response, next) => {
  try {
    const [
      eventTypeResult,
      dailyResult,
      paintingResult,
      trendingCategoryResult,
      zeroResultSearchResult,
      chatTopicResult,
      recognitionResult,
      pageDurationResult,
    ] = await Promise.all([
      pool.query(
        `SELECT event_type AS value, count(*)::integer AS count
         FROM events
         WHERE occurred_at >= now() - interval '30 days'
         GROUP BY event_type
         ORDER BY count DESC, event_type ASC`,
      ),
      pool.query(
        `SELECT to_char(date_trunc('day', occurred_at), 'YYYY-MM-DD') AS day,
                count(*)::integer AS count
         FROM events
         WHERE occurred_at >= now() - interval '30 days'
         GROUP BY date_trunc('day', occurred_at)
         ORDER BY date_trunc('day', occurred_at) DESC
         LIMIT 30`,
      ),
      pool.query(
        `SELECT p.id, p.title, p.category, count(*)::integer AS views
         FROM events e
         JOIN paintings p ON p.id = CASE
           WHEN e.payload->>'paintingId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
           THEN (e.payload->>'paintingId')::uuid
           ELSE NULL
         END
         WHERE e.event_type = 'painting_view'
           AND e.occurred_at >= now() - interval '30 days'
         GROUP BY p.id
         ORDER BY views DESC, p.title ASC
         LIMIT 8`,
      ),
      pool.query(
        `SELECT p.category AS value, count(*)::integer AS count
         FROM events e
         JOIN paintings p ON p.id = CASE
           WHEN e.payload->>'paintingId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
           THEN (e.payload->>'paintingId')::uuid
           ELSE NULL
         END
         WHERE e.event_type = 'painting_view'
           AND e.occurred_at >= now() - interval '7 days'
         GROUP BY p.category
         ORDER BY count DESC, p.category ASC
         LIMIT 6`,
      ),
      pool.query(
        `SELECT count(*)::integer AS count
         FROM events
         WHERE event_type = 'gallery_search'
           AND occurred_at >= now() - interval '30 days'
           AND payload->>'resultCount' = '0'`,
      ),
      pool.query(
        `SELECT payload->>'topic' AS value, count(*)::integer AS count
         FROM events
         WHERE event_type = 'chat_topic'
           AND occurred_at >= now() - interval '30 days'
         GROUP BY payload->>'topic'
         ORDER BY count DESC, value ASC`,
      ),
      pool.query(
        `SELECT count(*)::integer AS count,
                round(avg(CASE
                  WHEN jsonb_typeof(payload->'categoryScore') = 'number'
                  THEN (payload->>'categoryScore')::numeric
                  ELSE NULL
                END), 4) AS average_category_score
         FROM events
         WHERE event_type = 'image_recognition'
           AND occurred_at >= now() - interval '30 days'`,
      ),
      pool.query(
        `SELECT payload->>'pageType' AS value,
                round(avg(CASE
                  WHEN jsonb_typeof(payload->'durationSeconds') = 'number'
                  THEN (payload->>'durationSeconds')::numeric
                  ELSE NULL
                END), 1) AS average_seconds
         FROM events
         WHERE event_type = 'page_duration'
           AND occurred_at >= now() - interval '30 days'
         GROUP BY payload->>'pageType'
         ORDER BY value`,
      ),
    ]);

    return response.json({
      eventsByType: eventTypeResult.rows,
      dailyEvents: dailyResult.rows,
      topViewedPaintings: paintingResult.rows,
      trendingCategories: trendingCategoryResult.rows,
      searchesWithNoResults: zeroResultSearchResult.rows[0].count,
      chatTopics: chatTopicResult.rows,
      recognitionStats: recognitionResult.rows[0],
      averagePageDurations: pageDurationResult.rows,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
