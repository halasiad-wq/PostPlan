import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from './config';
import { requireAuth } from './auth';
import { errorHandler } from './errors';
import { authRouter } from './routes/auth';
import { businessRouter } from './routes/businesses';
import { contentRouter } from './routes/content';

export function createApp(opts: { authRateLimitMax?: number } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  if (config.corsOrigins.length) app.use(cors({ origin: config.corsOrigins }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, limit: opts.authRateLimitMax ?? 30, standardHeaders: true, legacyHeaders: false,
    message: { error: { message: 'Too many attempts. Please try again in a few minutes.', code: 'RATE_LIMITED' } },
  });
  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/register', authLimiter);
  app.use('/api/auth', authRouter);
  app.use('/api/businesses', requireAuth, businessRouter);
  app.use('/api', requireAuth, contentRouter);
  app.use('/api', (_req, res) => res.status(404).json({ error: { message: 'Endpoint not found.' } }));

  // Serve the built React app (production / Docker) with SPA fallback.
  const index = path.join(config.staticDir, 'index.html');
  if (fs.existsSync(index)) {
    app.use(express.static(config.staticDir, { index: false, maxAge: '1h' }));
    app.use((req, res, next) => (req.method === 'GET' ? res.sendFile(index) : next()));
  }
  app.use(errorHandler);
  return app;
}
