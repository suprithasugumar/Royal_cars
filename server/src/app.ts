import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, HttpError } from './lib/errors.js';
import { adminRouter } from './routes/admin.js';
import { authRouter } from './routes/auth.js';
import { createPublicRouter } from './routes/public.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.CORS_ORIGINS.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new HttpError(403, `Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  // Serve uploaded car photos & local seed placeholder images statically
  app.use(
    '/uploads',
    express.static(env.UPLOAD_DIR, {
      maxAge: '7d',
    })
  );
  app.use(
    '/seed-images',
    express.static(env.SEED_IMAGES_DIR, {
      maxAge: '7d',
    })
  );

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'royal-cars-api' });
  });

  app.use('/api', createPublicRouter());
  app.use('/api/auth', authRouter);
  app.use('/api/admin', adminRouter);

  app.use((_req, _res, next) => {
    next(new HttpError(404, 'Route not found'));
  });

  app.use(errorHandler);

  return app;
}
