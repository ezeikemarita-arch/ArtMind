import { config } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../../");
config({ path: resolve(projectRoot, ".env") });

export const settings = {
  port: Number(process.env.SERVER_PORT || 3000),
clientOrigin: process.env.CLIENT_ORIGIN || "https://artmind-nine.vercel.app",
  aiServiceUrl: process.env.AI_SERVICE_URL || "http://127.0.0.1:5000",
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  smtpHost: process.env.SMTP_HOST,
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpUser: process.env.SMTP_USER,
  smtpPassword: process.env.SMTP_PASSWORD,
  smtpFrom: process.env.SMTP_FROM,
};
