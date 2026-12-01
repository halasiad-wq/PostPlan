import { Router } from "express";
import { z } from "zod";
import {
  digest,
  hashPassword,
  newSession,
  requireAuth,
  secret,
  verifyPassword,
} from "../auth";
import { query, tx } from "../db";
import { HttpError } from "../errors";
import {
  email,
  loginSchema,
  password,
  registerSchema,
  text,
  uuid,
} from "../schemas";
import { entitlement } from "../workspace";
export const authRouter = Router();
const dummy = hashPassword("PostPlan timing placeholder");
authRouter.get("/session", async (req, res) => {
  const csrfToken = req.session?.csrf_token || (await newSession(res, null));
  res.json({
    user: req.user || null,
    csrfToken,
  });
});
authRouter.get("/me", requireAuth, (req, res) =>
  res.json({ user: req.user, csrfToken: req.session!.csrf_token }),
);
authRouter.post("/register", async (req, res) => {
  const body = registerSchema.parse(req.body),
    hash = await hashPassword(body.password),
    recoveryKey = secret();
  const user = await tx(async (c) => {
    let invite: any;
    if (body.inviteToken) {
      const preview = (
        await c.query(
          "SELECT workspace_id FROM team_invites WHERE token_hash=$1 AND email=$2",
          [digest(body.inviteToken), body.email],
        )
      ).rows[0];
      if (!preview)
        throw new HttpError(400, "The invitation is invalid or expired.");
      const workspace = (
        await c.query("SELECT status FROM workspaces WHERE id=$1 FOR UPDATE", [
          preview.workspace_id,
        ])
      ).rows[0];
      if (!workspace || workspace.status === "suspended")
        throw new HttpError(403, "This workspace cannot accept team members.");
      invite = (
        await c.query(
          "SELECT * FROM team_invites WHERE token_hash=$1 AND email=$2 AND expires_at>now() AND used_at IS NULL FOR UPDATE",
          [digest(body.inviteToken), body.email],
        )
      ).rows[0];
      if (!invite)
        throw new HttpError(400, "The invitation is invalid or expired.");
      const p = await entitlement(invite.workspace_id, c);
      const count = Number(
        (
          await c.query(
            "SELECT count(*) FROM users WHERE workspace_id=$1 AND active=true",
            [invite.workspace_id],
          )
        ).rows[0].count,
      );
      if (count >= p.member_limit)
        throw new HttpError(403, "This workspace has reached its team limit.");
    }
    const u = (
      await c.query(
        'INSERT INTO users(name,email,password_hash,role,workspace_id) VALUES($1,$2,$3,$4,$5) RETURNING id,email,name,role,workspace_id AS "workspaceId",plan',
        [
          body.name,
          body.email,
          hash,
          invite?.role || "owner",
          invite?.workspace_id || null,
        ],
      )
    ).rows[0];
    if (invite)
      await c.query("UPDATE team_invites SET used_at=now() WHERE id=$1", [
        invite.id,
      ]);
    else {
      const w = (
        await c.query(
          "INSERT INTO workspaces(owner_id,name) VALUES($1,$2) RETURNING id",
          [u.id, body.workspaceName || body.name + " workspace"],
        )
      ).rows[0];
      await c.query("UPDATE users SET workspace_id=$1 WHERE id=$2", [
        w.id,
        u.id,
      ]);
      await c.query(
        "INSERT INTO subscriptions(workspace_id,plan_id,status) VALUES($1,'free','active')",
        [w.id],
      );
      u.workspaceId = w.id;
    }
    await c.query(
      "INSERT INTO recovery_keys(user_id,token_hash) VALUES($1,$2)",
      [u.id, digest(recoveryKey)],
    );
    const csrfToken = await newSession(res, u.id, req.session?.token_hash, c);
    return { ...u, csrfToken };
  });
  res.status(201).json({ user, csrfToken: user.csrfToken, recoveryKey });
});
authRouter.post("/login", async (req, res) => {
  const body = loginSchema.parse(req.body);
  const preview = (
    await query(
      "SELECT password_hash FROM users WHERE email=$1 AND active=true",
      [body.email],
    )
  ).rows[0];
  if (
    !(await verifyPassword(
      body.password,
      preview?.password_hash || (await dummy),
    )) ||
    !preview
  )
    throw new HttpError(401, "Invalid email or password.", "BAD_CREDENTIALS");
  const csrfToken = await tx(async (c) => {
    const u = (
      await c.query(
        "SELECT * FROM users WHERE email=$1 AND active=true FOR UPDATE",
        [body.email],
      )
    ).rows[0];
    if (!u || !(await verifyPassword(body.password, u.password_hash)))
      throw new HttpError(401, "Invalid email or password.");
    return newSession(res, u.id, req.session?.token_hash, c);
  });
  res.json({ csrfToken });
});
authRouter.post("/logout", async (req, res) => {
  if (req.session)
    await query("DELETE FROM sessions WHERE token_hash=$1", [
      req.session.token_hash,
    ]);
  res.json({ csrfToken: await newSession(res, null) });
});
authRouter.post("/recover", async (req, res) => {
  const b = z
    .object({ email, key: z.string().regex(/^[a-f0-9]{64}$/), password })
    .strict()
    .parse(req.body);
  await tx(async (c) => {
    const u = (
      await c.query(
        "SELECT id FROM users WHERE email=$1 AND active=true FOR UPDATE",
        [b.email],
      )
    ).rows[0];
    if (!u) throw new HttpError(401, "The email or recovery key is incorrect.");
    const key = await c.query(
      "DELETE FROM recovery_keys WHERE user_id=$1 AND token_hash=$2 RETURNING user_id",
      [u.id, digest(b.key)],
    );
    if (!key.rowCount)
      throw new HttpError(401, "The email or recovery key is incorrect.");
    await c.query("UPDATE users SET password_hash=$1 WHERE id=$2", [
      await hashPassword(b.password),
      u.id,
    ]);
    await c.query("DELETE FROM sessions WHERE user_id=$1", [u.id]);
  });
  res.json({ message: "Password reset. You can sign in now." });
});
authRouter.post("/password", requireAuth, async (req, res) => {
  const b = z
    .object({ currentPassword: z.string().min(1).max(100), password })
    .strict()
    .parse(req.body);
  await tx(async (c) => {
    const u = (
      await c.query("SELECT password_hash FROM users WHERE id=$1 FOR UPDATE", [
        req.user!.id,
      ])
    ).rows[0];
    if (!(await verifyPassword(b.currentPassword, u.password_hash)))
      throw new HttpError(401, "Your current password is incorrect.");
    await c.query("UPDATE users SET password_hash=$1 WHERE id=$2", [
      await hashPassword(b.password),
      req.user!.id,
    ]);
    await c.query("DELETE FROM sessions WHERE user_id=$1 AND token_hash<>$2", [
      req.user!.id,
      req.session!.token_hash,
    ]);
  });
  res.json({
    message: "Password changed. Other sessions have been signed out.",
  });
});
authRouter.post("/recovery-key", requireAuth, async (req, res) => {
  const b = z.object({ password: z.string().min(1).max(100) }).parse(req.body);
  const key = secret();
  await tx(async (c) => {
    const u = (
      await c.query("SELECT password_hash FROM users WHERE id=$1 FOR UPDATE", [
        req.user!.id,
      ])
    ).rows[0];
    if (!(await verifyPassword(b.password, u.password_hash)))
      throw new HttpError(401, "Your password is incorrect.");
    await c.query(
      "INSERT INTO recovery_keys(user_id,token_hash) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET token_hash=EXCLUDED.token_hash,created_at=now()",
      [req.user!.id, digest(key)],
    );
  });
  res.json({ recoveryKey: key });
});
authRouter.get("/sessions", requireAuth, async (req, res) =>
  res.json(
    (
      await query(
        'SELECT id,created_at AS "createdAt",expires_at AS "expiresAt",token_hash=$2 AS current FROM sessions WHERE user_id=$1 AND expires_at>now() ORDER BY created_at DESC',
        [req.user!.id, req.session!.token_hash],
      )
    ).rows,
  ),
);
authRouter.delete("/sessions/:id", requireAuth, async (req, res) => {
  const r = await query(
    "DELETE FROM sessions WHERE id=$1 AND user_id=$2 AND token_hash<>$3",
    [uuid.parse(req.params.id), req.user!.id, req.session!.token_hash],
  );
  if (!r.rowCount)
    throw new HttpError(
      404,
      "Session not found, or it is the current session.",
    );
  res.status(204).end();
});
authRouter.post("/sessions/revoke-others", requireAuth, async (req, res) => {
  await query("DELETE FROM sessions WHERE user_id=$1 AND token_hash<>$2", [
    req.user!.id,
    req.session!.token_hash,
  ]);
  res.json({ message: "Other sessions have been signed out." });
});
authRouter.patch("/profile", requireAuth, async (req, res) => {
  const b = z
    .object({ name: text(2, 60) })
    .strict()
    .parse(req.body);
  await query("UPDATE users SET name=$1 WHERE id=$2", [b.name, req.user!.id]);
  res.json({ user: { ...req.user, name: b.name } });
});
authRouter.patch("/plan", requireAuth, () => {
  throw new HttpError(
    409,
    "Use the subscription checkout to change plans.",
    "CHECKOUT_REQUIRED",
  );
});
