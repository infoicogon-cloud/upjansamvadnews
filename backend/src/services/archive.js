import Article from '../models/Article.js';
import Ad from '../models/Ad.js';
import Popup from '../models/Popup.js';
import Notice from '../models/Notice.js';
import Category from '../models/Category.js';
import { getSettings } from '../models/Settings.js';
import { deleteMedia, mediaIdFromUrl } from '../utils/storage.js';
import { escapeRegex } from '../utils/validate.js';

/**
 * Automatic archiving: published articles older than `settings.archive.afterMonths` (default 12) are moved to
 * status 'archived' (hidden from the website, visible to admins in the Archive tab) and all their images are
 * deleted from storage. It only runs when an admin has switched it on in Settings.
 */

export const archiveMonths = (settings) => Math.max(1, Number(settings.archive?.afterMonths) || 12);

export function archiveCutoff(months) {
  const d = new Date();
  d.setMonth(d.getMonth() - months);
  return d;
}

export const archiveFilter = (months) => ({ status: 'published', publishedAt: { $lte: archiveCutoff(months) } });

// <img src="…"> inside the article text
const IMG_SRC = /<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi;
const contentImages = (html = '') => [...String(html).matchAll(IMG_SRC)].map((m) => m[1]);

/** Removes images (and figures that hold an image, with their caption) from the article text. */
export function stripImages(html = '') {
  return String(html)
    .replace(/<figure\b[^>]*>(?:(?!<\/figure>)[\s\S])*?<img\b[\s\S]*?<\/figure>/gi, '')
    .replace(/<img\b[^>]*>/gi, '')
    .replace(/<p>\s*(?:<br\s*\/?>)?\s*<\/p>/gi, ''); // paragraphs left empty
}

/**
 * A short, stable piece of the URL that identifies the stored file whatever the host prefix is, or null for an
 * image this site does not store (an external link: nothing to delete).
 */
function mediaKey(url) {
  const id = mediaIdFromUrl(url);
  if (id) return id;
  const priv = /\/api\/media\/c\/([\w-]+)/.exec(url || '');
  if (priv) return priv[1];
  const pub = /res\.cloudinary\.com\/[^/]+\/image\/upload\/(?:[^/]+\/)*?(?:v\d+\/)?([^?#]+)/.exec(url || '');
  if (pub) return pub[1];
  return null;
}

/** True when another live part of the site still shows this file (shared media must not be deleted). */
async function usedElsewhere(key, articleId, settingsJson) {
  if (settingsJson.includes(key)) return true;
  const rx = new RegExp(escapeRegex(key));
  const [art, ad, popup, notice, cat] = await Promise.all([
    Article.exists({ _id: { $ne: articleId }, status: { $ne: 'archived' }, $or: [{ featuredImage: rx }, { images: rx }, { content: rx }] }),
    Ad.exists({ image: rx }),
    Popup.exists({ image: rx }),
    Notice.exists({ $or: [{ image: rx }, { 'attachment.url': rx }] }),
    Category.exists({ image: rx }),
  ]);
  return Boolean(art || ad || popup || notice || cat);
}

/** Archives one article and deletes its images. Returns how many files were deleted. */
export async function archiveArticle(article, { months, settingsJson }) {
  const urls = [...new Set([article.featuredImage, ...(article.images || []), ...contentImages(article.content)].filter(Boolean))];
  let deleted = 0;
  for (const url of urls) {
    const key = mediaKey(url);
    // eslint-disable-next-line no-await-in-loop
    if (!key || (await usedElsewhere(key, article._id, settingsJson))) continue;
    // eslint-disable-next-line no-await-in-loop
    await deleteMedia(url);
    deleted++;
  }
  article.featuredImage = '';
  article.featuredImageCaption = '';
  article.images = [];
  article.content = stripImages(article.content);
  article.status = 'archived';
  article.archivedAt = new Date();
  article.isBreaking = false;
  article.isFeatured = false;
  article.log('archived', null, `Older than ${months} months: moved to archive, ${urls.length} image(s) removed`);
  await article.save();
  return deleted;
}

/**
 * Archives up to `limit` due articles (oldest first). Small batches keep each run short, which matters on Vercel
 * where jobs run inside normal requests.
 */
export async function runArchive({ limit = 25, force = false } = {}) {
  const settings = await getSettings({ fresh: true });
  if (!force && !settings.archive?.enabled) return { archived: 0, imagesDeleted: 0, remaining: 0, skipped: true };
  const months = archiveMonths(settings);
  const settingsJson = JSON.stringify(settings);
  const due = await Article.find(archiveFilter(months)).sort({ publishedAt: 1 }).limit(limit);
  let imagesDeleted = 0;
  let archived = 0;
  for (const a of due) {
    try {
      // eslint-disable-next-line no-await-in-loop
      imagesDeleted += await archiveArticle(a, { months, settingsJson });
      archived++;
    } catch (e) {
      console.error(`[archive] ${a._id}: ${e.message}`);
    }
  }
  const remaining = await Article.countDocuments(archiveFilter(months));
  if (archived) console.log(`[archive] ${archived} article(s) archived, ${imagesDeleted} image(s) deleted, ${remaining} left`);
  return { archived, imagesDeleted, remaining };
}

/** What would be archived right now (for the Settings preview). */
export async function archivePreview() {
  const settings = await getSettings({ fresh: true });
  const months = archiveMonths(settings);
  const filter = archiveFilter(months);
  const [due, oldest, archivedTotal] = await Promise.all([
    Article.countDocuments(filter),
    Article.findOne(filter).select('title publishedAt').sort({ publishedAt: 1 }).lean(),
    Article.countDocuments({ status: 'archived' }),
  ]);
  return { enabled: Boolean(settings.archive?.enabled), months, cutoff: archiveCutoff(months), due, oldest, archivedTotal };
}
