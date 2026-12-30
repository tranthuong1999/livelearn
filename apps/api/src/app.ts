import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { errorHandler, notFound } from './middlewares/error.js';
import { callsRouter } from './modules/calls/routes.js';
import { chatRouter } from './modules/chat/routes.js';
import { classesRouter } from './modules/classes/routes.js';
import { wsRouter } from './realtime/gateway.js';
import { analyticsRouter } from './modules/analytics/routes.js';
import { adminRouter } from './modules/admin/routes.js';
import { assignmentsRouter } from './modules/assignments/routes.js';
import { boardsRouter } from './modules/boards/routes.js';
import { authRouter } from './modules/auth/routes.js';
import { coursesRouter } from './modules/courses/routes.js';
import { testsRouter } from './modules/tests/routes.js';
import { usersRouter } from './modules/users/routes.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', config.TRUST_PROXY);
  app.use(helmet());
  app.use(cors({ origin: config.CORS_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRouter);
  app.use('/api/courses', coursesRouter);
  app.use('/api/tests', testsRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/conversations', chatRouter);
  app.use('/api/calls', callsRouter);
  app.use('/api/classes', classesRouter);
  app.use('/api/ws', wsRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/assignments', assignmentsRouter);
  app.use('/api/boards', boardsRouter);
  app.use('/api/analytics', analyticsRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
