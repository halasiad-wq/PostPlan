import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('DATABASE_URL is not set. Copy .env.example to .env (see README).');
}
if (!process.env.JWT_SECRET && process.env.NODE_ENV !== 'test') {
  console.warn('[config] JWT_SECRET not set: using a random secret for this run (sessions end on restart).');
}

export const config = {
  port: Number(process.env.PORT || 8080),
  databaseUrl,
  jwtSecret: process.env.JWT_SECRET || crypto.randomBytes(48).toString('hex'),
  corsOrigins: (process.env.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean),
  staticDir: process.env.STATIC_DIR || path.resolve(__dirname, '../../frontend/dist'),
  freeMonthlyLimit: 10,
};
