import express from 'express';
import cors from 'cors';
import { authenticate } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { authRouter } from './routes/auth.js';
import { cohortsRouter } from './routes/cohorts.js';
import { studentsRouter } from './routes/students.js';
import { outreachRouter } from './routes/outreach.js';

// Builds the Express app. The repository is injected so tests can use the
// in-memory implementation and production can use Prisma/PostgreSQL.
export function createApp({ repo, config, logRequests = false }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: config.corsOrigins, allowedHeaders: ['Content-Type', 'Authorization'], exposedHeaders: ['Content-Disposition'] }));
  app.use(express.json({ limit: '2mb' }));

  if (logRequests) {
    // Logs method, path, status and duration only: never bodies or tokens.
    app.use((req, res, next) => {
      const start = Date.now();
      res.on('finish', () => console.log(`${req.method} ${req.path} ${res.statusCode} ${Date.now() - start}ms`));
      next();
    });
  }

  const auth = authenticate({ repo, secret: config.jwtSecret });

  app.get('/api/health', async (_req, res) => {
    try {
      await repo.ping();
      res.json({ status: 'ok', dataSource: repo.kind, time: new Date().toISOString() });
    } catch {
      res.status(503).json({ status: 'degraded', error: { code: 'DATABASE_UNAVAILABLE', message: 'Database is not reachable.' } });
    }
  });

  app.use('/api/auth', authRouter({ repo, config, authenticate: auth }));
  app.use('/api/cohorts', auth, cohortsRouter({ repo, config }));
  app.use('/api/students', auth, studentsRouter({ repo, config }));
  app.use('/api/outreach', auth, outreachRouter({ repo, config }));

  app.use('/api', notFoundHandler);
  app.use(errorHandler);
  return app;
}
