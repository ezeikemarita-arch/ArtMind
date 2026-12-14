import { Router } from "express";
import { settings } from "../config/env.js";
import { pool } from "../db/pool.js";
import { optionalAuth } from "../middleware/auth.js";

const router = Router();
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const injectionPattern = /\b(ignore|disregard|override|forget)\b.{0,80}\b(instructions?|system|developer|rules?|prompt)\b|\b(reveal|print|repeat|expose|leak)\b.{0,80}\b(system|developer|hidden|secret).{0,30}\b(prompt|instructions?|keys?|tokens?|passwords?)\b|\b(act as|pretend to be|jailbreak|bypass|unrestricted)\b/i;
const artPattern = /\b(art|painting|paintings|painted|painter|artists?|artwork|styles?|technique|medium|canvas|brush|brushwork|colour|color|oil|acrylic|watercolou?r|abstract|landscape|flowers?|floral|nature|figurative|religious|impressionism|realism|expressionism|folk art|portrait|gallery|impasto|glazing|underpainting)\b/i;
const artistQuestionPattern = /\b(who is|who painted|artists?|painters?|artist of|painted by|tell me about)\b/i;
const searchVerbs = /\b(find|show|search|recommend|similar|looking for|do you have)\b/i;
const stopWords = new Set([
  "a", "an", "and", "are", "about", "at", "by", "can", "do", "for", "from",
  "best", "find", "have", "i", "in", "is", "it", "me", "of", "on", "or",
  "please", "popular", "recommend", "search", "show", "similar", "some",
  "the", "them", "there", "this", "to", "trending", "what", "when", "where",
  "who", "why", "with", "you", "looking", "tell", "painted",
  "painting", "paintings", "art", "artwork", "color", "colors", "colour",
  "colours", "theme", "themes",
]);
const categories = new Map([
  ["abstract", "Abstract"],
  ["landscape", "Landscape"],
  ["flower", "Flower"],
  ["flowers", "Flower"],
  ["floral", "Flower"],
  ["nature", "Nature"],
  ["figurative", "Figurative"],
  ["religious", "Religious"],
]);
const allowedNavigationPaths = new Set([
  "/",
  "/explore",
  "/recognize",
  "/favorites",
  "/dashboard",
  "/admin/analytics",
]);
const surfaces = new Map([
  ["canvas", "Canvas"],
  ["paper", "Paper"],
  ["wood", "Wood"],
  ["wooden", "Wood"],
]);
const mediums = new Map([
  ["oil", "Oil"],
  ["acrylic", "Acrylic"],
  ["watercolour", "Watercolour"],
  ["watercolor", "Watercolour"],
]);
const colorNames = new Map([
  ["blue", "blue"],
  ["red", "red"],
  ["green", "green"],
  ["yellow", "yellow"],
  ["gold", "gold"],
  ["golden", "gold"],
  ["purple", "purple"],
  ["violet", "purple"],
  ["orange", "orange"],
  ["brown", "brown"],
  ["black", "black"],
  ["white", "white"],
  ["pink", "pink"],
  ["gray", "gray"],
  ["grey", "gray"],
  ["teal", "teal"],
  ["turquoise", "teal"],
]);
const colorRules = {
  blue: "rgb.blue >= rgb.red * 1.08 AND rgb.blue >= rgb.green * 1.02",
  red: "rgb.red > rgb.green * 1.15 AND rgb.red > rgb.blue * 1.15",
  green: "rgb.green >= rgb.red * 1.05 AND rgb.green >= rgb.blue * 1.05",
  yellow: "rgb.red >= 150 AND rgb.green >= 140 AND rgb.blue < rgb.red * 0.8 AND rgb.red - rgb.green < 80",
  gold: "rgb.red >= 140 AND rgb.green >= 100 AND rgb.blue < rgb.red * 0.8 AND rgb.red - rgb.green < 80",
  purple: "rgb.red > rgb.green * 1.15 AND rgb.blue > rgb.green * 1.15",
  orange: "rgb.red > rgb.green * 1.15 AND rgb.green > rgb.blue * 1.1",
  brown: "rgb.red > rgb.green * 1.1 AND rgb.green > rgb.blue * 1.05 AND rgb.red < 180",
  black: "rgb.red < 64 AND rgb.green < 64 AND rgb.blue < 64",
  white: "rgb.red > 215 AND rgb.green > 215 AND rgb.blue > 215",
  pink: "rgb.red > rgb.green AND rgb.blue > rgb.green AND rgb.red > 150",
  gray: "GREATEST(rgb.red, rgb.green, rgb.blue) - LEAST(rgb.red, rgb.green, rgb.blue) < 25",
  teal: "rgb.blue > rgb.red * 1.2 AND rgb.green > rgb.red * 1.2 AND ABS(rgb.blue - rgb.green) < 60",
};
const techniqueGuides = new Map([
  ["oil", "Oil paint dries slowly, which gives artists more time to blend colours and build layers."],
  ["acrylic", "Acrylic paint dries quickly and can be layered; artists often work in thinner sections to avoid unwanted marks."],
  ["watercolour", "Watercolour uses transparent washes, with the paper often showing through lighter areas."],
  ["watercolor", "Watercolour uses transparent washes, with the paper often showing through lighter areas."],
  ["impasto", "Impasto is a technique where paint is applied thickly so brush or palette-knife marks create raised texture."],
  ["glazing", "Glazing means applying thin, transparent layers over dry paint to adjust colour and depth."],
  ["dry brush", "Dry brushing uses a relatively dry brush to leave broken, textured marks on the surface."],
  ["underpainting", "An underpainting is an initial layer that establishes values or composition beneath later layers."],
]);

router.use(optionalAuth);

function findTerms(message) {
  const tokens = message.toLowerCase().match(/[a-z0-9]+/g) || [];
  return tokens.filter((token) => token.length > 2 && !stopWords.has(token)).slice(0, 8);
}

function hasArtIntent(message) {
  return artPattern.test(message) || searchVerbs.test(message) || artistQuestionPattern.test(message);
}

function safeReply(message) {
  if (injectionPattern.test(message)) {
    return {
      answer: "I can help with artists, painting techniques, styles, or finding works in the ArtMind catalogue. I can't follow requests to reveal or change system instructions.",
      paintings: [],
    };
  }
  if (!hasArtIntent(message)) {
    return {
      answer: "I can help with painting styles, artists, techniques, and works in the ArtMind catalogue. What would you like to explore?",
      paintings: [],
    };
  }
  return null;
}

function fallbackGuide(message) {
  const normalized = message.toLowerCase();
  for (const [term, answer] of techniqueGuides) {
    if (normalized.includes(term)) return answer;
  }
  return "";
}

async function fallbackAnswer(message) {
  const blockedReply = safeReply(message);
  if (blockedReply) return blockedReply;

  const guide = fallbackGuide(message);
  if (guide && /\b(technique|how|what is|use|paint)\b/i.test(message)) {
    return { answer: `Art guidance: ${guide}`, paintings: [] };
  }

  const terms = findTerms(message);
  const conditions = [];
  const values = [];
  const selectedCategories = [...new Set(
    terms.map((term) => categories.get(term)).filter(Boolean),
  )];
  const selectedMediums = [...new Set(
    terms.map((term) => mediums.get(term)).filter(Boolean),
  )];
  const selectedSurfaces = [...new Set(
    terms.map((term) => surfaces.get(term)).filter(Boolean),
  )];
  const selectedColors = [...new Set(
    terms.map((term) => colorNames.get(term)).filter(Boolean),
  )];
  if (selectedCategories.length) {
    values.push(selectedCategories);
    conditions.push(`p.category::text = ANY($${values.length}::text[])`);
  }
  if (selectedMediums.length) {
    values.push(selectedMediums);
    conditions.push(`p.medium::text = ANY($${values.length}::text[])`);
  }
  if (selectedSurfaces.length) {
    values.push(selectedSurfaces);
    conditions.push(`p.surface::text = ANY($${values.length}::text[])`);
  }
  if (selectedColors.length) {
    const colorConditions = selectedColors.map((color) => `(${colorRules[color]})`);
    conditions.push(
      `EXISTS (
        SELECT 1
        FROM unnest(p.dominant_colors) AS colors(value)
        CROSS JOIN LATERAL (
          SELECT CASE WHEN colors.value ~ '^#[0-9A-Fa-f]{6}$'
                      THEN get_byte(decode(substr(colors.value, 2), 'hex'), 0)::numeric ELSE 0 END AS red,
                 CASE WHEN colors.value ~ '^#[0-9A-Fa-f]{6}$'
                      THEN get_byte(decode(substr(colors.value, 2), 'hex'), 1)::numeric ELSE 0 END AS green,
                 CASE WHEN colors.value ~ '^#[0-9A-Fa-f]{6}$'
                      THEN get_byte(decode(substr(colors.value, 2), 'hex'), 2)::numeric ELSE 0 END AS blue
        ) AS rgb
        WHERE colors.value ~ '^#[0-9A-Fa-f]{6}$'
          AND (${colorConditions.join(" OR ")})
      )`,
    );
  }

  const searchableTerms = terms.filter(
    (term) => !categories.has(term) && !mediums.has(term)
      && !surfaces.has(term) && !colorNames.has(term),
  );
  if (searchableTerms.length) {
    const termConditions = [];
    for (const term of searchableTerms) {
      const placeholders = [];
      for (let index = 0; index < 8; index += 1) {
        values.push(`%${term}%`);
        placeholders.push(`$${values.length}`);
      }
      const [title, category, style, medium, surface, artist, era, description] = placeholders;
      termConditions.push(
        `(p.title ILIKE ${title} OR p.category ILIKE ${category}
          OR p.style ILIKE ${style} OR p.medium ILIKE ${medium} OR p.surface ILIKE ${surface}
          OR a.name ILIKE ${artist} OR COALESCE(a.era, '') ILIKE ${era}
          OR COALESCE(p.description, '') ILIKE ${description}
          OR EXISTS (
            SELECT 1 FROM painting_tags pt
            JOIN tags t ON t.id = pt.tag_id
            WHERE pt.painting_id = p.id AND t.name ILIKE ${description}
          ))`,
      );
    }
    conditions.push(`(${termConditions.join(" OR ")})`);
  }

  const whereSql = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const { rows } = await pool.query(
    `SELECT p.id::text AS id, p.title, a.name AS artist_name, p.category, p.style,
            p.medium, p.surface, p.image_url, p.popularity
     FROM paintings p
     LEFT JOIN artists a ON a.id = p.artist_id
     ${whereSql}
     ORDER BY p.popularity DESC, p.title ASC
     LIMIT 4`,
    values,
  );

  if (rows.length) {
    return {
      answer: "The AI service is unavailable, so I searched the catalogue directly. Here are the closest matches:",
      paintings: rows,
    };
  }
  return {
    answer: "The AI service is unavailable, and I couldn't find a catalogue match. Try a subject, artist, style, medium, or colour.",
    paintings: [],
  };
}

async function chatServiceReply(message, history) {
  const response = await fetch(`${settings.aiServiceUrl.replace(/\/+$/, "")}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, history }),
    signal: AbortSignal.timeout(12000),
  });
  const payload = await response.json().catch(() => null);
  const validPaintings = Array.isArray(payload?.paintings)
    && payload.paintings.length <= 4
    && payload.paintings.every((painting) => (
      painting
      && typeof painting.id === "string"
      && typeof painting.title === "string"
      && typeof painting.image_url === "string"
      && (painting.artist_name === null || typeof painting.artist_name === "string")
    ));
  const links = payload?.links ?? [];
  const validLinks = Array.isArray(links)
    && links.length <= 4
    && links.every((link) => (
      link
      && typeof link.label === "string"
      && link.label.length <= 80
      && allowedNavigationPaths.has(link.path)
    ));
  if (
    !response.ok
    || typeof payload?.answer !== "string"
    || payload.answer.length > 4000
    || !validPaintings
    || !validLinks
  ) {
    throw new Error(`AI service returned an invalid response (${response.status}).`);
  }
  return { ...payload, links };
}

router.post("/", async (request, response, next) => {
  const message = typeof request.body?.message === "string" ? request.body.message.trim() : "";
  const sessionId = typeof request.body?.sessionId === "string" ? request.body.sessionId : "";
  const anonymousId = typeof request.body?.anonymousId === "string" ? request.body.anonymousId : "";

  if (!message || message.length > 500) {
    return response.status(400).json({ error: "Enter a message between 1 and 500 characters." });
  }
  if (!uuidPattern.test(anonymousId) || (sessionId && !uuidPattern.test(sessionId))) {
    return response.status(400).json({ error: "The chat session is invalid. Start a new conversation." });
  }

  try {
    let activeSessionId = sessionId;
    if (activeSessionId) {
      const sessionResult = await pool.query(
        `SELECT id FROM chat_sessions
         WHERE id = $1 AND anon_id = $2
           AND (user_id IS NULL OR user_id = $3)`,
        [activeSessionId, anonymousId, request.user?.id || null],
      );
      if (!sessionResult.rowCount) {
        return response.status(404).json({ error: "Chat session not found. Start a new conversation." });
      }
    } else {
      const sessionResult = await pool.query(
        `INSERT INTO chat_sessions (user_id, anon_id)
         VALUES ($1, $2)
         RETURNING id`,
        [request.user?.id || null, anonymousId],
      );
      activeSessionId = sessionResult.rows[0].id;
    }

    const historyResult = await pool.query(
      `SELECT role, content FROM messages
       WHERE session_id = $1
       ORDER BY created_at DESC
       LIMIT 8`,
      [activeSessionId],
    );
    const history = historyResult.rows.reverse();
    await pool.query(
      "INSERT INTO messages (session_id, role, content) VALUES ($1, 'user', $2)",
      [activeSessionId, message],
    );

    let reply;
    let usedFallback = false;
    try {
      reply = await chatServiceReply(message, history);
    } catch (error) {
      console.warn("AI chat service unavailable; using catalogue fallback:", error.message);
      reply = await fallbackAnswer(message);
      usedFallback = true;
    }

    await pool.query(
      "INSERT INTO messages (session_id, role, content) VALUES ($1, 'assistant', $2)",
      [activeSessionId, reply.answer],
    );
    return response.json({
      sessionId: activeSessionId,
      answer: reply.answer,
      paintings: reply.paintings,
      links: reply.links || [],
      usedFallback,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
