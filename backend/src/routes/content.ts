import { Router } from "express";
import type { Request } from "express";
import type { PoolClient } from "pg";
import { query, tx } from "../db";
import { HttpError } from "../errors";
import { generateWeek, mondayOf } from "../generator";
import {
  generateSchema,
  metricsSchema,
  postCreateSchema,
  postListQuery,
  postPatchSchema,
  uuid,
} from "../schemas";
import { roles, writable } from "../auth";
import {
  audit,
  entitlement,
  lockWorkspace,
  notify,
  usage,
  workspaceId,
} from "../workspace";
export const contentRouter = Router();
export const POST_SELECT = `SELECT p.id,p.business_id AS "businessId",b.name AS "businessName",b.image AS "businessImage",b.color AS "businessColor",p.day_of_week AS "dayOfWeek",to_char(p.week_start,'YYYY-MM-DD') AS "weekStart",to_char(p.week_start+p.day_of_week,'YYYY-MM-DD') AS date,p.title,p.caption,p.platform,p.promotion,p.status,p.likes,p.comments,p.reach,p.likes+p.comments AS engagement,p.hashtags,p.language,p.media_id AS "mediaId",p.created_at AS "createdAt",p.updated_at AS "updatedAt",u.name AS "authorName" FROM posts p JOIN businesses b ON b.id=p.business_id LEFT JOIN users u ON u.id=p.user_id`;
export async function getPost(id: string, wid: string, c?: PoolClient) {
  const r = await (c ? c.query.bind(c) : query)(
    POST_SELECT + " WHERE p.id=$1 AND p.workspace_id=$2",
    [id, wid],
  );
  if (!r.rows[0]) throw new HttpError(404, "Post not found.");
  return r.rows[0];
}
export async function getBusiness(id: string, wid: string, c?: PoolClient) {
  const r = await (c ? c.query.bind(c) : query)(
    "SELECT * FROM businesses WHERE id=$1 AND workspace_id=$2",
    [id, wid],
  );
  if (!r.rows[0]) throw new HttpError(404, "Brand not found.");
  return r.rows[0];
}
export const monthlyUsage = usage;
async function checkStatus(req: Request, status: string, w: any) {
  if (req.user!.role === "editor" && !["draft", "in_review"].includes(status))
    throw new HttpError(
      403,
      "Editors can draft content and submit it for review.",
    );
  if (
    ["approved", "scheduled", "published"].includes(status) &&
    w.status !== "approved"
  )
    throw new HttpError(
      403,
      "The platform must approve this workspace before content can be approved or marked for publishing.",
    );
}
async function insertPosts(req: Request, items: any[]) {
  return tx(async (c) => {
    const w = await lockWorkspace(c, req),
      wid = workspaceId(req),
      p = await entitlement(wid, c),
      used = await usage(wid, c);
    if (used + items.length > p.post_limit)
      throw new HttpError(
        403,
        `This action needs ${items.length} available posts. Your plan has ${Math.max(0, p.post_limit - used)} remaining this month.`,
        "PLAN_LIMIT",
      );
    const ids: string[] = [];
    for (const item of items) {
      await getBusiness(item.businessId, wid, c);
      await checkStatus(req, item.status, w);
      if (
        item.mediaId &&
        !(
          await c.query(
            "SELECT 1 FROM media_assets WHERE id=$1 AND workspace_id=$2",
            [item.mediaId, wid],
          )
        ).rowCount
      )
        throw new HttpError(404, "Media not found.");
      const row = (
        await c.query(
          "INSERT INTO posts(user_id,workspace_id,business_id,week_start,day_of_week,title,caption,platform,promotion,status,hashtags,language,media_id,approved_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id",
          [
            req.user!.id,
            wid,
            item.businessId,
            item.weekStart,
            item.dayOfWeek,
            item.title,
            item.caption,
            item.platform,
            item.promotion,
            item.status,
            item.hashtags || "",
            item.language || "en",
            item.mediaId || null,
            ["approved", "scheduled", "published"].includes(item.status)
              ? req.user!.id
              : null,
          ],
        )
      ).rows[0];
      await c.query(
        "INSERT INTO usage_events(workspace_id,post_id) VALUES($1,$2)",
        [wid, row.id],
      );
      ids.push(row.id);
    }
    await audit(
      c,
      wid,
      req.user!.id,
      items.length > 1 ? "Weekly plan generated" : "Post created",
      String(items.length) + " posts",
    );
    return ids;
  });
}
contentRouter.post("/plans/generate", async (req, res) => {
  writable(req);
  const b = generateSchema.parse(req.body),
    wid = workspaceId(req),
    business = await getBusiness(b.businessId, wid);
  const input = { ...business, promotion: b.promotion, language: b.language };
  const generated = generateWeek(input);
  const items = generated.map((g) => ({
    ...g,
    businessId: b.businessId,
    weekStart: b.weekStart || mondayOf(new Date()),
    platform: business.platform,
    promotion: b.promotion,
    status: "draft",
    language: b.language,
  }));
  const ids = await insertPosts(req, items);
  res.status(201).json({
    posts: await Promise.all(ids.map((id) => getPost(id, wid))),
    truncated: false,
    requested: 7,
    mode: b.mode,
  });
});
contentRouter.get("/posts", async (req, res) => {
  const f = postListQuery.parse(req.query),
    params: unknown[] = [workspaceId(req)],
    where = ["p.workspace_id=$1"];
  const add = (sql: string, v: unknown) => {
    params.push(v);
    where.push(sql.replace("?", `$${params.length}`));
  };
  if (f.status) add("p.status=?", f.status);
  if (f.platform) add("p.platform=?", f.platform);
  if (f.businessId) add("p.business_id=?", f.businessId);
  if (f.weekStart) add("p.week_start=?", f.weekStart);
  if (f.q) {
    params.push("%" + f.q.replace(/[%_\\]/g, "\\$&") + "%");
    where.push(
      `(p.title ILIKE $${params.length} OR p.caption ILIKE $${params.length})`,
    );
  }
  const sort = {
    newest: "p.created_at DESC,p.id",
    oldest: "p.created_at,p.id",
    date: "p.week_start+p.day_of_week,p.id",
    engagement: "p.likes+p.comments DESC,p.id",
  }[f.sort];
  const rows = (
    await query(
      `${POST_SELECT} WHERE ${where.join(" AND ")} ORDER BY ${sort} LIMIT ${f.pageSize} OFFSET ${(f.page - 1) * f.pageSize}`,
      params,
    )
  ).rows;
  res.json(rows);
});
contentRouter.post("/posts", async (req, res) => {
  writable(req);
  const b = postCreateSchema.parse(req.body),
    biz = await getBusiness(b.businessId, workspaceId(req));
  const ids = await insertPosts(req, [
    { ...b, platform: b.platform || biz.platform },
  ]);
  res.status(201).json(await getPost(ids[0], workspaceId(req)));
});
contentRouter.get("/posts/:id", async (req, res) =>
  res.json(await getPost(uuid.parse(req.params.id), workspaceId(req))),
);
contentRouter.patch("/posts/:id", async (req, res) => {
  writable(req);
  const id = uuid.parse(req.params.id),
    patch = postPatchSchema.parse(req.body);
  if (!Object.keys(patch).length)
    throw new HttpError(400, "Nothing to update.");
  await tx(async (c) => {
    const w = await lockWorkspace(c, req),
      wid = workspaceId(req),
      old = await getPost(id, wid, c);
    let status = patch.status || old.status;
    const editing = [
      "weekStart",
      "dayOfWeek",
      "title",
      "caption",
      "platform",
      "promotion",
      "hashtags",
      "language",
      "mediaId",
    ].some((k) => k in patch);
    if (
      req.user!.role === "editor" &&
      editing &&
      ["approved", "scheduled", "published"].includes(old.status)
    )
      status = "draft";
    if (old.status === "published" && req.user!.role === "editor")
      throw new HttpError(403, "Only the owner can edit a published post.");
    await checkStatus(req, status, w);
    if (
      patch.mediaId &&
      !(
        await c.query(
          "SELECT 1 FROM media_assets WHERE id=$1 AND workspace_id=$2",
          [patch.mediaId, wid],
        )
      ).rowCount
    )
      throw new HttpError(404, "Media not found.");
    const updated = { ...old, ...patch, status };
    await c.query(
      "UPDATE posts SET week_start=$1,day_of_week=$2,title=$3,caption=$4,platform=$5,promotion=$6,status=$7,hashtags=$8,language=$9,media_id=$10,approved_by=$11,updated_at=now() WHERE id=$12 AND workspace_id=$13",
      [
        updated.weekStart,
        updated.dayOfWeek,
        updated.title,
        updated.caption,
        updated.platform,
        updated.promotion,
        status,
        updated.hashtags,
        updated.language,
        updated.mediaId,
        ["approved", "scheduled", "published"].includes(status)
          ? req.user!.id
          : null,
        id,
        wid,
      ],
    );
    await audit(c, wid, req.user!.id, "Post updated", updated.title);
    if (status === "in_review" && old.status !== status)
      await notify(
        c,
        w.owner_id,
        "Content ready for review",
        updated.title,
        "/posts?status=in_review",
      );
  });
  res.json(await getPost(id, workspaceId(req)));
});
contentRouter.delete("/posts/:id", async (req, res) => {
  writable(req);
  await tx(async (c) => {
    await lockWorkspace(c, req);
    const old = await getPost(uuid.parse(req.params.id), workspaceId(req), c);
    if (req.user!.role === "editor" && old.status === "published")
      throw new HttpError(403, "Only the owner can delete a published post.");
    await c.query("DELETE FROM posts WHERE id=$1 AND workspace_id=$2", [
      old.id,
      workspaceId(req),
    ]);
    await audit(c, workspaceId(req), req.user!.id, "Post deleted", old.title);
  });
  res.status(204).end();
});
contentRouter.put("/posts/:id/metrics", roles("owner"), async (req, res) => {
  writable(req);
  const m = metricsSchema.parse(req.body),
    id = uuid.parse(req.params.id);
  await tx(async (c) => {
    await lockWorkspace(c, req);
    const p = await entitlement(workspaceId(req), c);
    if (!p.analytics)
      throw new HttpError(
        403,
        "Performance tracking requires Pro or Studio.",
        "PRO_REQUIRED",
      );
    const post = await getPost(id, workspaceId(req), c);
    if (post.status !== "published")
      throw new HttpError(
        409,
        "Mark the post as published before adding metrics.",
      );
    await c.query(
      "UPDATE posts SET likes=$1,comments=$2,reach=$3,updated_at=now() WHERE id=$4 AND workspace_id=$5",
      [m.likes, m.comments, m.reach, id, workspaceId(req)],
    );
    await audit(
      c,
      workspaceId(req),
      req.user!.id,
      "Metrics recorded",
      post.title,
    );
  });
  res.json(await getPost(id, workspaceId(req)));
});
contentRouter.get("/dashboard", async (req, res) => {
  const wid = workspaceId(req),
    [p, used, status, biz, upcoming, activity] = await Promise.all([
      entitlement(wid),
      usage(wid),
      query(
        "SELECT status,count(*) FROM posts WHERE workspace_id=$1 GROUP BY status",
        [wid],
      ),
      query("SELECT count(*) FROM businesses WHERE workspace_id=$1", [wid]),
      query(
        POST_SELECT +
          " WHERE p.workspace_id=$1 AND p.status<>'published' AND p.week_start+p.day_of_week>=CURRENT_DATE ORDER BY p.week_start+p.day_of_week LIMIT 5",
        [wid],
      ),
      query(
        'SELECT a.id,a.action,a.detail,a.created_at AS "createdAt",u.name AS actor FROM activity a LEFT JOIN users u ON u.id=a.actor_id WHERE a.workspace_id=$1 ORDER BY a.created_at DESC LIMIT 7',
        [wid],
      ),
    ]);
  const byStatus: Record<string, number> = {
    draft: 0,
    in_review: 0,
    approved: 0,
    scheduled: 0,
    published: 0,
  };
  for (const r of status.rows) byStatus[r.status] = Number(r.count);
  res.json({
    plan: p.id,
    subscription: p,
    usage: { used, limit: p.post_limit },
    byStatus,
    businesses: Number(biz.rows[0].count),
    upcoming: upcoming.rows,
    activity: activity.rows,
    workspace: {
      name: req.user!.workspaceName,
      status: req.user!.workspaceStatus,
    },
  });
});
contentRouter.get("/analytics", async (req, res) => {
  const wid = workspaceId(req);
  if (!(await entitlement(wid)).analytics)
    throw new HttpError(
      403,
      "Analytics requires Pro or Studio.",
      "PRO_REQUIRED",
    );
  const posts = (
    await query(
      POST_SELECT +
        " WHERE p.workspace_id=$1 AND p.status='published' ORDER BY p.likes+p.comments DESC,p.reach DESC",
      [wid],
    )
  ).rows;
  const sum = (k: string) => posts.reduce((a, p) => a + Number(p[k]), 0),
    reach = sum("reach");
  const platforms = Object.entries(
    posts.reduce((out: any, p: any) => {
      out[p.platform] = (out[p.platform] || 0) + p.likes + p.comments;
      return out;
    }, {}),
  ).map(([platform, engagement]) => ({ platform, engagement }));
  res.json({
    totals: {
      posts: posts.length,
      likes: sum("likes"),
      comments: sum("comments"),
      reach,
      engagementRate: reach
        ? Math.round((sum("engagement") / reach) * 1000) / 10
        : 0,
    },
    best: posts.slice(0, 10),
    platforms,
    source:
      "Manually entered demonstration metrics; not connected to social networks.",
  });
});
contentRouter.get("/exports/posts", async (req, res) => {
  const rows = (
    await query(
      POST_SELECT +
        " WHERE p.workspace_id=$1 ORDER BY p.week_start+p.day_of_week",
      [workspaceId(req)],
    )
  ).rows;
  const cell = (v: any) =>
    '"' +
    String(v ?? "")
      .replace(/^[=+@\-\t\r]/, "'$&")
      .replace(/"/g, '""') +
    '"';
  const csv = [
    [
      "Date",
      "Brand",
      "Title",
      "Caption",
      "Platform",
      "Status",
      "Likes",
      "Comments",
      "Reach",
    ],
    ...rows.map((p) => [
      p.date,
      p.businessName,
      p.title,
      p.caption,
      p.platform,
      p.status,
      p.likes,
      p.comments,
      p.reach,
    ]),
  ]
    .map((r) => r.map(cell).join(","))
    .join("\r\n");
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="PostPlan_Content.csv"',
  );
  res.type("text/csv").send("\uFEFF" + csv);
});
