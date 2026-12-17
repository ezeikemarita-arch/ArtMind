import cors from "cors";
import cookieParser from "cookie-parser";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { settings } from "./config/env.js";
import adminRouter from "./routes/admin.js";
import analyticsRouter from "./routes/analytics.js";
import authRouter from "./routes/auth.js";
import chatRouter from "./routes/chat.js";
import collectionsRouter from "./routes/collections.js";
import dashboardRouter from "./routes/dashboard.js";
import favoritesRouter from "./routes/favorites.js";
import paintingsRouter from "./routes/paintings.js";
import paintingExportsRouter from "./routes/paintingExports.js";
import healthRouter from "./routes/health.js";
import recommendationsRouter from "./routes/recommendations.js";
import recognitionRouter from "./routes/recognition.js";
import searchRouter from "./routes/search.js";
import { pool } from "./db/pool.js";
import { uploadsDirectory } from "./config/uploads.js";

const app = express();
app.set("trust proxy", 1);

app.use(helmet());
app.use(cors({ origin: settings.clientOrigin, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use(
  rateLimit({
    windowMs: 60 * 1000,
    limit: 100,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  }),
);

app.use("/health", healthRouter);
app.use("/uploads", express.static(uploadsDirectory, {
  dotfiles: "deny",
  fallthrough: false,
  maxAge: "1d",
}));
app.use("/api/auth", authRouter);
app.use("/api/analytics", analyticsRouter);
app.use("/api/chat", chatRouter);
app.use("/api/collections", collectionsRouter);
app.use("/api/favorites", favoritesRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/recommendations", recommendationsRouter);
app.use("/api/recognition", recognitionRouter);
app.use("/api/search", searchRouter);
app.use("/api/paintings", paintingExportsRouter);
app.use("/api/paintings", paintingsRouter);
app.use("/api/admin/paintings", adminRouter);

app.use((_request, response) => {
  return response.status(404).json({ error: "Not found" });
});

const expiredUploadCleanup = setInterval(() => {
  pool.query("DELETE FROM uploads WHERE expires_at <= now()").catch((error) => {
    console.error("Could not remove expired image analysis records:", error.message);
  });
}, 60 * 60 * 1000);
expiredUploadCleanup.unref();

app.use((error, _request, response, _next) => {
  if (error.code === "LIMIT_FILE_SIZE") {
    return response.status(413).json({ error: "Image must be 5 MB or smaller." });
  }
  if (error.code === "LIMIT_UNEXPECTED_FILE") {
    return response.status(400).json({ error: "Upload one image using the image field." });
  }
  console.error("Unhandled API error:", error.message);
  return response.status(500).json({ error: "Internal server error" });
});

export default app;
