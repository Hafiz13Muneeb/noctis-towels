// NOCTIS Towels — Express entrypoint.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';

import { env } from './config/env.js';
import { prisma } from './config/db.js';
import routes from './routes/index.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import { HttpError } from './utils/httpError.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

const cspDirectives = {
  defaultSrc: ["'self'"],
  baseUri: ["'self'"],
  frameAncestors: ["'self'"],
  objectSrc: ["'none'"],
  'img-src': [
    "'self'",
    'data:',
    'blob:',
    'https://res.cloudinary.com',
    'https://images.unsplash.com',
    'https://*.googleusercontent.com',
  ],
  'script-src': ["'self'", "'unsafe-inline'", 'https://cdn.tailwindcss.com', 'https://cdn.jsdelivr.net'],
  'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
  'font-src': ["'self'", 'https://fonts.gstatic.com'],
  'connect-src': ["'self'"],
};
// Don't upgrade same-origin http requests in dev (breaks localhost).
if (env.isProd) cspDirectives['upgrade-insecure-requests'] = [];

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: { directives: cspDirectives },
  }),
);

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || env.corsOrigins.length === 0 || env.corsOrigins.includes(origin)) return cb(null, true);
      return cb(new HttpError(403, `Origin not allowed: ${origin}`));
    },
  }),
);

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));

// Global API rate limit
app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { ok: false, error: 'Too many requests. Try again later.' },
  }),
);

// Health check
app.get('/api/health', (req, res) => res.json({ ok: true, uptime: process.uptime() }));

// Static storefront (public/) — /admin resolves to admin.html via extensions
app.use(
  express.static(path.join(__dirname, '..', 'public'), {
    extensions: ['html'],
    maxAge: env.isProd ? '1d' : 0,
    setHeaders(res, filePath) {
      if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
    },
  }),
);

// Direct admin entry — no storefront links on purpose (owner-only knowledge).
app.get('/adminLogin', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'admin.html'));
});

// API routes
app.use('/api', routes);

// 404 → JSON for API paths, minimal page otherwise
app.use(notFound);

// Central error handler (last)
app.use(errorHandler);

// Start
const server = app.listen(env.port, () => {
  console.log(`✦ NOCTIS server running on http://localhost:${env.port} [${env.nodeEnv}]`);
  console.log(`  Storefront: /   ·   Admin panel: /admin`);
});

// Graceful shutdown
async function shutdown(signal) {
  console.log(`\n${signal} received — shutting down…`);
  server.close(async () => {
    try {
      await prisma.$disconnect();
    } catch {
      /* already gone */
    }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5_000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
