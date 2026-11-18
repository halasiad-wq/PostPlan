import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, auth, makeBusiness, register, setup } from './helpers';
import { pool } from '../src/db';

beforeAll(setup);

describe('smoke: main user journey', () => {
  it('health check responds', async () => {
    const r = await request(app).get('/api/health');
    expect(r.status).toBe(200);
  });

  it('register -> login -> me -> business -> generate week -> edit -> persist -> delete', async () => {
    const u = await register();
    expect(u.res.status).toBe(201);
    expect(u.token).toBeTruthy();

    const login = await request(app).post('/api/auth/login').send({ email: u.email, password: u.password });
    expect(login.status).toBe(200);
    const token = login.body.token as string;

    const me = await request(app).get('/api/auth/me').set(auth(token));
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(u.email);
    expect(me.body.user.plan).toBe('free');

    const biz = await makeBusiness(token);
    expect(biz.id).toBeTruthy();

    const gen = await request(app).post('/api/plans/generate').set(auth(token))
      .send({ businessId: biz.id, promotion: '20% discount', weekStart: '2026-11-16' });
    expect(gen.status).toBe(201);
    expect(gen.body.posts).toHaveLength(7);
    expect(gen.body.truncated).toBe(false);
    expect(gen.body.posts.some((p: any) => p.title.includes('20% discount'))).toBe(true);

    const post = gen.body.posts[0];
    const patched = await request(app).patch(`/api/posts/${post.id}`).set(auth(token)).send({ title: 'Edited title', status: 'scheduled' });
    expect(patched.status).toBe(200);
    expect(patched.body.title).toBe('Edited title');
    expect(patched.body.status).toBe('scheduled');

    // "refresh": brand new login + fetch, data must still be there (persistent DB)
    const again = await request(app).post('/api/auth/login').send({ email: u.email, password: u.password });
    const list = await request(app).get('/api/posts').set(auth(again.body.token)).query({ weekStart: '2026-11-16', sort: 'date' });
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(7);
    expect(list.body.find((p: any) => p.id === post.id).title).toBe('Edited title');
    const inDb = await pool.query('SELECT title FROM posts WHERE id = $1', [post.id]);
    expect(inDb.rows[0].title).toBe('Edited title');

    const filtered = await request(app).get('/api/posts').set(auth(token)).query({ status: 'scheduled', q: 'edited' });
    expect(filtered.body).toHaveLength(1);

    const del = await request(app).delete(`/api/posts/${post.id}`).set(auth(token));
    expect(del.status).toBe(204);
    expect((await request(app).get(`/api/posts/${post.id}`).set(auth(token))).status).toBe(404);
  });

  it('dashboard works, analytics + metrics are Pro-only, and Pro unlocks them', async () => {
    const u = await register();
    const biz = await makeBusiness(u.token);
    const gen = await request(app).post('/api/plans/generate').set(auth(u.token)).send({ businessId: biz.id });
    const id = gen.body.posts[0].id;

    const dash = await request(app).get('/api/dashboard').set(auth(u.token));
    expect(dash.status).toBe(200);
    expect(dash.body.usage).toEqual({ used: 7, limit: 10 });
    expect(dash.body.byStatus.draft).toBe(7);

    expect((await request(app).get('/api/analytics').set(auth(u.token))).status).toBe(403);
    expect((await request(app).put(`/api/posts/${id}/metrics`).set(auth(u.token)).send({ likes: 1, comments: 1, reach: 10 })).body.error.code).toBe('PRO_REQUIRED');

    await request(app).patch('/api/auth/plan').set(auth(u.token)).send({ plan: 'pro' });
    expect((await request(app).put(`/api/posts/${id}/metrics`).set(auth(u.token)).send({ likes: 5, comments: 2, reach: 100 })).status).toBe(409); // not published yet
    await request(app).patch(`/api/posts/${id}`).set(auth(u.token)).send({ status: 'published' });
    const m = await request(app).put(`/api/posts/${id}/metrics`).set(auth(u.token)).send({ likes: 50, comments: 10, reach: 600 });
    expect(m.status).toBe(200);
    const an = await request(app).get('/api/analytics').set(auth(u.token));
    expect(an.status).toBe(200);
    expect(an.body.best[0].id).toBe(id);
    expect(an.body.totals).toMatchObject({ posts: 1, likes: 50, comments: 10, reach: 600, engagementRate: 10 });
  });

  it('business CRUD works', async () => {
    const u = await register();
    const biz = await makeBusiness(u.token);
    const upd = await request(app).put(`/api/businesses/${biz.id}`).set(auth(u.token))
      .send({ name: 'Renamed', type: 'bakery', audience: 'Families', platform: 'Facebook' });
    expect(upd.body.name).toBe('Renamed');
    expect((await request(app).get('/api/businesses').set(auth(u.token))).body).toHaveLength(1);
    expect((await request(app).delete(`/api/businesses/${biz.id}`).set(auth(u.token))).status).toBe(204);
    expect((await request(app).get('/api/businesses').set(auth(u.token))).body).toHaveLength(0);
  });
});
