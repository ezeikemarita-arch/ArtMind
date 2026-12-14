import { createHash, randomBytes } from "node:crypto";
import { Router } from "express";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import nodemailer from "nodemailer";
import { settings } from "../config/env.js";
import { pool } from "../db/pool.js";
import {
  clearSessionCookie,
  createSessionCookie,
  requireAuth,
} from "../middleware/auth.js";

const router = Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
});
const resetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
});
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function configured(response) {
  if (!settings.jwtSecret || settings.jwtSecret.length < 32) {
    response.status(503).json({
      error: "Authentication is not configured. Add a random JWT_SECRET of at least 32 characters.",
    });
    return false;
  }
  return true;
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

router.post("/register", authLimiter, async (request, response, next) => {
  if (!configured(response)) return;

  const name = typeof request.body.name === "string" ? request.body.name.trim() : "";
  const email = typeof request.body.email === "string"
    ? request.body.email.trim().toLowerCase()
    : "";
  const password = typeof request.body.password === "string" ? request.body.password : "";

  if (name.length < 1 || name.length > 120 || !emailPattern.test(email) || email.length > 255) {
    return response.status(400).json({ error: "Enter a valid name and email address." });
  }
  if (password.length < 10 || Buffer.byteLength(password, "utf8") > 72) {
    return response.status(400).json({
      error: "Password must be at least 10 characters and no more than 72 bytes.",
    });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email, role`,
      [name, email, passwordHash],
    );
    const session = createSessionCookie(rows[0].id);
    response.cookie(session.name, session.token, session.options);
    return response.status(201).json({ user: publicUser(rows[0]) });
  } catch (error) {
    if (error.code === "23505") {
      return response.status(409).json({ error: "An account with that email already exists." });
    }
    return next(error);
  }
});

router.post("/login", authLimiter, async (request, response, next) => {
  if (!configured(response)) return;

  const email = typeof request.body.email === "string"
    ? request.body.email.trim().toLowerCase()
    : "";
  const password = typeof request.body.password === "string" ? request.body.password : "";

  if (!emailPattern.test(email) || email.length > 255 || !password || password.length > 72) {
    return response.status(400).json({ error: "Enter a valid email address and password." });
  }

  try {
    const { rows } = await pool.query(
      `SELECT id, name, email, role, password_hash, failed_login_attempts, locked_until
       FROM users WHERE email = $1`,
      [email],
    );
    const user = rows[0];
    if (!user) {
      await bcrypt.compare(password, "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy");
      return response.status(401).json({ error: "Email or password is incorrect." });
    }

    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      return response.status(429).json({ error: "Sign-in is temporarily locked. Try again later." });
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
      await pool.query(
        `UPDATE users
         SET failed_login_attempts = CASE
               WHEN locked_until IS NOT NULL AND locked_until <= now() THEN 1
               ELSE failed_login_attempts + 1
             END,
             locked_until = CASE
               WHEN (CASE
                 WHEN locked_until IS NOT NULL AND locked_until <= now() THEN 1
                 ELSE failed_login_attempts + 1
               END) >= 5 THEN now() + interval '15 minutes'
               ELSE NULL
             END
         WHERE id = $1`,
        [user.id],
      );
      return response.status(401).json({ error: "Email or password is incorrect." });
    }

    await pool.query(
      "UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = $1",
      [user.id],
    );
    const session = createSessionCookie(user.id);
    response.cookie(session.name, session.token, session.options);
    return response.json({ user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

router.post("/logout", (_request, response) => {
  clearSessionCookie(response);
  return response.status(204).end();
});

router.get("/me", requireAuth, (request, response) => {
  response.json({ user: publicUser(request.user) });
});

router.post("/password-reset/request", resetLimiter, async (request, response, next) => {
  const email = typeof request.body.email === "string"
    ? request.body.email.trim().toLowerCase()
    : "";

  if (!emailPattern.test(email) || email.length > 255) {
    return response.status(400).json({ error: "Enter a valid email address." });
  }
  if (!settings.smtpHost || !settings.smtpUser || !settings.smtpPassword || !settings.smtpFrom) {
    return response.status(503).json({
      error: "Password reset email is not configured. Add SMTP settings to the root .env file.",
    });
  }

  try {
    const { rows } = await pool.query("SELECT id FROM users WHERE email = $1", [email]);
    if (rows[0]) {
      const token = randomBytes(32).toString("hex");
      const tokenHash = createHash("sha256").update(token).digest("hex");
      const { rows: tokenRows } = await pool.query(
        `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
         VALUES ($1, $2, now() + interval '30 minutes')
         RETURNING id`,
        [rows[0].id, tokenHash],
      );

      let transport;
      try {
        transport = nodemailer.createTransport({
          host: settings.smtpHost,
          port: settings.smtpPort,
          secure: settings.smtpPort === 465,
          auth: { user: settings.smtpUser, pass: settings.smtpPassword },
          disableFileAccess: true,
          disableUrlAccess: true,
          connectionTimeout: 10000,
          greetingTimeout: 10000,
          socketTimeout: 20000,
        });
        const resetUrl = new URL("/reset-password", settings.clientOrigin);
        resetUrl.searchParams.set("token", token);
        await transport.sendMail({
          from: settings.smtpFrom,
          to: email,
          subject: "Reset your ArtMind password",
          text: `Use this link within 30 minutes to reset your ArtMind password: ${resetUrl}`,
        });
      } catch (error) {
        await pool.query("DELETE FROM password_reset_tokens WHERE id = $1", [tokenRows[0].id]);
        console.error("Password reset email could not be sent:", error.message);
        return response.status(503).json({ error: "Password reset email could not be sent." });
      } finally {
        if (transport) transport.close();
      }
    }

    return response.status(202).json({
      message: "If an account exists for that email, a password reset link has been sent.",
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/password-reset/complete", resetLimiter, async (request, response, next) => {
  const token = typeof request.body.token === "string" ? request.body.token : "";
  const password = typeof request.body.password === "string" ? request.body.password : "";
  if (!/^[a-f0-9]{64}$/i.test(token)) {
    return response.status(400).json({ error: "The reset link is invalid or expired." });
  }
  if (password.length < 10 || Buffer.byteLength(password, "utf8") > 72) {
    return response.status(400).json({
      error: "Password must be at least 10 characters and no more than 72 bytes.",
    });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const { rows } = await client.query(
      `UPDATE password_reset_tokens
       SET used_at = now()
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()
       RETURNING user_id`,
      [tokenHash],
    );
    if (!rows[0]) {
      await client.query("ROLLBACK");
      return response.status(400).json({ error: "The reset link is invalid or expired." });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await client.query(
      `UPDATE users
       SET password_hash = $1, failed_login_attempts = 0, locked_until = NULL
       WHERE id = $2`,
      [passwordHash, rows[0].user_id],
    );
    await client.query("COMMIT");
    return response.json({ message: "Password reset. You can now sign in." });
  } catch (error) {
    await client.query("ROLLBACK");
    return next(error);
  } finally {
    client.release();
  }
});

export default router;
