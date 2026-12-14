import { settings } from "../src/config/env.js";
import { pool } from "../src/db/pool.js";

const flags = new Set(process.argv.slice(2));
const force = flags.has("--force");
const dryRun = flags.has("--dry-run");
const limitFlag = process.argv.slice(2).find((value) => value.startsWith("--limit="));
const limit = limitFlag ? Number(limitFlag.split("=")[1]) : null;

if (limitFlag && (!Number.isInteger(limit) || limit < 1)) {
  console.error("--limit must be a positive whole number.");
  process.exit(1);
}

const tagLimit = 5;

async function withRetry(operation, label, attempts = 3) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt < attempts) {
        console.warn(`${label} failed (attempt ${attempt}/${attempts}): ${error.message}`);
      }
    }
  }
  throw lastError;
}

async function fetchCandidates() {
  const filter = force ? "" : "WHERE COALESCE(tag_counts.tag_count, 0) = 0";
  const limitSql = limit ? `LIMIT ${limit}` : "";
  return withRetry(async () => {
    const { rows } = await pool.query(
      `SELECT p.id, p.title, COALESCE(tag_counts.tag_count, 0)::integer AS tag_count
       FROM paintings p
       JOIN painting_images pi ON pi.painting_id = p.id
       LEFT JOIN (
         SELECT painting_id, count(*) AS tag_count
         FROM painting_tags
         GROUP BY painting_id
       ) AS tag_counts ON tag_counts.painting_id = p.id
       ${filter}
       ORDER BY p.title ASC
       ${limitSql}`,
    );
    return rows;
  }, "Catalogue query");
}

async function fetchImage(painting) {
  return withRetry(async () => {
    const { rows } = await pool.query(
      "SELECT image_data, content_type FROM painting_images WHERE painting_id = $1",
      [painting.id],
    );
    if (!rows[0]) throw new Error("No stored image for this painting.");
    return rows[0];
  }, `Image query for ${painting.title}`);
}

async function requestTags(image) {
  const response = await fetch(
    `${settings.aiServiceUrl.replace(/\/+$/, "")}/tag`,
    {
      method: "POST",
      headers: { "Content-Type": image.content_type },
      body: image.image_data,
      signal: AbortSignal.timeout(300000),
    },
  );
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(payload?.error || `AI tagging failed with HTTP ${response.status}.`);
  }
  if (!Array.isArray(payload?.tags)) {
    throw new Error("AI tagging returned no tag list.");
  }

  const tags = payload.tags
    .filter((tag) => (
      tag
      && typeof tag.name === "string"
      && tag.name.trim()
      && Number.isFinite(tag.score)
      && tag.score >= 0
      && tag.score <= 1
    ))
    .slice(0, tagLimit);
  if (!tags.length) throw new Error("AI tagging returned no valid tags.");
  return tags;
}

async function saveTags(paintingId, tags) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (force) {
      await client.query(
        `DELETE FROM painting_tags pt
         USING tags t
         WHERE pt.tag_id = t.id
           AND pt.painting_id = $1
           AND t.source = 'ai'`,
        [paintingId],
      );
    }

    for (const tag of tags) {
      const name = tag.name.trim();
      const { rows } = await client.query(
        `INSERT INTO tags (name, source, confidence)
         VALUES ($1, 'ai', $2)
         ON CONFLICT (name) DO UPDATE
           SET confidence = CASE
             WHEN tags.source = 'ai'
             THEN GREATEST(COALESCE(tags.confidence, 0), EXCLUDED.confidence)
             ELSE tags.confidence
           END
         RETURNING id`,
        [name, tag.score],
      );
      await client.query(
        `INSERT INTO painting_tags (painting_id, tag_id)
         VALUES ($1, $2)
         ON CONFLICT DO NOTHING`,
        [paintingId, rows[0].id],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Could not roll back tag write:", rollbackError.message);
    }
    throw error;
  } finally {
    client.release();
  }
}

async function main() {
  const paintings = await fetchCandidates();
  if (!paintings.length) {
    console.log("No paintings need AI tags. Use --force to re-tag the catalogue.");
    return;
  }

  console.log(
    `Tagging ${paintings.length} painting(s) through ${settings.aiServiceUrl}`
    + `${dryRun ? " (dry run)" : ""}. The first request may download model weights.`,
  );

  let tagged = 0;
  let failed = 0;
  for (const [index, painting] of paintings.entries()) {
    const label = `[${index + 1}/${paintings.length}] ${painting.title}`;
    try {
      const image = await fetchImage(painting);
      const tags = await requestTags(image);
      if (dryRun) {
        console.log(`${label}: ${tags.map((tag) => tag.name).join(", ")}`);
      } else {
        await saveTags(painting.id, tags);
        console.log(`${label}: ${tags.map((tag) => tag.name).join(", ")}`);
      }
      tagged += 1;
    } catch (error) {
      failed += 1;
      console.error(`${label}: ${error.message}`);
    }
  }

  console.log(`Finished: ${tagged} tagged, ${failed} failed.`);
  if (failed) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error("Catalogue tagging failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
