import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { createApp } from './app.js';
import { aiEnabled } from './coach.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.DATA_DIR || path.join(here, '..', 'data');
const db = openDb(path.join(dataDir, 'alpha.db'));
const app = createApp(db, { uploadDir: path.join(dataDir, 'uploads') });
const port = Number(process.env.PORT) || 3000;

const server = app.listen(port, () => {
  console.log(`ALPHA MUSCLES running on http://localhost:${port}`);
  console.log(`ALPHA AI: ${aiEnabled() ? 'Claude-powered conversations enabled' : 'built-in coaching engine (set ANTHROPIC_API_KEY for Claude-powered chat)'}`);
});

const shutdown = () => { server.close(() => { db.close(); process.exit(0); }); setTimeout(() => process.exit(0), 3000).unref(); };
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
