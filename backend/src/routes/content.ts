import { Router } from 'express';
import type { PoolClient } from 'pg';
import { config } from '../config';
import { query, tx } from '../db';
import { HttpError } from '../errors';
import { generateWeek, mondayOf } from '../generator';
import {
  generateSchema, metricsSchema, postCreateSchema, postListQuery, postPatchSchema, uuid,
} from '../schemas';

export const contentRouter = Router();

const POST_SELECT = `
  SELECT p.id, p.business_id AS "businessId", b.name AS "businessName", p.day_of_week AS "dayOfWeek",
         to_char(p.week_start, 'YYYY-MM-DD') AS "weekStart", to_char(p.week_start + p.day_of_week, 'YYYY-MM-DD') AS date,
         p.title, p.caption, p.platform, p.promotion, p.status, p.likes, p.comments, p.reach,
         (p.likes + p.comments) AS engagement, p.created_at AS "createdAt"
  FROM posts p JOIN businesses b ON b.id = p.business_id`;

async function getPost(id: string, userId: string) {
  const r = await query(`${POST_SELECT} WHERE p.id = $1 AND p.user_id = $2`, [id, userId]);
  if (!r.rows[0]) throw new HttpError(404, 'Post not found.');
  return r.rows[0];
}

async function getBusiness(id: string, userId: string) {
  const r = await query('SELECT id, name, type, audience, platform FROM businesses WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!r.rows[0]) throw new HttpError(404, 'Business not found.');
  return r.rows[0];
}

export async function monthlyUsage(userId: string, c?: PoolClient): Promise<number> {
  const run = c ? c.query.bind(c) : query;
  const r = await run(`SELECT COUNT(*) FROM posts WHERE user_id = $1 AND created_at >= date_trunc('month', now())`, [userId]);
  return Number(r.rows[0].count);
}

interface NewPost { businessId: string; weekStart: string; dayOfWeek: number; title: string; caption: string; platform: string; promotion: string; status: string }

// Enforces the Free-plan monthly limit on the server, under a per-user lock so parallel requests cannot bypass it.
async function insertPosts(user: { id: string; plan: string }, items: NewPost[]) {
  return tx(async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [user.id]);
    let allowed = items.length;
    if (user.plan !== 'pro') {
      allowed = Math.max(0, config.freeMonthlyLimit - (await monthlyUsage(user.id, c)));
      if (allowed === 0) throw new HttpError(403, `Free plan limit reached (${config.freeMonthlyLimit} posts per month). Upgrade to Pro for unlimited posts.`, 'PLAN_LIMIT');
    }
    const ids: string[] = [];
    for (const p of items.slice(0, allowed)) {
      const r = await c.query(
        `INSERT INTO posts (user_id, business_id, week_start, day_of_week, title, caption, platform, promotion, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
        [user.id, p.businessId, p.weekStart, p.dayOfWeek, p.title, p.caption, p.platform, p.promotion, p.status]);
      ids.push(r.rows[0].id);
    }
    return { ids, truncated: allowed < items.length };
  });
}

const loadMany = async (ids: string[], userId: string) =>
  (await query(`${POST_SELECT} WHERE p.user_id = $1 AND p.id = ANY($2::uuid[]) ORDER BY p.week_start + p.day_of_week`, [userId, ids])).rows;

// ---------- Weekly plan generation ----------
contentRouter.post('/plans/generate', async (req, res) => {
  const body = generateSchema.parse(req.body);
  const biz = await getBusiness(body.businessId, req.user!.id);
  const weekStart = body.weekStart ?? mondayOf(new Date());
  const items = generateWeek({ ...biz, promotion: body.promotion }).map((g) => ({
    businessId: biz.id, weekStart, platform: biz.platform, promotion: body.promotion, status: 'draft', ...g,
  }));
  const { ids, truncated } = await insertPosts(req.user!, items);
  res.status(201).json({ posts: await loadMany(ids, req.user!.id), truncated, requested: items.length });
});

// ---------- Posts CRUD ----------
contentRouter.get('/posts', async (req, res) => {
  const f = postListQuery.parse(req.query);
  const where = ['p.user_id = $1']; const params: unknown[] = [req.user!.id];
  const add = (sql: string, v: unknown) => { params.push(v); where.push(sql.replace('?', `$${params.length}`)); };
  if (f.status) add('p.status = ?', f.status);
  if (f.platform) add('p.platform = ?', f.platform);
  if (f.businessId) add('p.business_id = ?', f.businessId);
  if (f.weekStart) add('p.week_start = ?', f.weekStart);
  if (f.q) { params.push(`%${f.q.replace(/[%_\\]/g, '\\$&')}%`); where.push(`(p.title ILIKE $${params.length} OR p.caption ILIKE $${params.length})`); }
  const order = { newest: 'p.created_at DESC', oldest: 'p.created_at ASC', date: 'p.week_start + p.day_of_week ASC', engagement: '(p.likes + p.comments) DESC' }[f.sort];
  const r = await query(`${POST_SELECT} WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT 300`, params);
  res.json(r.rows);
});

contentRouter.post('/posts', async (req, res) => {
  const b = postCreateSchema.parse(req.body);
  const biz = await getBusiness(b.businessId, req.user!.id);
  const { ids } = await insertPosts(req.user!, [{ ...b, platform: b.platform ?? biz.platform }]);
  res.status(201).json(await getPost(ids[0], req.user!.id));
});

contentRouter.get('/posts/:id', async (req, res) => {
  res.json(await getPost(uuid.parse(req.params.id), req.user!.id));
});

const COLUMN: Record<string, string> = { weekStart: 'week_start', dayOfWeek: 'day_of_week', title: 'title', caption: 'caption', platform: 'platform', promotion: 'promotion', status: 'status' };

contentRouter.patch('/posts/:id', async (req, res) => {
  const id = uuid.parse(req.params.id);
  const patch = postPatchSchema.parse(req.body);
  const entries = Object.entries(patch).filter(([, v]) => v !== undefined);
  if (!entries.length) throw new HttpError(400, 'Nothing to update.', 'EMPTY_PATCH');
  const sets = entries.map(([k], i) => `${COLUMN[k]} = $${i + 3}`).join(', ');
  const r = await query(`UPDATE posts SET ${sets} WHERE id = $1 AND user_id = $2 RETURNING id`, [id, req.user!.id, ...entries.map(([, v]) => v)]);
  if (!r.rows[0]) throw new HttpError(404, 'Post not found.');
  res.json(await getPost(id, req.user!.id));
});

contentRouter.delete('/posts/:id', async (req, res) => {
  const r = await query('DELETE FROM posts WHERE id = $1 AND user_id = $2', [uuid.parse(req.params.id), req.user!.id]);
  if (!r.rowCount) throw new HttpError(404, 'Post not found.');
  res.status(204).end();
});

// Pro only: performance metrics entered by the owner for a published post.
contentRouter.put('/posts/:id/metrics', async (req, res) => {
  const id = uuid.parse(req.params.id);
  if (req.user!.plan !== 'pro') throw new HttpError(403, 'Tracking performance is a Pro feature.', 'PRO_REQUIRED');
  const m = metricsSchema.parse(req.body);
  const post = await getPost(id, req.user!.id);
  if (post.status !== 'published') throw new HttpError(409, 'Mark the post as published before adding metrics.', 'NOT_PUBLISHED');
  await query('UPDATE posts SET likes=$1, comments=$2, reach=$3 WHERE id=$4 AND user_id=$5', [m.likes, m.comments, m.reach, id, req.user!.id]);
  res.json(await getPost(id, req.user!.id));
});

// ---------- Dashboard & analytics ----------
contentRouter.get('/dashboard', async (req, res) => {
  const u = req.user!;
  const [status, biz, used, upcoming] = await Promise.all([
    query('SELECT status, COUNT(*) FROM posts WHERE user_id = $1 GROUP BY status', [u.id]),
    query('SELECT COUNT(*) FROM businesses WHERE user_id = $1', [u.id]),
    monthlyUsage(u.id),
    query(`${POST_SELECT} WHERE p.user_id = $1 AND p.status <> 'published' AND p.week_start + p.day_of_week >= CURRENT_DATE ORDER BY p.week_start + p.day_of_week LIMIT 5`, [u.id]),
  ]);
  const byStatus = { draft: 0, scheduled: 0, published: 0 } as Record<string, number>;
  status.rows.forEach((r) => { byStatus[r.status] = Number(r.count); });
  res.json({
    plan: u.plan, usage: { used, limit: u.plan === 'pro' ? null : config.freeMonthlyLimit },
    byStatus, businesses: Number(biz.rows[0].count), upcoming: upcoming.rows,
  });
});

contentRouter.get('/analytics', async (req, res) => {
  if (req.user!.plan !== 'pro') throw new HttpError(403, 'Analytics is a Pro feature.', 'PRO_REQUIRED');
  const r = await query(`${POST_SELECT} WHERE p.user_id = $1 AND p.status = 'published' ORDER BY (p.likes + p.comments) DESC, p.reach DESC`, [req.user!.id]);
  const posts = r.rows;
  const sum = (k: string) => posts.reduce((a, p) => a + Number(p[k]), 0);
  const reach = sum('reach'); const engagement = sum('engagement');
  res.json({
    totals: { posts: posts.length, likes: sum('likes'), comments: sum('comments'), reach, engagementRate: reach ? Math.round((engagement / reach) * 1000) / 10 : 0 },
    best: posts.slice(0, 10),
  });
});
