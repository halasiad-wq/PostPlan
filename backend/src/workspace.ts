import type { PoolClient } from "pg";
import type { Request } from "express";
import { query } from "./db";
import { HttpError } from "./errors";
export function workspaceId(req: Request) {
  if (!req.user?.workspaceId)
    throw new HttpError(403, "A business workspace is required.");
  return req.user.workspaceId;
}
export async function lockWorkspace(c: PoolClient, req: Request) {
  const id = workspaceId(req);
  const w = (
    await c.query("SELECT * FROM workspaces WHERE id=$1 FOR UPDATE", [id])
  ).rows[0];
  const u = (
    await c.query(
      "SELECT role,workspace_id FROM users WHERE id=$1 AND active=true",
      [req.user!.id],
    )
  ).rows[0];
  if (
    !w ||
    !u ||
    u.workspace_id !== id ||
    !["owner", "editor"].includes(u.role)
  )
    throw new HttpError(403, "Workspace access is unavailable.");
  if (w.status === "suspended")
    throw new HttpError(403, "This workspace is suspended.");
  return w;
}
export async function entitlement(id: string, c?: PoolClient) {
  const run = c ? c.query.bind(c) : query;
  const r = await run(
    `SELECT p.*,s.status AS "subscriptionStatus",s.period_end AS "periodEnd",s.cancel_at_period_end AS "cancelAtPeriodEnd" FROM subscriptions s JOIN plans p ON p.id=CASE WHEN (s.period_end IS NULL OR s.period_end>now()) AND s.status IN ('active','trialing','cancelled') THEN s.plan_id ELSE 'free' END WHERE s.workspace_id=$1`,
    [id],
  );
  if (!r.rows[0]) throw new HttpError(404, "Subscription not found.");
  return r.rows[0];
}
export async function usage(id: string, c?: PoolClient) {
  const run = c ? c.query.bind(c) : query;
  return Number(
    (
      await run(
        "SELECT count(*) FROM usage_events WHERE workspace_id=$1 AND created_at>=date_trunc('month',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'",
        [id],
      )
    ).rows[0].count,
  );
}
export async function audit(
  c: PoolClient,
  id: string | null,
  actor: string,
  action: string,
  detail = "",
) {
  await c.query(
    "INSERT INTO activity(workspace_id,actor_id,action,detail) VALUES($1,$2,$3,$4)",
    [id, actor, action, detail],
  );
}
export async function notify(
  c: PoolClient,
  userId: string,
  title: string,
  body: string,
  link = "/",
) {
  await c.query(
    "INSERT INTO notifications(user_id,title,body,link) VALUES($1,$2,$3,$4)",
    [userId, title, body, link],
  );
}
