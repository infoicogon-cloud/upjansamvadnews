/**
 * Vercel serverless entry: the whole Express API runs as one function.
 * vercel.json sends /api/*, /sitemap.xml, /robots.txt and story pages (for share previews) here;
 * everything else is the static React build.
 */
import { connectDB } from '../backend/src/config/db.js';
import { ensureBaseData } from '../backend/src/scripts/bootstrap.js';
import { createApp } from '../backend/src/app.js';

const app = createApp();
let ready = null;

export default async function handler(req, res) {
  // One database connection per warm instance; base data (settings, categories) is checked once.
  ready = ready || (async () => { await connectDB(); await ensureBaseData(); })().catch((e) => { ready = null; throw e; });
  try {
    await ready;
  } catch (e) {
    console.error('[vercel] Database connection failed:', e.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ message: 'The server cannot reach the database right now. Please try again shortly.' }));
    return;
  }
  return app(req, res);
}
