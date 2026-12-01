import express from "express";
import helmet from "helmet";
import { timingSafeEqual, createHash } from "node:crypto";
import { config } from "./config";
import { query } from "./db";
import { requireAuth, roles, sessionMiddleware, verifyWrite } from "./auth";
import { errorHandler, HttpError } from "./errors";
import { authRouter } from "./routes/auth";
import { businessRouter } from "./routes/businesses";
import { contentRouter } from "./routes/content";
import { workspaceRouter } from "./routes/workspace";
import { billingRouter } from "./routes/billing";
import { adminRouter } from "./routes/admin";
import { extrasRouter } from "./routes/extras";
import { mediaRouter } from "./routes/media";
export function createApp(opts: { authRateLimitMax?: number } = {}) {
  let cleanupAt = 0;
  async function consume(key: string, limit: number, seconds: number) {
    const slot = Math.floor(Date.now() / (seconds * 1000));
    const row = await query(
      "INSERT INTO rate_limits(key,count,expires_at) VALUES($1,1,now()+($2||' seconds')::interval) ON CONFLICT(key) DO UPDATE SET count=rate_limits.count+1 RETURNING count",
      [key + ":" + slot, String(seconds)],
    );
    if (row.rows[0].count > limit)
      throw new HttpError(
        429,
        "Too many requests. Please wait before trying again.",
      );
  }
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", false);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      },
      crossOriginResourcePolicy: { policy: "same-origin" },
    }),
  );
  app.use("/api", (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.get("/api/health", async (_req, res) => {
    try {
      await query("SELECT 1");
      res.json({ status: "ok", service: "backend", database: "PostgreSQL" });
    } catch {
      res.status(503).json({ status: "unavailable" });
    }
  });
  app.use("/api", (req, _res, next) => {
    if (config.serviceToken) {
      const supplied = Buffer.from(
          String(req.headers["x-postplan-service"] || ""),
        ),
        expected = Buffer.from(config.serviceToken);
      if (
        supplied.length !== expected.length ||
        !timingSafeEqual(supplied, expected)
      )
        return next(
          new HttpError(401, "Private service authentication is required."),
        );
    }
    next();
  });
  app.use(express.json({ limit: "16kb" }));
  app.use(sessionMiddleware);
  app.use("/api", async (req, _res, next) => {
    try {
      if (Date.now() > cleanupAt) {
        cleanupAt = Date.now() + 300000;
        await query("DELETE FROM rate_limits WHERE expires_at<now()");
        await query("DELETE FROM sessions WHERE expires_at<now()");
      }
      if (req.path === "/auth/session")
        await consume("session:" + req.ip, opts.authRateLimitMax || 200, 900);
      if (req.user && !["GET", "HEAD", "OPTIONS"].includes(req.method))
        await consume("write:" + req.user.id, opts.authRateLimitMax || 120, 60);
      next();
    } catch (e) {
      next(e);
    }
  });
  app.use("/api", (req, _res, next) => {
    try {
      if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) verifyWrite(req);
      next();
    } catch (e) {
      next(e);
    }
  });
  app.use(
    "/api/auth",
    async (req, _res, next) => {
      try {
        if (
          ["POST"].includes(req.method) &&
          ["/login", "/register", "/recover"].includes(req.path)
        ) {
          await consume("auth-ip:" + req.ip, opts.authRateLimitMax || 150, 900);
          const identity = createHash("sha256")
            .update(
              String(req.body?.email || "local")
                .trim()
                .toLowerCase()
                .slice(0, 254),
            )
            .digest("hex");
          const key =
            "auth:" + identity + ":" + Math.floor(Date.now() / 900000);
          const r = await query(
            "INSERT INTO rate_limits(key,count,expires_at) VALUES($1,1,now()+interval '15 minutes') ON CONFLICT(key) DO UPDATE SET count=rate_limits.count+1 RETURNING count",
            [key],
          );
          if (r.rows[0].count > (opts.authRateLimitMax || 30))
            throw new HttpError(
              429,
              "Too many attempts. Try again in 15 minutes.",
            );
        }
        next();
      } catch (e) {
        next(e);
      }
    },
    authRouter,
  );
  app.use("/api/admin", requireAuth, roles("admin"), adminRouter);
  app.use("/api/businesses", requireAuth, businessRouter);
  app.use("/api/workspace", requireAuth, workspaceRouter);
  app.use("/api/billing", requireAuth, billingRouter);
  app.use("/api/media", requireAuth, mediaRouter);
  app.use("/api", requireAuth, extrasRouter, contentRouter);
  app.use((_req, res) =>
    res.status(404).json({ error: { message: "Endpoint not found." } }),
  );
  app.use(errorHandler);
  return app;
}
