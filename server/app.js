import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sessionMiddleware, requireAuth, csrfGuard } from './auth.js';
import { HttpError } from './http.js';
import authRoutes from './routes/auth.js';
import profileRoutes from './routes/profile.js';
import workoutRoutes from './routes/workouts.js';
import nutritionRoutes from './routes/nutrition.js';
import progressRoutes from './routes/progress.js';
import coachRoutes from './routes/coach.js';
import gameRoutes from './routes/game.js';

const here = path.dirname(fileURLToPath(import.meta.url));

export function createApp(db, { uploadDir = path.join(here, '..', 'data', 'uploads'), serveClient = true } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.locals.deleteUserFiles = (userId) => fs.rmSync(path.join(uploadDir, String(userId)), { recursive: true, force: true });

  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin',
      'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    });
    next();
  });

  const api = express.Router();
  // Photo upload route sets its own larger body limit.
  api.use((req, res, next) => (req.path === '/progress/photos' && req.method === 'POST' ? next() : express.json({ limit: '200kb' })(req, res, next)));
  api.use(sessionMiddleware(db));
  api.use(csrfGuard);
  api.get('/health', (_req, res) => res.json({ ok: true }));
  api.use('/auth', authRoutes(db));
  api.use('/profile', requireAuth, profileRoutes(db));
  api.use('/training', requireAuth, workoutRoutes(db));
  api.use('/nutrition', requireAuth, nutritionRoutes(db));
  api.use('/progress', requireAuth, progressRoutes(db, { uploadDir }));
  api.use('/coach', requireAuth, coachRoutes(db));
  api.use('/', requireAuth, gameRoutes(db));
  api.use((_req, res) => res.status(404).json({ error: 'Not found' }));
  // eslint-disable-next-line no-unused-vars
  api.use((err, req, res, _next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, details: err.details });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large' });
    console.error(`[api] ${req.method} ${req.originalUrl}`, err);
    res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
  });
  app.use('/api', api);

  const dist = path.join(here, '..', 'client', 'dist');
  if (serveClient && fs.existsSync(dist)) {
    app.use(express.static(dist, { index: false, maxAge: '1y', immutable: true, setHeaders: (res, file) => { if (file.endsWith('.html')) res.set('Cache-Control', 'no-cache'); } }));
    app.get(/^(?!\/api).*/, (_req, res) => res.set('Cache-Control', 'no-cache').sendFile(path.join(dist, 'index.html')));
  }
  return app;
}
