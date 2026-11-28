import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { startScheduler } from './jobs/scheduler.js';
import { ensureBaseData } from './scripts/bootstrap.js';

async function main() {
  await connectDB();
  await ensureBaseData();
  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`[server] UP Jansamvad API running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });
  startScheduler();
}

main().catch((e) => {
  console.error('[server] Failed to start:', e.message);
  process.exit(1);
});
