import { Router } from "express";
import { z } from "zod";
import { roles, secret, digest, writable } from "../auth";
import { query, tx } from "../db";
import { HttpError } from "../errors";
import { email, text, uuid } from "../schemas";
import { audit, entitlement, lockWorkspace, workspaceId } from "../workspace";
export const workspaceRouter = Router();
workspaceRouter.get("/", async (req, res) => {
  const row = (
    await query(
      'SELECT id,name,status,review_note AS "reviewNote",created_at AS "createdAt" FROM workspaces WHERE id=$1',
      [workspaceId(req)],
    )
  ).rows[0];
  res.json(row);
});
workspaceRouter.patch("/", roles("owner"), async (req, res) => {
  const b = z
    .object({ name: text(2, 80) })
    .strict()
    .parse(req.body);
  await tx(async (c) => {
    await lockWorkspace(c, req);
    await c.query("UPDATE workspaces SET name=$1 WHERE id=$2", [
      b.name,
      workspaceId(req),
    ]);
    await audit(c, workspaceId(req), req.user!.id, "Workspace renamed", b.name);
  });
  res.json({ message: "Workspace updated." });
});
workspaceRouter.post("/resubmit", roles("owner"), async (req, res) => {
  await tx(async (c) => {
    const w = await lockWorkspace(c, req);
    if (w.status !== "rejected")
      throw new HttpError(
        409,
        "Only a rejected application can be resubmitted.",
      );
    await c.query(
      "UPDATE workspaces SET status='pending',review_note='' WHERE id=$1",
      [w.id],
    );
    await audit(c, w.id, req.user!.id, "Workspace resubmitted");
  });
  res.json({ message: "Your application is pending review." });
});
workspaceRouter.get("/team", roles("owner"), async (req, res) => {
  const wid = workspaceId(req);
  res.json({
    members: (
      await query(
        'SELECT id,name,email,role,active,created_at AS "createdAt" FROM users WHERE workspace_id=$1 ORDER BY created_at',
        [wid],
      )
    ).rows,
    invites: (
      await query(
        'SELECT id,email,role,expires_at AS "expiresAt",used_at AS "usedAt" FROM team_invites WHERE workspace_id=$1 ORDER BY created_at DESC',
        [wid],
      )
    ).rows,
  });
});
workspaceRouter.post("/invites", roles("owner"), async (req, res) => {
  writable(req);
  const b = z
    .object({ email, role: z.enum(["editor", "viewer"]) })
    .strict()
    .parse(req.body);
  const token = secret();
  const out = await tx(async (c) => {
    await lockWorkspace(c, req);
    const wid = workspaceId(req),
      p = await entitlement(wid, c);
    const count = Number(
      (
        await c.query(
          "SELECT count(*) FROM users WHERE workspace_id=$1 AND active=true",
          [wid],
        )
      ).rows[0].count,
    );
    if (count >= p.member_limit)
      throw new HttpError(403, "Your plan has reached its team limit.");
    if (
      (await c.query("SELECT id FROM users WHERE email=$1", [b.email])).rowCount
    )
      throw new HttpError(
        409,
        "This email already belongs to an account. Use a new email for the invitation.",
      );
    await c.query(
      "DELETE FROM team_invites WHERE workspace_id=$1 AND email=$2 AND used_at IS NULL",
      [wid, b.email],
    );
    const row = (
      await c.query(
        "INSERT INTO team_invites(workspace_id,email,role,token_hash,expires_at) VALUES($1,$2,$3,$4,now()+interval '7 days') RETURNING id",
        [wid, b.email, b.role, digest(token)],
      )
    ).rows[0];
    await audit(c, wid, req.user!.id, "Team invitation created", b.email);
    return row;
  });
  res.status(201).json({
    id: out.id,
    token,
    joinPath: "/join?token=" + token,
    email: b.email,
    role: b.role,
    message: "Copy this invitation link. No email is sent.",
  });
});
workspaceRouter.delete("/invites/:id", roles("owner"), async (req, res) => {
  writable(req);
  const r = await query(
    "DELETE FROM team_invites WHERE id=$1 AND workspace_id=$2",
    [uuid.parse(req.params.id), workspaceId(req)],
  );
  if (!r.rowCount) throw new HttpError(404, "Invitation not found.");
  res.status(204).end();
});
workspaceRouter.delete("/members/:id", roles("owner"), async (req, res) => {
  await tx(async (c) => {
    await lockWorkspace(c, req);
    const r = await c.query(
      "UPDATE users SET active=false WHERE id=$1 AND workspace_id=$2 AND role IN ('editor','viewer') RETURNING id,email",
      [uuid.parse(req.params.id), workspaceId(req)],
    );
    if (!r.rowCount) throw new HttpError(404, "Team member not found.");
    await c.query("DELETE FROM sessions WHERE user_id=$1", [r.rows[0].id]);
    await audit(
      c,
      workspaceId(req),
      req.user!.id,
      "Team member deactivated",
      r.rows[0].email,
    );
  });
  res.status(204).end();
});
workspaceRouter.get("/activity", async (req, res) =>
  res.json(
    (
      await query(
        'SELECT a.id,a.action,a.detail,a.created_at AS "createdAt",u.name AS actor FROM activity a LEFT JOIN users u ON u.id=a.actor_id WHERE a.workspace_id=$1 ORDER BY a.created_at DESC LIMIT 100',
        [workspaceId(req)],
      )
    ).rows,
  ),
);
