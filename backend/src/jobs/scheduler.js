import { articlePath } from '../utils/lang.js';
import Article from '../models/Article.js';
import Poll from '../models/Poll.js';
import { notifyUser } from '../utils/notify.js';
import { runArchive } from '../services/archive.js';

/** Publishes scheduled articles and closes polls whose end time has passed. */
async function tick() {
  const now = new Date();
  try {
    const due = await Article.find({ status: 'scheduled', publishedAt: { $lte: now } }).populate('author', 'role');
    for (const a of due) {
      a.status = 'published';
      a.log('published (scheduled)', null);
      // eslint-disable-next-line no-await-in-loop
      await a.save();
      if (a.author?.role === 'reporter') notifyUser(a.author._id, { title: 'Your article is now live', message: a.title, link: articlePath(a) });
    }
    await Poll.updateMany({ status: 'active', endAt: { $ne: null, $lte: now } }, { status: 'closed', closedAt: now });
  } catch (e) {
    console.error('[scheduler]', e.message);
  }
  // Archive old articles (only when switched on in Settings); a small batch per run
  try {
    await runArchive({ limit: 25 });
  } catch (e) {
    console.error('[archive]', e.message);
  }
}

let lastRun = 0;
let running = null;
/**
 * Runs the jobs at most once a minute. On Vercel (no always-on server) this is called from incoming
 * requests, so scheduled stories go live on the first visit after their time.
 */
export function runDueJobs() {
  if (Date.now() - lastRun < 60 * 1000) return running || Promise.resolve();
  lastRun = Date.now();
  running = tick().finally(() => { running = null; });
  return running;
}

export function startScheduler() {
  tick();
  return setInterval(tick, 60 * 1000);
}
