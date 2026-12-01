import { Router } from "express";
import { z } from "zod";
import { query, tx } from "../db";
import { uuid, text } from "../schemas";
import { audit, notify } from "../workspace";
import { HttpError } from "../errors";
export const adminRouter = Router();
adminRouter.get("/", async (_req, res) => {
  const [workspaces, users, invoices, counts] = await Promise.all([
    query(
      `SELECT w.*,u.name AS "ownerName",u.email AS "ownerEmail",s.plan_id AS plan,s.status AS "subscriptionStatus",s.period_end AS "periodEnd",(SELECT count(*) FROM businesses b WHERE b.workspace_id=w.id) AS brands,(SELECT count(*) FROM posts p WHERE p.workspace_id=w.id) AS posts FROM workspaces w JOIN users u ON u.id=w.owner_id JOIN subscriptions s ON s.workspace_id=w.id ORDER BY w.created_at DESC`,
    ),
    query(
      'SELECT id,name,email,role,active,created_at AS "createdAt" FROM users ORDER BY created_at DESC',
    ),
    query(
      'SELECT i.*,w.name AS "workspaceName" FROM invoices i JOIN workspaces w ON w.id=i.workspace_id ORDER BY i.created_at DESC LIMIT 100',
    ),
    query(
      "SELECT (SELECT count(*) FROM users) AS users,(SELECT count(*) FROM workspaces) AS workspaces,(SELECT count(*) FROM posts) AS posts,(SELECT coalesce(sum(amount),0) FROM invoices) AS revenue",
    ),
  ]);
  res.json({
    workspaces: workspaces.rows,
    users: users.rows,
    invoices: invoices.rows,
    counts: counts.rows[0],
    simulated: true,
  });
});
adminRouter.post("/workspaces/:id/review", async (req, res) => {
  const b = z
    .object({
      status: z.enum(["approved", "rejected", "suspended"]),
      note: text(0, 500).default(""),
    })
    .strict()
    .parse(req.body);
  await tx(async (c) => {
    const w = (
      await c.query("SELECT * FROM workspaces WHERE id=$1 FOR UPDATE", [
        uuid.parse(req.params.id),
      ])
    ).rows[0];
    if (!w) throw new HttpError(404, "Workspace not found.");
    await c.query(
      "UPDATE workspaces SET status=$1,review_note=$2 WHERE id=$3",
      [b.status, b.note, w.id],
    );
    await audit(c, w.id, req.user!.id, "Platform review: " + b.status, b.note);
    await notify(
      c,
      w.owner_id,
      "Workspace review",
      b.status + (b.note ? ": " + b.note : ""),
      "/settings",
    );
  });
  res.json({ message: "Workspace review saved." });
});
adminRouter.get("/activity", async (_req, res) =>
  res.json(
    (
      await query(
        "SELECT a.*,u.name AS actor,w.name AS workspace FROM activity a LEFT JOIN users u ON u.id=a.actor_id LEFT JOIN workspaces w ON w.id=a.workspace_id ORDER BY a.created_at DESC LIMIT 100",
      )
    ).rows,
  ),
);
