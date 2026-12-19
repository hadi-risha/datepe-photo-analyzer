import cors from 'cors';
import express, { type ErrorRequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import helmet from 'helmet';
import { config } from './config.js';
import { AppError } from './errors.js';
import { analyzeRouter } from './routes/analyze.js';
import type { VisionProvider } from './services/vision/types.js';

export function createApp(provider: VisionProvider) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // behind the host's proxy, so rate limiting sees the real client IP
  app.use(helmet({ contentSecurityPolicy: { directives: { ...helmet.contentSecurityPolicy.getDefaultDirectives(), 'img-src': ["'self'", 'data:', 'blob:'] } } }));
  app.use(cors({ origin: config.CLIENT_ORIGIN }));
  app.use('/api', rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { error: { code: 'RATE_LIMITED', message: 'Too many requests. Please wait a minute and try again.' } } }));
  app.use('/api', analyzeRouter(provider));

  // In production one service serves the built client too (npm run build first).
  const here = path.dirname(fileURLToPath(import.meta.url));
  const clientDist = [path.resolve(here, '../../client/dist'), path.resolve(here, '../../../../client/dist')].find((d) => fs.existsSync(path.join(d, 'index.html'))) ?? '';
  if (clientDist) {
    app.use(express.static(clientDist));
    app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof AppError) {
      res.status(err.status).json({ error: { code: err.code, message: err.message } });
      return;
    }
    console.error('[unhandled]', err);
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong on our side.' } });
  };
  app.use(onError);
  return app;
}
