import { settings } from "../config/env.js";
import { pool } from "../db/pool.js";

export class AiSummaryUnavailableError extends Error {}

function summaryDetails(painting) {
  return {
    title: painting.title || "",
    artist: painting.artist_name || "",
    era: painting.artist_era || "",
    year: painting.year ? String(painting.year) : "",
    category: painting.category || "",
    style: painting.style || "",
    medium: painting.medium || "",
    surface: painting.surface || "",
    description: (painting.description || "").slice(0, 3000),
    artistBio: (painting.artist_bio || "").slice(0, 1000),
  };
}

export async function getAiSummary(painting) {
  const cachedSummary = typeof painting.ai_summary === "string"
    ? painting.ai_summary.trim()
    : "";
  if (cachedSummary) return cachedSummary;

  let response;
  try {
    response = await fetch(
      `${settings.aiServiceUrl.replace(/\/+$/, "")}/summarize`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(summaryDetails(painting)),
        signal: AbortSignal.timeout(180000),
      },
    );
  } catch (error) {
    if (
      error instanceof TypeError
      || (error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name))
    ) {
      throw new AiSummaryUnavailableError(
        "The local AI summary service is unavailable. Check that it is running and the model has downloaded.",
      );
    }
    throw error;
  }

  const payload = await response.json().catch(() => null);
  if (
    !response.ok
    || typeof payload?.summary !== "string"
    || !payload.summary.trim()
    || payload.summary.length > 1200
  ) {
    throw new AiSummaryUnavailableError(
      typeof payload?.error === "string"
        ? payload.error
        : "The AI summary service returned an invalid response.",
    );
  }

  const summary = payload.summary.trim();
  const saved = await pool.query(
    `UPDATE paintings
     SET ai_summary = $2
     WHERE id = $1 AND (ai_summary IS NULL OR btrim(ai_summary) = '')
     RETURNING ai_summary`,
    [painting.id, summary],
  );
  if (saved.rows[0]) return saved.rows[0].ai_summary;

  const existing = await pool.query(
    "SELECT ai_summary FROM paintings WHERE id = $1",
    [painting.id],
  );
  return existing.rows[0]?.ai_summary?.trim() || summary;
}
