import { Router } from "express";
import { query, tx } from "../db";
import { HttpError } from "../errors";
import { businessSchema, uuid } from "../schemas";
import { roles, writable } from "../auth";
import { audit, entitlement, lockWorkspace, workspaceId } from "../workspace";
export const businessRouter = Router();
const COLS =
  'id,name,type,audience,platform,description,color,image,created_at AS "createdAt"';
businessRouter.get("/", async (req, res) =>
  res.json(
    (
      await query(
        `SELECT ${COLS} FROM businesses WHERE workspace_id=$1 ORDER BY created_at`,
        [workspaceId(req)],
      )
    ).rows,
  ),
);
businessRouter.post("/", roles("owner"), async (req, res) => {
  writable(req);
  const b = businessSchema.parse(req.body);
  const out = await tx(async (c) => {
    await lockWorkspace(c, req);
    const p = await entitlement(workspaceId(req), c);
    const count = Number(
      (
        await c.query("SELECT count(*) FROM businesses WHERE workspace_id=$1", [
          workspaceId(req),
        ])
      ).rows[0].count,
    );
    if (count >= p.business_limit)
      throw new HttpError(
        403,
        "Your plan has reached its brand limit.",
        "PLAN_LIMIT",
      );
    const row = (
      await c.query(
        `INSERT INTO businesses(user_id,workspace_id,name,type,audience,platform,description,color,image) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING ${COLS}`,
        [
          req.user!.id,
          workspaceId(req),
          b.name,
          b.type,
          b.audience,
          b.platform,
          b.description,
          b.color,
          b.image,
        ],
      )
    ).rows[0];
    await audit(c, workspaceId(req), req.user!.id, "Brand created", b.name);
    return row;
  });
  res.status(201).json(out);
});
businessRouter.put("/:id", roles("owner"), async (req, res) => {
  writable(req);
  const b = businessSchema.parse(req.body);
  const out = await tx(async (c) => {
    await lockWorkspace(c, req);
    const r = await c.query(
      `UPDATE businesses SET name=$1,type=$2,audience=$3,platform=$4,description=$5,color=$6,image=$7 WHERE id=$8 AND workspace_id=$9 RETURNING ${COLS}`,
      [
        b.name,
        b.type,
        b.audience,
        b.platform,
        b.description,
        b.color,
        b.image,
        uuid.parse(req.params.id),
        workspaceId(req),
      ],
    );
    if (!r.rows[0]) throw new HttpError(404, "Brand not found.");
    await audit(c, workspaceId(req), req.user!.id, "Brand updated", b.name);
    return r.rows[0];
  });
  res.json(out);
});
businessRouter.delete("/:id", roles("owner"), async (req, res) => {
  writable(req);
  await tx(async (c) => {
    await lockWorkspace(c, req);
    const r = await c.query(
      "DELETE FROM businesses WHERE id=$1 AND workspace_id=$2 RETURNING name",
      [uuid.parse(req.params.id), workspaceId(req)],
    );
    if (!r.rowCount) throw new HttpError(404, "Brand not found.");
    await audit(
      c,
      workspaceId(req),
      req.user!.id,
      "Brand deleted",
      r.rows[0].name,
    );
  });
  res.status(204).end();
});
