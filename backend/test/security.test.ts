import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app';
import { app, auth, makeBusiness, register, setup } from './helpers';
import { pool } from '../src/db';

beforeAll(setup);

describe('authentication', () => {
  const protectedRoutes: [string, string][] = [
    ['get', '/api/auth/me'], ['get', '/api/businesses'], ['post', '/api/businesses'], ['get', '/api/posts'],
    ['post', '/api/posts'], ['post', '/api/plans/generate'], ['get', '/api/dashboard'], ['get', '/api/analytics'],
    ['patch', '/api/auth/plan'],
  ];
  it.each(protectedRoutes)('%s %s rejects missing token', async (method, url) => {
    const r = await (request(app) as any)[method](url).send({});
    expect(r.status).toBe(401);
  });

  it('rejects garbage, tampered, wrong-secret and alg=none tokens', async () => {
    const u = await register();
    const parts = u.token.split('.');
    const tampered = `${parts[0]}.${Buffer.from(JSON.stringify({ sub: '00000000-0000-0000-0000-000000000000' })).toString('base64url')}.${parts[2]}`;
    const wrong = jwt.sign({ sub: u.user.id }, 'another-secret');
    const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({ sub: u.user.id })).toString('base64url')}.`;
    for (const t of ['garbage', tampered, wrong, none]) {
      expect((await request(app).get('/api/auth/me').set(auth(t))).status).toBe(401);
    }
  });

  it('rejects wrong password and unknown email with the same message', async () => {
    const u = await register();
    const a = await request(app).post('/api/auth/login').send({ email: u.email, password: 'wrong-password' });
    const b = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'wrong-password' });
    expect(a.status).toBe(401); expect(b.status).toBe(401);
    expect(a.body.error.message).toBe(b.body.error.message);
  });

  it('rate-limits repeated auth attempts', async () => {
    const limited = createApp({ authRateLimitMax: 3 });
    let last = 0;
    for (let i = 0; i < 5; i++) last = (await request(limited).post('/api/auth/login').send({ email: 'x@example.com', password: 'whatever12' })).status;
    expect(last).toBe(429);
  });
});

describe('authorization / data isolation', () => {
  it("user B cannot read, edit, delete or add metrics to user A's data", async () => {
    const a = await register('Alice'); const b = await register('Bob');
    const biz = await makeBusiness(a.token);
    const gen = await request(app).post('/api/plans/generate').set(auth(a.token)).send({ businessId: biz.id });
    const id = gen.body.posts[0].id;
    await request(app).patch('/api/auth/plan').set(auth(b.token)).send({ plan: 'pro' });

    expect((await request(app).get(`/api/posts/${id}`).set(auth(b.token))).status).toBe(404);
    expect((await request(app).patch(`/api/posts/${id}`).set(auth(b.token)).send({ title: 'hacked' })).status).toBe(404);
    expect((await request(app).delete(`/api/posts/${id}`).set(auth(b.token))).status).toBe(404);
    expect((await request(app).put(`/api/posts/${id}/metrics`).set(auth(b.token)).send({ likes: 1, comments: 1, reach: 1 })).status).toBe(404);
    expect((await request(app).put(`/api/businesses/${biz.id}`).set(auth(b.token)).send({ name: 'x', type: 'other', audience: 'y', platform: 'X' })).status).toBe(404);
    expect((await request(app).delete(`/api/businesses/${biz.id}`).set(auth(b.token))).status).toBe(404);
    expect((await request(app).post('/api/plans/generate').set(auth(b.token)).send({ businessId: biz.id })).status).toBe(404);
    expect((await request(app).post('/api/posts').set(auth(b.token)).send({ businessId: biz.id, weekStart: '2026-11-16', dayOfWeek: 1, title: 't', caption: 'c' })).status).toBe(404);
    expect((await request(app).get('/api/posts').set(auth(b.token))).body).toHaveLength(0);
    expect((await request(app).get('/api/businesses').set(auth(b.token))).body).toHaveLength(0);

    const still = await request(app).get(`/api/posts/${id}`).set(auth(a.token));
    expect(still.body.title).not.toBe('hacked');
  });
});

describe('input validation', () => {
  it('rejects bad registration input', async () => {
    const bad = [
      { name: 'A', email: 'a@example.com', password: 'longenough1' },
      { name: 'Alice', email: 'not-an-email', password: 'longenough1' },
      { name: 'Alice', email: 'a@example.com', password: 'short' },
      { name: 'Alice', email: 'a@example.com', password: 'x'.repeat(200) },
      {},
    ];
    for (const b of bad) expect((await request(app).post('/api/auth/register').send(b)).status).toBe(400);
  });

  it('rejects duplicate email', async () => {
    const u = await register();
    const r = await request(app).post('/api/auth/register').send({ name: 'Dup', email: u.email, password: 'Passw0rd!long' });
    expect(r.status).toBe(409);
  });

  it('rejects invalid post / business / metrics payloads and ids', async () => {
    const u = await register();
    const biz = await makeBusiness(u.token);
    const ok = { businessId: biz.id, weekStart: '2026-11-16', dayOfWeek: 1, title: 't', caption: 'c' };
    const posts: object[] = [
      { ...ok, dayOfWeek: 9 }, { ...ok, status: 'hacked' }, { ...ok, title: '' }, { ...ok, title: 'x'.repeat(500) },
      { ...ok, weekStart: 'tomorrow' }, { ...ok, businessId: 'not-a-uuid' }, { ...ok, platform: 'MySpace' },
    ];
    for (const p of posts) expect((await request(app).post('/api/posts').set(auth(u.token)).send(p)).status).toBe(400);
    expect((await request(app).post('/api/businesses').set(auth(u.token)).send({ name: '', type: 'x', audience: '', platform: 'Y' })).status).toBe(400);
    expect((await request(app).get('/api/posts/not-a-uuid').set(auth(u.token))).status).toBe(400);
    expect((await request(app).patch('/api/posts/' + '0'.repeat(8) + '-0000-4000-8000-' + '0'.repeat(12)).set(auth(u.token)).send({})).status).toBe(400);
    await request(app).patch('/api/auth/plan').set(auth(u.token)).send({ plan: 'pro' });
    const g = await request(app).post('/api/plans/generate').set(auth(u.token)).send({ businessId: biz.id });
    for (const m of [{ likes: -1, comments: 0, reach: 0 }, { likes: 1.5, comments: 0, reach: 0 }, { likes: 'a', comments: 0, reach: 0 }, {}]) {
      expect((await request(app).put(`/api/posts/${g.body.posts[0].id}/metrics`).set(auth(u.token)).send(m)).status).toBe(400);
    }
    expect((await request(app).get('/api/posts').set(auth(u.token)).query({ sort: 'DROP TABLE' })).status).toBe(400);
  });

  it('rejects malformed JSON and oversized bodies', async () => {
    const u = await register();
    const bad = await request(app).post('/api/businesses').set(auth(u.token)).set('Content-Type', 'application/json').send('{"name":');
    expect(bad.status).toBe(400);
    const big = await request(app).post('/api/businesses').set(auth(u.token)).send({ name: 'x'.repeat(200_000) });
    expect(big.status).toBe(413);
  });

  it('treats SQL-injection text as plain data', async () => {
    const u = await register();
    const r = await request(app).get('/api/posts').set(auth(u.token)).query({ q: "'; DROP TABLE posts; --" });
    expect(r.status).toBe(200);
    expect((await pool.query("SELECT to_regclass('public.posts') AS t")).rows[0].t).toBe('posts');
  });
});

describe('sensitive data and plan limits', () => {
  it('stores bcrypt hashes and never returns password data', async () => {
    const u = await register();
    const row = (await pool.query('SELECT password_hash FROM users WHERE email = $1', [u.email])).rows[0];
    expect(row.password_hash).not.toBe(u.password);
    expect(row.password_hash).toMatch(/^\$2[aby]\$10\$/);
    const login = await request(app).post('/api/auth/login').send({ email: u.email, password: u.password });
    const me = await request(app).get('/api/auth/me').set(auth(u.token));
    for (const body of [u.res.body, login.body, me.body]) {
      const s = JSON.stringify(body);
      expect(s).not.toMatch(/password/i);
      expect(s).not.toContain(row.password_hash);
    }
  });

  it('sets security headers and hides the framework', async () => {
    const r = await request(app).get('/api/health');
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['x-powered-by']).toBeUndefined();
  });

  it('enforces the Free plan limit (10 posts/month) on the server, then lifts it for Pro', async () => {
    const u = await register();
    const biz = await makeBusiness(u.token);
    const first = await request(app).post('/api/plans/generate').set(auth(u.token)).send({ businessId: biz.id });
    expect(first.body.posts).toHaveLength(7);
    const second = await request(app).post('/api/plans/generate').set(auth(u.token)).send({ businessId: biz.id });
    expect(second.status).toBe(201);
    expect(second.body.posts).toHaveLength(3);
    expect(second.body.truncated).toBe(true);
    const blocked = await request(app).post('/api/plans/generate').set(auth(u.token)).send({ businessId: biz.id });
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('PLAN_LIMIT');
    const manual = { businessId: biz.id, weekStart: '2026-11-16', dayOfWeek: 1, title: 't', caption: 'c' };
    expect((await request(app).post('/api/posts').set(auth(u.token)).send(manual)).status).toBe(403);
    await request(app).patch('/api/auth/plan').set(auth(u.token)).send({ plan: 'pro' });
    expect((await request(app).post('/api/posts').set(auth(u.token)).send(manual)).status).toBe(201);
  });

  it('cannot bypass the limit with parallel requests', async () => {
    const u = await register();
    const biz = await makeBusiness(u.token);
    const results = await Promise.all(Array.from({ length: 6 }, () =>
      request(app).post('/api/plans/generate').set(auth(u.token)).send({ businessId: biz.id })));
    const count = (await pool.query('SELECT COUNT(*)::int AS n FROM posts WHERE user_id = $1', [u.user.id])).rows[0].n;
    expect(count).toBe(10);
    expect(results.some((r) => r.status === 403)).toBe(true);
  });
});
