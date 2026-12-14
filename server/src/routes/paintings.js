import { Router } from "express";
import { AiSummaryUnavailableError, getAiSummary } from "../services/aiSummary.js";
import { requireAuth } from "../middleware/auth.js";
import { pool } from "../db/pool.js";

const router = Router();
const categories = [
  "Abstract",
  "Landscape",
  "Flower",
  "Nature",
  "Figurative",
  "Religious",
];
const allowedCategories = new Set(categories);
const allowedSurfaces = new Set(["Canvas", "Paper", "Wood"]);
const allowedMediums = new Set(["Oil", "Acrylic", "Watercolour"]);
const colorRules = {
  blue: "rgb.blue >= rgb.red * 1.08 AND rgb.blue >= rgb.green * 1.02",
  red: "rgb.red >= 120 AND rgb.red > rgb.green * 1.45 AND rgb.red > rgb.blue * 1.45",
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
const sortOptions = new Map([
  ["popular", "p.popularity DESC, p.title ASC"],
  ["newest", "p.created_at DESC, p.title ASC"],
  ["title", "p.title ASC"],
]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function readValues(value) {
  const values = Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
  return values.map((item) => item.trim()).filter(Boolean);
}

function addArrayFilter(conditions, values, column, selectedValues) {
  if (!selectedValues.length) return;
  values.push(selectedValues);
  conditions.push(`${column} = ANY($${values.length}::text[])`);
}

function addDominantColorFilter(conditions, selectedColors) {
  if (!selectedColors.length) return;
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

function buildPaintingConditions({
  query,
  categories,
  surfaces,
  mediums,
  styles,
  colors,
  popular,
}) {
  const conditions = [];
  const values = [];
  if (query) {
    values.push(`%${query}%`);
    const placeholder = `$${values.length}`;
    conditions.push(
      `(p.title ILIKE ${placeholder} OR p.category ILIKE ${placeholder}
        OR p.style ILIKE ${placeholder} OR a.name ILIKE ${placeholder}
        OR COALESCE(a.era, '') ILIKE ${placeholder}
        OR COALESCE(p.description, '') ILIKE ${placeholder}
        OR EXISTS (
          SELECT 1
          FROM painting_tags pt
          JOIN tags t ON t.id = pt.tag_id
          WHERE pt.painting_id = p.id AND t.name ILIKE ${placeholder}
        ))`,
    );
  }
  addArrayFilter(conditions, values, "p.category", categories);
  addArrayFilter(conditions, values, "p.surface", surfaces);
  addArrayFilter(conditions, values, "p.medium", mediums);
  addArrayFilter(conditions, values, "p.style", styles);
  addDominantColorFilter(conditions, colors);
  if (popular) conditions.push("p.popularity >= 50");

  return {
    conditions,
    values,
    whereSql: conditions.length ? `WHERE ${conditions.join(" AND ")}` : "",
  };
}

router.get("/facets", async (_request, response, next) => {
  try {
    const [categoryResult, surfaceResult, mediumResult, styleResult, popularResult] =
      await Promise.all([
        pool.query("SELECT category AS value, count(*)::integer AS count FROM paintings GROUP BY category"),
        pool.query("SELECT surface AS value, count(*)::integer AS count FROM paintings WHERE surface IS NOT NULL GROUP BY surface"),
        pool.query("SELECT medium AS value, count(*)::integer AS count FROM paintings WHERE medium IS NOT NULL GROUP BY medium"),
        pool.query("SELECT style AS value, count(*)::integer AS count FROM paintings GROUP BY style"),
        pool.query("SELECT count(*)::integer AS count FROM paintings WHERE popularity >= 50"),
      ]);

    return response.json({
      categories: categories.map((value) => ({
        value,
        count: categoryResult.rows.find((row) => row.value === value)?.count || 0,
      })),
      surfaces: surfaceResult.rows,
      mediums: mediumResult.rows,
      styles: styleResult.rows,
      popularity: [{ value: "true", label: "Popular", count: popularResult.rows[0].count }],
    });
  } catch (error) {
    return next(error);
  }
});

router.get("/artists", async (_request, response, next) => {
  try {
    const { rows } = await pool.query("SELECT id, name FROM artists ORDER BY name ASC");
    return response.json({ items: rows });
  } catch (error) {
    return next(error);
  }
});

router.post("/:id/summary", async (request, response, next) => {
  const { id } = request.params;
  if (!uuidPattern.test(id)) {
    return response.status(400).json({ error: "Painting ID is invalid." });
  }

  try {
    const { rows } = await pool.query(
      `SELECT p.id, p.title, a.name AS artist_name, a.era AS artist_era,
              a.bio AS artist_bio, p.year, p.category, p.style, p.medium,
              p.surface, p.description, p.ai_summary
       FROM paintings p
       LEFT JOIN artists a ON a.id = p.artist_id
       WHERE p.id = $1`,
      [id],
    );
    if (!rows[0]) {
      return response.status(404).json({ error: "Painting not found." });
    }

    try {
      const summary = await getAiSummary(rows[0]);
      return response.json({ summary });
    } catch (error) {
      if (error instanceof AiSummaryUnavailableError) {
        return response.status(503).json({ error: error.message });
      }
      return next(error);
    }
  } catch (error) {
    return next(error);
  }
});

router.get("/", async (request, response, next) => {
  const page = Number(request.query.page || 1);
  const limit = Number(request.query.limit || 12);
  const query = typeof request.query.q === "string" ? request.query.q.trim() : "";
  const selectedCategories = readValues(request.query.category);
  const selectedSurfaces = readValues(request.query.surface);
  const selectedMediums = readValues(request.query.medium);
  const selectedStyles = readValues(request.query.style);
  const selectedColors = readValues(request.query.color);
  const sort = typeof request.query.sort === "string" ? request.query.sort : "popular";
  const popular = request.query.popular || "";

  if (!Number.isInteger(page) || page < 1 || page > 100000
    || !Number.isInteger(limit) || limit < 1 || limit > 50) {
    return response.status(400).json({
      error: "Page must be between 1 and 100000 and limit must be between 1 and 50.",
    });
  }
  if (query.length > 100 || !sortOptions.has(sort)) {
    return response.status(400).json({ error: "Search text or sort option is invalid." });
  }
  if (selectedCategories.some((value) => !allowedCategories.has(value))) {
    return response.status(400).json({ error: "Choose valid painting categories." });
  }
  if (selectedSurfaces.some((value) => !allowedSurfaces.has(value))) {
    return response.status(400).json({ error: "Choose valid painting surfaces." });
  }
  if (selectedMediums.some((value) => !allowedMediums.has(value))) {
    return response.status(400).json({ error: "Choose valid painting mediums." });
  }
  if (
    selectedCategories.length > categories.length ||
    selectedSurfaces.length > allowedSurfaces.size ||
    selectedMediums.length > allowedMediums.size ||
    selectedStyles.length > 20 ||
    selectedStyles.some((value) => value.length > 100) ||
    selectedColors.length > Object.keys(colorRules).length ||
    selectedColors.some((value) => !Object.hasOwn(colorRules, value))
  ) {
    return response.status(400).json({ error: "Too many or too-long filter values were provided." });
  }
  if (popular && popular !== "true") {
    return response.status(400).json({ error: "Popularity filter value is invalid." });
  }

  const selections = {
    query,
    categories: selectedCategories,
    surfaces: selectedSurfaces,
    mediums: selectedMediums,
    styles: selectedStyles,
    colors: selectedColors,
    popular: popular === "true",
  };
  const { values, whereSql } = buildPaintingConditions(selections);
  const offset = (page - 1) * limit;

  try {
    const countResult = await pool.query(
      `SELECT count(*)::integer AS total
       FROM paintings p
       LEFT JOIN artists a ON a.id = p.artist_id
       ${whereSql}`,
      values,
    );
    const rowsResult = await pool.query(
      `SELECT p.id, p.title, p.artist_id, a.name AS artist_name, p.year,
              p.surface, p.medium, p.category, p.style, p.description,
              p.image_url, p.dominant_colors, p.popularity, p.created_at,
              COALESCE((
                SELECT json_agg(json_build_object('id', t.id, 'name', t.name) ORDER BY t.name)
                FROM painting_tags pt
                JOIN tags t ON t.id = pt.tag_id
                WHERE pt.painting_id = p.id
              ), '[]'::json) AS tags
       FROM paintings p
       LEFT JOIN artists a ON a.id = p.artist_id
       ${whereSql}
       ORDER BY ${sortOptions.get(sort)}
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, limit, offset],
    );
    const total = countResult.rows[0].total;
    let suggestions = [];
    let suggestionReason = null;
    if (total === 0) {
      const relaxedSelections = {
        ...selections,
        categories: [...selections.categories],
        surfaces: [...selections.surfaces],
        mediums: [...selections.mediums],
        styles: [...selections.styles],
        colors: [...selections.colors],
      };
      const relaxableFilters = [
        ["mediums", "medium"],
        ["surfaces", "surface"],
        ["styles", "style"],
        ["colors", "colour"],
        ["categories", "category"],
        ["popular", "popularity"],
        ["query", "text search"],
      ];
      for (const [field, label] of relaxableFilters) {
        const selected = relaxedSelections[field];
        if (Array.isArray(selected) ? selected.length === 0 : !selected) continue;

        relaxedSelections[field] = Array.isArray(selected) ? [] : field === "query" ? "" : false;
        const relaxed = buildPaintingConditions(relaxedSelections);
        const relaxedCount = await pool.query(
          `SELECT count(*)::integer AS total
           FROM paintings p
           LEFT JOIN artists a ON a.id = p.artist_id
           ${relaxed.whereSql}`,
          relaxed.values,
        );
        if (relaxedCount.rows[0].total === 0) continue;

        const suggestionLimit = 4;
        const suggestionRows = await pool.query(
          `SELECT p.id, p.title, p.artist_id, a.name AS artist_name, p.year,
                  p.surface, p.medium, p.category, p.style, p.description,
                  p.image_url, p.dominant_colors, p.popularity, p.created_at,
                  COALESCE((
                    SELECT json_agg(json_build_object('id', t.id, 'name', t.name) ORDER BY t.name)
                    FROM painting_tags pt
                    JOIN tags t ON t.id = pt.tag_id
                    WHERE pt.painting_id = p.id
                  ), '[]'::json) AS tags
           FROM paintings p
           LEFT JOIN artists a ON a.id = p.artist_id
           ${relaxed.whereSql}
           ORDER BY ${sortOptions.get(sort)}
           LIMIT $${relaxed.values.length + 1}`,
          [...relaxed.values, suggestionLimit],
        );
        suggestions = suggestionRows.rows;
        suggestionReason = `Closest matches after relaxing the ${label} filter.`;
        break;
      }
    }

    return response.json({
      items: rowsResult.rows,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
      suggestions,
      suggestionReason,
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/:id/view", requireAuth, async (request, response, next) => {
  const { id } = request.params;
  if (!uuidPattern.test(id)) {
    return response.status(400).json({ error: "Painting ID is invalid." });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO views (user_id, painting_id)
       SELECT $1, p.id
       FROM paintings p
       WHERE p.id = $2
         AND NOT EXISTS (
           SELECT 1 FROM views v
           WHERE v.user_id = $1 AND v.painting_id = p.id
             AND v.viewed_at > now() - interval '5 minutes'
         )
       RETURNING id`,
      [request.user.id, id],
    );
    if (rows.length) return response.status(201).json({ recorded: true });

    const paintingExists = await pool.query("SELECT 1 FROM paintings WHERE id = $1", [id]);
    if (!paintingExists.rowCount) {
      return response.status(404).json({ error: "Painting not found." });
    }
    return response.json({ recorded: false });
  } catch (error) {
    return next(error);
  }
});

router.get("/:id/image", async (request, response, next) => {
  const { id } = request.params;
  if (!uuidPattern.test(id)) {
    return response.status(400).json({ error: "Painting ID is invalid." });
  }

  try {
    const { rows } = await pool.query(
      "SELECT image_data, content_type FROM painting_images WHERE painting_id = $1",
      [id],
    );
    if (!rows[0]) {
      return response.status(404).json({ error: "Painting image not found." });
    }

    return response
      .set("Content-Type", rows[0].content_type)
      .set("Cache-Control", "public, max-age=0, must-revalidate")
      .set("Cross-Origin-Resource-Policy", "cross-origin")
      .set("X-Content-Type-Options", "nosniff")
      .send(rows[0].image_data);
  } catch (error) {
    return next(error);
  }
});

router.get("/:id", async (request, response, next) => {
  const { id } = request.params;
  if (!uuidPattern.test(id)) {
    return response.status(400).json({ error: "Painting ID is invalid." });
  }

  try {
    const { rows } = await pool.query(
      `SELECT p.id, p.title, p.artist_id, a.name AS artist_name, a.era AS artist_era,
              a.bio AS artist_bio, p.year, p.surface, p.medium, p.category,
              p.secondary_categories, p.style, p.description, p.ai_summary,
              p.image_url, p.dominant_colors, p.popularity, p.created_at,
              COALESCE((
                SELECT json_agg(json_build_object('id', t.id, 'name', t.name) ORDER BY t.name)
                FROM painting_tags pt
                JOIN tags t ON t.id = pt.tag_id
                WHERE pt.painting_id = p.id
              ), '[]'::json) AS tags
       FROM paintings p
       LEFT JOIN artists a ON a.id = p.artist_id
       WHERE p.id = $1`,
      [id],
    );
    if (!rows[0]) {
      return response.status(404).json({ error: "Painting not found." });
    }

    const similarResult = await pool.query(
      `SELECT p.id, p.title, a.name AS artist_name, p.category, p.style,
              p.medium, p.surface, p.image_url, p.popularity
       FROM paintings p
       LEFT JOIN artists a ON a.id = p.artist_id
       WHERE p.category = $1 AND p.id <> $2
       ORDER BY p.popularity DESC, p.title ASC
       LIMIT 4`,
      [rows[0].category, id],
    );
    return response.json({ painting: rows[0], similar: similarResult.rows });
  } catch (error) {
    return next(error);
  }
});

export default router;
