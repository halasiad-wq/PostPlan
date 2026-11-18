import type { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from './config';
import { query } from './db';

export interface AuthUser { id: string; email: string; name: string; plan: 'free' | 'pro' }
declare global { namespace Express { interface Request { user?: AuthUser } } }

export const hashPassword = (pw: string) => bcrypt.hash(pw, 10);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);
export const signToken = (userId: string) => jwt.sign({ sub: userId }, config.jwtSecret, { algorithm: 'HS256', expiresIn: '7d' });

const unauthorized = (res: Response) => res.status(401).json({ error: { message: 'Authentication required.', code: 'UNAUTHENTICATED' } });

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return unauthorized(res);
  let sub: string;
  try {
    sub = (jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] }) as { sub: string }).sub;
  } catch { return unauthorized(res); }
  const r = await query<AuthUser>('SELECT id, email, name, plan FROM users WHERE id = $1', [sub]);
  if (!r.rows[0]) return unauthorized(res);
  req.user = r.rows[0];
  next();
}
