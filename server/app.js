import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { requestLogger } from './middleware/logger.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { reportsRouter } from './routes/reports.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export const createApp = ({ store, log = true }) => {
  const app = express();

  if (log) app.use(requestLogger);                            // 1. first, so every request is logged, even broken ones
  app.use(express.json());                                    // 2. parse JSON bodies before any route reads req.body

  // 3. Serve only the front-end folders, never the project root (it holds server code and later .env).
  app.use(express.static(path.join(ROOT, 'public')));
  app.use('/src', express.static(path.join(ROOT, 'src')));
  app.use('/assets', express.static(path.join(ROOT, 'assets')));

  app.use('/api/reports', reportsRouter(store));              // 4. the API

  app.use(notFound);                                          // 5. nothing matched
  app.use(errorHandler);                                      // 6. last: catches errors thrown above
  return app;
};
