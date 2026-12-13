import Article from '../models/Article.js';
import { getSettings } from '../models/Settings.js';

/** Sum of the view counters of every article: the real number of article reads. */
export async function realTotalViews() {
  const [r] = await Article.aggregate([{ $group: { _id: null, n: { $sum: '$views' } } }]);
  return r?.n || 0;
}

/** What the website shows: real reads + the admin's offset (never below 0). */
export async function viewCounter() {
  const [real, settings] = await Promise.all([realTotalViews(), getSettings()]);
  const offset = settings.viewCounter?.offset || 0;
  return { real, offset, displayed: Math.max(0, real + offset), show: settings.viewCounter?.show !== false };
}
