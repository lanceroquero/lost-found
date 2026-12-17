import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createRepository } from './repository.js';
import { createAuth } from './middleware/auth.js';
import { requestLogger } from './middleware/logger.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { authRouter } from './routes/auth.js';
import { reportsRouter } from './routes/reports.js';
import { meRouter } from './routes/me.js';
import { adminRouter } from './routes/admin.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export const createApp = ({ db, jwtSecret, jwtExpiresIn = '15m', bcryptRounds = 10, log = true }) => {
  const repo = createRepository(db);
  const auth = createAuth({ repo, jwtSecret, jwtExpiresIn });
  const app = express();

  if (log) app.use(requestLogger);                            // 1. first, so every request is logged, even broken ones
  app.get('/healthz', (req, res) => res.json({ ok: true }));  // lets the host check that the server is up
  app.use(express.json());                                    // 2. parse JSON bodies before any route reads req.body

  // 3. Serve only the front-end folders, never the project root (it holds server code and .env).
  app.use(express.static(path.join(ROOT, 'public')));
  app.use('/src', express.static(path.join(ROOT, 'src')));
  app.use('/assets', express.static(path.join(ROOT, 'assets')));

  app.use('/api/auth', authRouter({ repo, auth, bcryptRounds })); // 4. the API
  app.use('/api/reports', reportsRouter({ repo, auth }));
  app.use('/api/me', meRouter({ repo, auth }));
  app.use('/api/admin', adminRouter({ repo, auth }));

  app.use(notFound);                                          // 5. nothing matched
  app.use(errorHandler);                                      // 6. last: catches errors thrown above
  app.locals.repo = repo;
  return app;
};
