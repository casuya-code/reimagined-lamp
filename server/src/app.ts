import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import { env } from './config/env';
import authRoutes from './routes/auth.routes';
import passwordRoutes from './routes/password.routes';
import projectRoutes from './routes/project.routes';
import collabRoutes from './routes/collab.routes';
import { errorHandler, notFound } from './middleware/error.middleware';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: env.clientOrigin, credentials: true }));
  app.use(express.json({ limit: '5mb' }));
  app.use(cookieParser());
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: '3d-studio-api' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/auth', passwordRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/collab', collabRoutes);

  app.use('/api', notFound);
  app.use(errorHandler);
  return app;
}
