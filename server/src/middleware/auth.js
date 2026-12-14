import jwt from "jsonwebtoken";
import { settings } from "../config/env.js";
import { pool } from "../db/pool.js";

const cookieName = "artmind_session";

export function createSessionCookie(userId) {
  if (!settings.jwtSecret || settings.jwtSecret.length < 32) {
    throw new Error("JWT_SECRET must be set to a random value of at least 32 characters.");
  }

  const token = jwt.sign({ sub: userId }, settings.jwtSecret, { expiresIn: "1h" });
  return {
    name: cookieName,
    token,
    options: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 1000,
      path: "/",
    },
  };
}

export function requireAuth(request, response, next) {
  const token = request.cookies?.[cookieName];

  if (!settings.jwtSecret || settings.jwtSecret.length < 32) {
    return response.status(503).json({ error: "Authentication is not configured." });
  }
  if (!token) {
    return response.status(401).json({ error: "Please sign in to continue." });
  }

  let payload;
  try {
    payload = jwt.verify(token, settings.jwtSecret);
  } catch {
    return response.status(401).json({ error: "Your session has expired. Please sign in again." });
  }

  if (typeof payload === "string" || typeof payload.sub !== "string") {
    return response.status(401).json({ error: "Please sign in to continue." });
  }

  pool
    .query("SELECT id, name, email, role FROM users WHERE id = $1", [payload.sub])
    .then(({ rows }) => {
      if (!rows[0]) {
        return response.status(401).json({ error: "Please sign in to continue." });
      }

      request.user = rows[0];
      return next();
    })
    .catch(next);
}

export function optionalAuth(request, _response, next) {
  const token = request.cookies?.[cookieName];
  if (!token || !settings.jwtSecret || settings.jwtSecret.length < 32) return next();

  let payload;
  try {
    payload = jwt.verify(token, settings.jwtSecret);
  } catch {
    return next();
  }
  if (typeof payload === "string" || typeof payload.sub !== "string") return next();

  pool
    .query("SELECT id, name, email, role FROM users WHERE id = $1", [payload.sub])
    .then(({ rows }) => {
      if (rows[0]) request.user = rows[0];
      return next();
    })
    .catch(next);
}

export function requireAdmin(request, response, next) {
  if (request.user?.role !== "admin") {
    return response.status(403).json({ error: "Administrator access is required." });
  }

  return next();
}

export function clearSessionCookie(response) {
  response.clearCookie(cookieName, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
}
