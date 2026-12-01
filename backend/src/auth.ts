import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import type { Request, Response, NextFunction } from "express";
import type { PoolClient } from "pg";
import { query } from "./db";
import { config } from "./config";
import { HttpError } from "./errors";
export type Role = "admin" | "owner" | "editor" | "viewer";
export interface User {
  id: string;
  email: string;
  name: string;
  plan: string;
  role: Role;
  workspaceId: string | null;
  workspaceName: string | null;
  workspaceStatus: string | null;
}
declare global {
  namespace Express {
    interface Request {
      user?: User;
      session?: {
        token_hash: string;
        csrf_token: string;
        user_id: string | null;
      };
    }
  }
}
export const COOKIE = "postplan_session";
export const secret = () => randomBytes(32).toString("hex");
export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const hashPassword = (value: string) => bcrypt.hash(value, 12);
export const verifyPassword = (value: string, hash: string) =>
  bcrypt.compare(value, hash);
export function parseCookie(req: Request) {
  try {
    return decodeURIComponent(
      (req.headers.cookie || "")
        .split(";")
        .map((s) => s.trim())
        .find((s) => s.startsWith(COOKIE + "="))
        ?.slice(COOKIE.length + 1) || "",
    );
  } catch {
    return "";
  }
}
export async function sessionMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  try {
    const token = parseCookie(req);
    if (/^[a-f0-9]{64}$/.test(token)) {
      const r = await query(
        `SELECT s.*,u.id,u.email,u.name,u.role,u.workspace_id AS "workspaceId",w.name AS "workspaceName",w.status AS "workspaceStatus",CASE WHEN sub.plan_id IS NOT NULL AND (sub.period_end IS NULL OR sub.period_end>now()) AND sub.status IN ('active','trialing','cancelled') THEN sub.plan_id ELSE 'free' END AS plan FROM sessions s LEFT JOIN users u ON u.id=s.user_id AND u.active=true LEFT JOIN workspaces w ON w.id=u.workspace_id LEFT JOIN subscriptions sub ON sub.workspace_id=w.id WHERE s.token_hash=$1 AND s.expires_at>now()`,
        [digest(token)],
      );
      if (r.rows[0]) {
        req.session = r.rows[0];
        if (r.rows[0].id)
          req.user = {
            id: r.rows[0].id,
            email: r.rows[0].email,
            name: r.rows[0].name,
            role: r.rows[0].role,
            workspaceId: r.rows[0].workspaceId,
            workspaceName: r.rows[0].workspaceName,
            workspaceStatus: r.rows[0].workspaceStatus,
            plan: r.rows[0].plan,
          };
      }
    }
    next();
  } catch (e) {
    next(e);
  }
}
export async function newSession(
  res: Response,
  userId: string | null,
  previous?: string,
  c?: PoolClient,
) {
  const run = c ? c.query.bind(c) : query;
  const token = secret(),
    csrfToken = secret();
  await run(
    "INSERT INTO sessions(token_hash,user_id,csrf_token,expires_at) VALUES($1,$2,$3,now()+($4||' hours')::interval)",
    [digest(token), userId, csrfToken, String(config.sessionHours)],
  );
  if (previous)
    await run("DELETE FROM sessions WHERE token_hash=$1", [previous]);
  if (userId)
    await run(
      "DELETE FROM sessions WHERE token_hash IN (SELECT token_hash FROM sessions WHERE user_id=$1 AND token_hash<>$2 ORDER BY created_at DESC,token_hash DESC OFFSET $3)",
      [userId, digest(token), config.maxSessions - 1],
    );
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: config.cookieSecure,
    path: "/",
    maxAge: config.sessionHours * 3600000,
  });
  return csrfToken;
}
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.user)
    return next(new HttpError(401, "Please sign in.", "AUTH_REQUIRED"));
  next();
}
export function roles(...allowed: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new HttpError(401, "Please sign in."));
    if (!allowed.includes(req.user.role))
      return next(new HttpError(403, "Your role cannot perform this action."));
    next();
  };
}
export function verifyWrite(req: Request) {
  const host = String(
    req.headers["x-postplan-original-host"] || req.headers.host || "",
  );
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  const expected = config.appOrigin || (local ? "http://" + host : "");
  if (
    !expected ||
    req.headers.origin !== expected ||
    req.headers["sec-fetch-site"] === "cross-site"
  )
    throw new HttpError(
      403,
      "This request must come from PostPlan.",
      "BAD_ORIGIN",
    );
  const given = Buffer.from(String(req.headers["x-csrf-token"] || "")),
    wanted = Buffer.from(req.session?.csrf_token || "");
  if (
    !wanted.length ||
    given.length !== wanted.length ||
    !timingSafeEqual(given, wanted)
  )
    throw new HttpError(403, "Refresh the page and try again.", "BAD_CSRF");
}
export function writable(req: Request) {
  if (!req.user || !["owner", "editor"].includes(req.user.role))
    throw new HttpError(403, "Your role has read-only access.");
  if (req.user.workspaceStatus === "suspended")
    throw new HttpError(403, "This workspace is suspended.");
}
