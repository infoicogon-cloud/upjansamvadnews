import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { mongoSanitize, originCheck } from './middleware/security.js';
import { notFound, errorHandler } from './middleware/error.js';
import authRoutes from './routes/auth.js';
import accountRoutes from './routes/account.js';
import publicRoutes from './routes/public.js';
import reporterRoutes from './routes/reporter.js';
import { publicPolls, adminPolls } from './routes/polls.js';
import { publicComments, adminComments } from './routes/comments.js';
import { notificationsRouter, adminNotifications } from './routes/notifications.js';
import { mediaRouter, uploadRouter, documentRouter } from './routes/media.js';
import adminArticles from './routes/admin/articles.js';
import adminReporters, { corrections } from './routes/admin/reporters.js';
import adminManage from './routes/admin/manage.js';
import { seoRouter, frontendHandler } from './routes/seo.js';
import { runDueJobs } from './jobs/scheduler.js';
import { clearMemo } from './utils/cache.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', /^\d+$/.test(env.TRUST_PROXY) ? Number(env.TRUST_PROXY) : env.TRUST_PROXY);
  app.disable('x-powered-by');

  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: env.SERVE_FRONTEND ? {
      useDefaults: true,
      directives: {
        'img-src': ["'self'", 'data:', 'blob:', 'https:'],
        'frame-src': ["'self'", 'https://www.youtube.com', 'https://www.youtube-nocookie.com', 'https://player.vimeo.com', 'https://www.facebook.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        // Google Analytics (loaded only when the admin sets a Measurement ID in Settings → SEO)
        'script-src': ["'self'", 'https://www.googletagmanager.com'],
        'connect-src': ["'self'", 'https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://www.googletagmanager.com'],
        'upgrade-insecure-requests': env.COOKIE_SECURE ? [] : null,
      },
    } : false,
  }));
  app.use(cors({ origin: env.CLIENT_URLS, credentials: true }));
  app.use(compression());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(cookieParser());
  app.use(mongoSanitize);
  if (!env.isProd) app.use(morgan('dev'));

  app.get('/api/health', (_req, res) => res.json({ ok: true, db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected', time: new Date() }));

  app.use('/api', originCheck, rateLimit({ windowMs: 15 * 60 * 1000, limit: 1500, standardHeaders: true, legacyHeaders: false }));

  // Any successful change from the admin or reporter panel clears the in-memory public cache.
  app.use((req, res, next) => {
    if (req.method !== 'GET' && /^\/api\/(admin|reporter)\b/.test(req.path)) res.on('finish', () => { if (res.statusCode < 400) clearMemo(); });
    next();
  });

  // Serverless hosting has no background timer: run due jobs (scheduled stories, poll closing) on requests.
  if (env.SERVERLESS) app.use(async (_req, _res, next) => { await runDueJobs(); next(); });

  app.use('/api/auth', authRoutes);
  app.use('/api/account', accountRoutes);
  app.use('/api/public', publicRoutes);
  app.use('/api/polls', publicPolls);
  app.use('/api/comments', publicComments);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/media', mediaRouter);
  app.use('/api/uploads', uploadRouter);
  app.use('/api/documents', documentRouter);
  app.use('/api/reporter', reporterRoutes);

  app.use('/api/admin/articles', adminArticles);
  app.use('/api/admin/reporters', adminReporters);
  app.use('/api/admin/corrections', corrections);
  app.use('/api/admin/polls', adminPolls);
  app.use('/api/admin/comments', adminComments);
  app.use('/api/admin/notifications', adminNotifications);
  app.use('/api/admin', adminManage);

  app.use(seoRouter);
  if (env.SERVE_FRONTEND) {
    const fe = frontendHandler();
    if (fe) app.use(fe);
  }

  app.use('/api', notFound);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
