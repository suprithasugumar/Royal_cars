import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, HttpError } from './lib/errors.js';
import { createCsrfProtection } from './middleware/csrf.js';
import { adminRouter } from './routes/admin.js';
import { authRouter } from './routes/auth.js';
import { createPublicRouter } from './routes/public.js';

export function createApp() {
  const app = express();

  // Trust reverse proxy headers (Render / Cloudflare) for accurate IPs & secure cookies
  app.set('trust proxy', 1);

  if (env.NODE_ENV !== 'test') {
    app.use((req, res, next) => {
      const started = Date.now();
      res.on('finish', () => {
        const ms = Date.now() - started;
        console.log(
          JSON.stringify({
            method: req.method,
            path: req.originalUrl.split('?')[0],
            status: res.statusCode,
            ms,
          })
        );
      });
      next();
    });
  }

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
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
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
  app.use('/api/admin', createCsrfProtection(), adminRouter);

  app.use((_req, _res, next) => {
    next(new HttpError(404, 'Route not found'));
  });

  app.use(errorHandler);

  return app;
}
