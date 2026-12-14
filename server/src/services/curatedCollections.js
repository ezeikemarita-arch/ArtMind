import { pool } from "../db/pool.js";

const curatorId = "artmind-curator";
const collectionSize = 6;
const groupLimit = 3;
const staleAfterHours = 12;

const activityCte = `activity AS (
  SELECT CASE
           WHEN payload->>'paintingId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
           THEN (payload->>'paintingId')::uuid
           ELSE NULL
         END AS painting_id,
         count(*)::numeric AS events
  FROM events
  WHERE event_type IN ('painting_view', 'favorite_added')
    AND occurred_at >= now() - interval '30 days'
  GROUP BY 1
)`;

function groupQuery(field) {
  return `WITH ${activityCte},
  scored AS (
    SELECT p.id, p.${field} AS value, p.popularity,
           p.popularity * 0.6
             + COALESCE(activity.events, 0) * 4
             + (SELECT count(*) FROM favorites f WHERE f.painting_id = p.id) * 6
             + (SELECT count(*) FROM views v
                WHERE v.painting_id = p.id
                  AND v.viewed_at >= now() - interval '30 days') * 2 AS score
    FROM paintings p
    LEFT JOIN activity ON activity.painting_id = p.id
    WHERE p.${field} IS NOT NULL AND p.${field} <> ''
  )
  SELECT value, count(*)::integer AS painting_count, sum(score)::numeric AS group_score
  FROM scored
  GROUP BY value
  HAVING count(*) >= 2
  ORDER BY group_score DESC, value ASC
  LIMIT ${groupLimit}`;
}

function itemQuery(field) {
  return `WITH ${activityCte},
  scored AS (
    SELECT p.id, p.${field} AS value, p.popularity,
           p.popularity * 0.6
             + COALESCE(activity.events, 0) * 4
             + (SELECT count(*) FROM favorites f WHERE f.painting_id = p.id) * 6
             + (SELECT count(*) FROM views v
                WHERE v.painting_id = p.id
                  AND v.viewed_at >= now() - interval '30 days') * 2 AS score
    FROM paintings p
    LEFT JOIN activity ON activity.painting_id = p.id
    WHERE p.${field} IS NOT NULL AND p.${field} <> ''
  )
  SELECT p.id, p.title, a.name AS artist_name, p.category, p.style,
         p.medium, p.surface, p.image_url, p.dominant_colors, p.popularity,
         scored.score
  FROM scored
  JOIN paintings p ON p.id = scored.id
  LEFT JOIN artists a ON a.id = p.artist_id
  WHERE scored.value = $1
  ORDER BY scored.score DESC, p.popularity DESC, p.title ASC
  LIMIT ${collectionSize}`;
}

function collectionCopy(field, value) {
  if (field === "style") {
    return {
      title: `${value} highlights`,
      description: `AI-curated ${value} works ranked by engagement, popularity, and catalogue affinity.`,
    };
  }
  return {
    title: `${value} collection`,
    description: `AI-curated ${value.toLowerCase()} paintings ranked by engagement, popularity, and catalogue affinity.`,
  };
}

export async function refreshCuratedCollections() {
  const client = await pool.connect();
  let created = 0;
  try {
    await client.query("BEGIN");
    await client.query(
      "DELETE FROM collections WHERE rule->>'generatedBy' = $1",
      [curatorId],
    );

    for (const field of ["style", "category"]) {
      const { rows: groups } = await client.query(groupQuery(field));
      for (const group of groups) {
        const { rows: items } = await client.query(itemQuery(field), [group.value]);
        if (items.length < 2) continue;

        const { title, description } = collectionCopy(field, group.value);
        const { rows } = await client.query(
          `INSERT INTO collections (title, description, rule)
           VALUES ($1, $2, $3::jsonb)
           RETURNING id`,
          [
            title,
            description,
            JSON.stringify({
              type: field,
              value: group.value,
              strategy: "popularity+engagement+affinity",
              generatedBy: curatorId,
            }),
          ],
        );

        for (const [position, painting] of items.entries()) {
          await client.query(
            `INSERT INTO collection_paintings (collection_id, painting_id, position)
             VALUES ($1, $2, $3)`,
            [rows[0].id, painting.id, position],
          );
        }
        created += 1;
      }
    }

    await client.query("COMMIT");
    return created;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Could not roll back curated collections:", rollbackError.message);
    }
    throw error;
  } finally {
    client.release();
  }
}

let refreshInFlight = null;

export async function ensureCuratedCollections(maxAgeHours = staleAfterHours) {
  const { rows } = await pool.query(
    "SELECT max(generated_at) AS latest FROM collections WHERE rule->>'generatedBy' = $1",
    [curatorId],
  );
  const latest = rows[0]?.latest;
  if (latest && Date.now() - new Date(latest).getTime() < maxAgeHours * 60 * 60 * 1000) {
    return false;
  }

  if (!refreshInFlight) {
    refreshInFlight = refreshCuratedCollections().finally(() => {
      refreshInFlight = null;
    });
  }
  await refreshInFlight;
  return true;
}
