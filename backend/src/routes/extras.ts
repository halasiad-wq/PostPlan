import { Router } from "express";
import { z } from "zod";
import { query, tx } from "../db";
import { HttpError } from "../errors";
import { writable } from "../auth";
import { PLATFORMS, text, uuid } from "../schemas";
import { audit, lockWorkspace, workspaceId } from "../workspace";
export const extrasRouter = Router();
const templateSchema = z
  .object({
    name: text(2, 80),
    category: text(1, 40),
    title: text(1, 120),
    caption: text(1, 2200),
    platform: z.enum(PLATFORMS),
    language: z.enum(["en", "ar"]).default("en"),
    image: z
      .string()
      .regex(/^\/images\/[a-z0-9-]+\.webp$/)
      .default("/images/creative-workspace.webp"),
  })
  .strict();
extrasRouter.get("/templates", async (req, res) =>
  res.json(
    (
      await query(
        "SELECT id,name,category,title,caption,platform,language,image,workspace_id IS NULL AS shared FROM templates WHERE workspace_id IS NULL OR workspace_id=$1 ORDER BY workspace_id NULLS FIRST,name",
        [workspaceId(req)],
      )
    ).rows,
  ),
);
extrasRouter.post("/templates", async (req, res) => {
  writable(req);
  const b = templateSchema.parse(req.body);
  const row = await tx(async (c) => {
    await lockWorkspace(c, req);
    const r = await c.query(
      "INSERT INTO templates(workspace_id,name,category,title,caption,platform,language,image) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *",
      [
        workspaceId(req),
        b.name,
        b.category,
        b.title,
        b.caption,
        b.platform,
        b.language,
        b.image,
      ],
    );
    await audit(c, workspaceId(req), req.user!.id, "Template saved", b.name);
    return r.rows[0];
  });
  res.status(201).json(row);
});
extrasRouter.put("/templates/:id", async (req, res) => {
  writable(req);
  const b = templateSchema.parse(req.body);
  const row = await tx(async (c) => {
    await lockWorkspace(c, req);
    const r = await c.query(
      "UPDATE templates SET name=$1,category=$2,title=$3,caption=$4,platform=$5,language=$6,image=$7 WHERE id=$8 AND workspace_id=$9 RETURNING *",
      [
        b.name,
        b.category,
        b.title,
        b.caption,
        b.platform,
        b.language,
        b.image,
        uuid.parse(req.params.id),
        workspaceId(req),
      ],
    );
    if (!r.rows[0]) throw new HttpError(404, "Custom template not found.");
    return r.rows[0];
  });
  res.json(row);
});
extrasRouter.delete("/templates/:id", async (req, res) => {
  writable(req);
  await tx(async (c) => {
    await lockWorkspace(c, req);
    const r = await c.query(
      "DELETE FROM templates WHERE id=$1 AND workspace_id=$2",
      [uuid.parse(req.params.id), workspaceId(req)],
    );
    if (!r.rowCount) throw new HttpError(404, "Custom template not found.");
  });
  res.status(204).end();
});
extrasRouter.get("/notifications", async (req, res) =>
  res.json(
    (
      await query(
        'SELECT id,title,body,link,read_at AS "readAt",created_at AS "createdAt" FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50',
        [req.user!.id],
      )
    ).rows,
  ),
);
extrasRouter.patch("/notifications/:id/read", async (req, res) => {
  const r = await query(
    "UPDATE notifications SET read_at=now() WHERE id=$1 AND user_id=$2 RETURNING id",
    [uuid.parse(req.params.id), req.user!.id],
  );
  if (!r.rowCount) throw new HttpError(404, "Notification not found.");
  res.json({ ok: true });
});
