import request from 'supertest';
import { createApp } from '../src/app';
import { migrate } from '../src/migrate';

export const app = createApp({ authRateLimitMax: 1000 });
export const setup = () => migrate();

export async function register(name = 'Test Owner') {
  const email = `t_${Date.now()}_${Math.random().toString(36).slice(2, 8)}@example.com`;
  const password = 'Passw0rd!long';
  const res = await request(app).post('/api/auth/register').send({ name, email, password });
  return { email, password, token: res.body.token as string, user: res.body.user, res };
}
export const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

export async function makeBusiness(token: string, over: object = {}) {
  const res = await request(app).post('/api/businesses').set(auth(token))
    .send({ name: 'Coffee Corner', type: 'coffee_shop', audience: 'University students', platform: 'Instagram', ...over });
  return res.body as { id: string };
}
