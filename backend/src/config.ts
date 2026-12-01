import "dotenv/config";
import path from "node:path";
export function validateEnvironment(env: NodeJS.ProcessEnv = process.env) {
  if (!env.DATABASE_URL)
    throw new Error(
      "Use npm run dev from the project root for automatic local PostgreSQL.",
    );
  const url = new URL(env.DATABASE_URL);
  if (!["postgres:", "postgresql:"].includes(url.protocol))
    throw new Error("DATABASE_URL must use PostgreSQL.");
  if (
    env.PORT &&
    (!/^\d+$/.test(env.PORT) || +env.PORT < 1 || +env.PORT > 65535)
  )
    throw new Error("PORT must be valid.");
  for (const key of ["SESSION_TTL_HOURS", "SESSION_MAX_ACTIVE"])
    if (
      env[key] &&
      (!/^\d+$/.test(env[key]!) || +env[key]! < 1 || +env[key]! > 168)
    )
      throw new Error(key + " is invalid.");
  if (
    Object.keys(env).some((k) =>
      /^VITE_.*(SECRET|TOKEN|PASSWORD|API_KEY|DATABASE)/i.test(k),
    )
  )
    throw new Error("Do not expose secrets through VITE_ variables.");
  if (env.APP_ORIGIN) {
    const o = new URL(env.APP_ORIGIN);
    if (o.origin !== env.APP_ORIGIN)
      throw new Error("APP_ORIGIN must be an origin without a path.");
  }
}
validateEnvironment();
export const config = {
  port: Number(process.env.PORT || 8081),
  host: process.env.HOST || "127.0.0.1",
  databaseUrl: process.env.DATABASE_URL!,
  serviceToken: process.env.INTERNAL_API_TOKEN || "",
  appOrigin: process.env.APP_ORIGIN || "",
  cookieSecure: process.env.COOKIE_SECURE === "true",
  sessionHours: Number(process.env.SESSION_TTL_HOURS || 8),
  maxSessions: Number(process.env.SESSION_MAX_ACTIVE || 5),
  uploadDir: path.resolve(process.env.UPLOAD_DIR || ".data/uploads"),
};
