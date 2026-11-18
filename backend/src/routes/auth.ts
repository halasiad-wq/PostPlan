import { Router } from 'express';
import { hashPassword, requireAuth, signToken, verifyPassword } from '../auth';
import { query } from '../db';
import { HttpError } from '../errors';
import { loginSchema, planSchema, registerSchema } from '../schemas';

export const authRouter = Router();
const DUMMY_HASH = '$2a$10$CwTycUXWue0Thq9StjUM0uJ8.1Kk1qZ5y3m6bq2m2yq3fQ0b7yq1e'; // keeps login timing similar for unknown emails

authRouter.post('/register', async (req, res) => {
  const { name, email, password } = registerSchema.parse(req.body);
  const exists = await query('SELECT 1 FROM users WHERE email = $1', [email]);
  if (exists.rows[0]) throw new HttpError(409, 'An account with this email already exists.', 'EMAIL_TAKEN');
  const hash = await hashPassword(password);
  const r = await query('INSERT INTO users (name, email, password_hash) VALUES ($1,$2,$3) RETURNING id, email, name, plan', [name, email, hash]);
  res.status(201).json({ token: signToken(r.rows[0].id), user: r.rows[0] });
});

authRouter.post('/login', async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  const r = await query('SELECT id, email, name, plan, password_hash FROM users WHERE email = $1', [email]);
  const row = r.rows[0];
  const ok = await verifyPassword(password, row?.password_hash ?? DUMMY_HASH);
  if (!row || !ok) throw new HttpError(401, 'Invalid email or password.', 'BAD_CREDENTIALS');
  const { password_hash, ...user } = row;
  res.json({ token: signToken(user.id), user });
});

authRouter.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));

// Simulated plan switch (no payment integration in this MVP).
authRouter.patch('/plan', requireAuth, async (req, res) => {
  const { plan } = planSchema.parse(req.body);
  const r = await query('UPDATE users SET plan = $1 WHERE id = $2 RETURNING id, email, name, plan', [plan, req.user!.id]);
  res.json({ user: r.rows[0] });
});
