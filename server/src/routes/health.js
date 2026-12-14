import { Router } from "express";
import { pool } from "../db/pool.js";
import { settings } from "../config/env.js";

const router = Router();

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function checkDatabase() {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      await pool.query("SELECT 1");
      return "ok";
    } catch (error) {
      if (attempt === 3) {
        console.error("Neon health check failed after retries:", error.message);
        return "unavailable";
      }

      await wait(250 * attempt);
    }
  }

  return "unavailable";
}

async function checkAiService() {
  try {
    const aiResponse = await fetch(`${settings.aiServiceUrl}/health`, {
      signal: AbortSignal.timeout(15000),
    });
    const aiStatus = await aiResponse.json();
    return aiResponse.ok ? aiStatus : "unavailable";
  } catch (error) {
    console.error("AI service health check failed:", error.message);
    return "unavailable";
  }
}

router.get("/", async (_request, response) => {
  const [database, aiService] = await Promise.all([
    checkDatabase(),
    checkAiService(),
  ]);
  const status = {
    service: "artmind-api",
    database,
    aiService,
  };

  const healthy =
    status.database === "ok" &&
    typeof status.aiService === "object" &&
    status.aiService.status === "ok";

  response.status(healthy ? 200 : 503).json({
    status: healthy ? "ok" : "degraded",
    ...status,
  });
});

export default router;
