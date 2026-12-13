import mongoose from 'mongoose';
import '../models/all.js';
import User from '../models/User.js';
import Article, { cleanVideoUrl, youtubeId } from '../models/Article.js';
import Notification from '../models/Notification.js';
import Category from '../models/Category.js';
import Settings, { getSettings, clearSettingsCache } from '../models/Settings.js';
import { env } from '../config/env.js';

export const DEFAULT_CATEGORIES = [
  { name: 'उत्तर प्रदेश', nameEn: 'Uttar Pradesh', slug: 'uttar-pradesh', description: 'प्रदेश स्तर की ख़बरें और अपडेट', descriptionEn: 'State news and updates from Uttar Pradesh' },
  { name: 'ज़िला समाचार', nameEn: 'District News', slug: 'district-news', description: 'ज़िलेवार और स्थानीय समाचार', descriptionEn: 'District and local news', children: [{ name: 'अलीगढ़', nameEn: 'Aligarh', slug: 'aligarh' }, { name: 'अतरौली', nameEn: 'Atrauli', slug: 'atrauli' }] },
  { name: 'राजनीति', nameEn: 'Politics', slug: 'politics', description: 'राजनीतिक दल, नेता और चुनाव', descriptionEn: 'Parties, leaders and elections' },
  { name: 'देश', nameEn: 'National', slug: 'national', description: 'भारत भर की ख़बरें', descriptionEn: 'News from across India' },
  { name: 'विदेश', nameEn: 'International', slug: 'international', description: 'दुनिया की ख़बरें', descriptionEn: 'News from around the world' },
  { name: 'क्राइम', nameEn: 'Crime', slug: 'crime', description: 'पुलिस, कानून-व्यवस्था और अपराध', descriptionEn: 'Police, law and order, and crime' },
  { name: 'शिक्षा', nameEn: 'Education', slug: 'education', description: 'स्कूल, कॉलेज, परीक्षा और शिक्षा नीति', descriptionEn: 'Schools, colleges, exams and education policy' },
  { name: 'स्वास्थ्य', nameEn: 'Health', slug: 'health', description: 'स्वास्थ्य सेवाएं और जन-स्वास्थ्य', descriptionEn: 'Health services and public health' },
  { name: 'खेल', nameEn: 'Sports', slug: 'sports', description: 'खेल समाचार और नतीजे', descriptionEn: 'Sports news and results' },
  { name: 'मनोरंजन', nameEn: 'Entertainment', slug: 'entertainment', description: 'सिनेमा, टीवी और संस्कृति', descriptionEn: 'Cinema, TV and culture' },
  { name: 'बिज़नेस-टेक', nameEn: 'Business & Technology', slug: 'business-technology', description: 'कारोबार, अर्थव्यवस्था, विज्ञान और तकनीक', descriptionEn: 'Business, economy, science and technology' },
];

/**
 * Bump DB_VERSION whenever indexes or one-time data fixes change. The work below then runs once
 * (recorded in settings.dbVersion) instead of on every start, which keeps Vercel cold starts fast.
 */
export const DB_VERSION = 6; // 4: unique index on reporter.cardNo (I-Card No.) · 5: on reporter.letterRefNo (letter Ref. No.) · 6: clean video links

export async function maintainDatabase({ force = false } = {}) {
  const settings = await getSettings({ fresh: true });
  if (!force && (settings.dbVersion || 0) >= DB_VERSION) return false;
  const t = Date.now();
  // Data fixes (idempotent)
  await Article.updateMany({ language: { $exists: false } }, { $set: { language: 'hi' } });
  // Video flag: only a real YouTube link counts (invisible copy-paste characters used to make empty links look like videos)
  for (const a of await Article.find({ $or: [{ hasVideo: true }, { videoUrl: { $nin: [null, ''] } }] }).select('videoUrl hasVideo').lean()) {
    const url = cleanVideoUrl(a.videoUrl);
    const hasVideo = Boolean(youtubeId(url));
    // eslint-disable-next-line no-await-in-loop
    if (url !== (a.videoUrl || '') || hasVideo !== Boolean(a.hasVideo)) await Article.updateOne({ _id: a._id }, url ? { $set: { videoUrl: url, hasVideo } } : { $set: { hasVideo: false }, $unset: { videoUrl: 1 } });
  }
  // Broadcast notifications no longer keep a list of every reader (see routes/notifications.js).
  await Notification.updateMany({ audience: { $ne: 'user' }, 'readBy.0': { $exists: true } }, { $unset: { readBy: 1 } });
  for (const c of DEFAULT_CATEGORIES) {
    // eslint-disable-next-line no-await-in-loop
    if (c.descriptionEn) await Category.updateOne({ slug: c.slug, descriptionEn: { $in: [null, ''] } }, { $set: { descriptionEn: c.descriptionEn } });
  }
  // Create the indexes defined in the models and drop old ones that are no longer used.
  for (const name of mongoose.modelNames()) {
    // eslint-disable-next-line no-await-in-loop
    await mongoose.model(name).syncIndexes();
  }
  await Settings.updateOne({ key: 'site' }, { $set: { dbVersion: DB_VERSION } });
  clearSettingsCache();
  console.log(`[db] Database updated to version ${DB_VERSION} in ${Date.now() - t} ms (indexes synced)`);
  return true;
}

/** Runs on every start: creates settings, the default categories and the first admin if they are missing. */
export async function ensureBaseData() {
  await getSettings({ fresh: true });

  if ((await Category.countDocuments()) === 0) {
    let order = 1;
    for (const c of DEFAULT_CATEGORIES) {
      // eslint-disable-next-line no-await-in-loop
      const parent = await Category.create({ name: c.name, nameEn: c.nameEn, slug: c.slug, description: c.description, descriptionEn: c.descriptionEn, order: order++ });
      for (const ch of c.children || []) {
        // eslint-disable-next-line no-await-in-loop
        await Category.create({ ...ch, parent: parent._id, order: order++, showOnHome: false });
      }
    }
    console.log('[bootstrap] Default categories created');
  }

  await maintainDatabase();

  // Administrator accounts are stored in the database (bcrypt-hashed). Manage them with `npm run admin`.
  // ADMIN_EMAIL / ADMIN_PASSWORD in .env are only a one-time fallback for a brand-new, empty database.
  if (await User.exists({ role: 'admin' })) {
    if (env.ADMIN_PASSWORD) console.warn('[security] An administrator already exists in the database. Remove ADMIN_PASSWORD from .env; it is no longer used.');
  } else {
    if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
      console.warn('[bootstrap] No administrator exists yet. Create one with:  npm run admin -- create');
      return;
    }
    try {
      await User.create({ name: env.ADMIN_NAME, email: env.ADMIN_EMAIL.toLowerCase(), password: env.ADMIN_PASSWORD, role: 'admin', status: 'active' });
      console.log(`[bootstrap] Administrator created: ${env.ADMIN_EMAIL}`);
    } catch (e) {
      if (e.code !== 11000) throw e; // another process created it at the same moment
    }
  }
}
