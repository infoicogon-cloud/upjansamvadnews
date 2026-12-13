import { Router } from 'express';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import Article, { PUBLIC_FILTER } from '../models/Article.js';
import Category from '../models/Category.js';
import User from '../models/User.js';
import Ad from '../models/Ad.js';
import Popup from '../models/Popup.js';
import Notice from '../models/Notice.js';
import Poll from '../models/Poll.js';
import IssuedDocument from '../models/IssuedDocument.js';
import { ContactMessage, DailyView, istDay } from '../models/misc.js';
import { viewCounter } from '../services/views.js';
import { weather, weatherCities, market, cricket } from '../services/live.js';
import Rashifal, { RASHIS } from '../models/Rashifal.js';
import { getSettings } from '../models/Settings.js';
import { asyncHandler, ApiError } from '../utils/ApiError.js';
import { parse, paginate, pageMeta, escapeRegex } from '../utils/validate.js';
import { LIST_FIELDS, POPULATE } from '../services/articles.js';
import { authorPublic } from '../utils/people.js';
import { notifyAll } from '../utils/notify.js';
import { cleanText } from '../utils/html.js';
import { UP_DISTRICTS } from '../utils/districts.js';
import { serializePoll } from './polls.js';
import { langOf, forLang } from '../utils/lang.js';
import { memo, cdn } from '../utils/cache.js';

const router = Router();
const MAX_COUNT = 5000;

const listQuery = (filter, limit, sort = { publishedAt: -1 }) =>
  Article.find(filter).select(LIST_FIELDS).sort(sort).limit(limit).populate(POPULATE).lean();

const activeWindow = () => {
  const now = new Date();
  return {
    $and: [
      { $or: [{ startAt: null }, { startAt: { $exists: false } }, { startAt: { $lte: now } }] },
      { $or: [{ endAt: null }, { endAt: { $exists: false } }, { endAt: { $gte: now } }] },
    ],
  };
};

// ---------- Site settings (public subset)
router.get('/settings', cdn(60), asyncHandler(async (_req, res) => {
  const s = await getSettings();
  res.json({
    siteName: s.siteName, siteNameHi: s.siteNameHi, tagline: s.tagline, taglineEn: s.taglineEn, logo: s.logo, regNo: s.regNo,
    address: s.address, phone: s.phone, email: s.email, whatsapp: s.whatsapp, social: s.social, aboutText: s.aboutText, aboutTextEn: s.aboutTextEn,
    seoTitle: s.seoTitle, seoDescription: s.seoDescription, seoTitleEn: s.seoTitleEn, seoDescriptionEn: s.seoDescriptionEn, seoKeywords: s.seoKeywords,
    englishEdition: s.englishEdition !== false,
    breakingTickerEnabled: s.breakingTickerEnabled, commentsEnabled: s.commentsEnabled, pollRequireLogin: s.pollRequireLogin,
    reporterSelfRegistration: s.reporterSelfRegistration, userRegistration: s.userRegistration,
    advertiseEnabled: Boolean(s.advertise?.enabled),
    gaId: s.analytics?.gaId || '', gaSkipStaff: s.analytics?.skipStaff !== false,
    live: { ticker: s.live?.tickerEnabled !== false, sidebar: s.live?.sidebarEnabled !== false, cricket: Boolean(s.live?.cricketApiKey), weatherCity: s.live?.weatherCity || 'Aligarh' },
  });
}));

// ---------- Live widgets (weather, market, cricket, rashifal)
const liveFail = (res, e) => res.status(503).json({ message: 'Live data is not available right now', detail: e.message });
router.get('/live/weather', cdn(300), async (req, res) => {
  try { res.json({ ...(await weather(req.query.city)), cities: weatherCities() }); } catch (e) { liveFail(res, e); }
});
router.get('/live/market', cdn(120), async (_req, res) => {
  try { res.json(await market()); } catch (e) { liveFail(res, e); }
});
router.get('/live/cricket', cdn(120), async (_req, res) => {
  try {
    const c = await cricket();
    res.json({ enabled: c.enabled, matches: c.matches || [], fetchedAt: c.fetchedAt, stale: c.stale });
  } catch (e) { liveFail(res, e); }
});
// Today's rashifal (IST); falls back to the latest one written before today
router.get('/live/rashifal', cdn(300), asyncHandler(async (req, res) => {
  const today = istDay();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date || '') ? req.query.date : today;
  const doc = (await Rashifal.findOne({ date }).lean()) || (date === today ? await Rashifal.findOne({ date: { $lt: today } }).sort({ date: -1 }).lean() : null);
  res.json({ today, date: doc?.date || null, signs: RASHIS, items: doc?.items || [] });
}));

// ---------- "Advertise with us" page: bank details + payment QR set by the admin
router.get('/advertise', cdn(60), asyncHandler(async (_req, res) => {
  const s = await getSettings();
  const a = s.advertise?.toObject ? s.advertise.toObject() : s.advertise;
  if (!a?.enabled) throw ApiError.notFound('This page is not available');
  res.json({
    advertise: {
      ...a,
      whatsapp: a.whatsapp || s.whatsapp || '',
      phone: a.phone || s.phone || '',
      email: s.email || '',
    },
  });
}));

// ---------- Categories as a tree
const categoryTree = () => memo('categories', 60_000, async () => {
  const cats = await Category.find({ active: true }).sort({ order: 1, name: 1 }).lean();
  const parents = cats.filter((c) => !c.parent);
  return parents.map((p) => ({ ...p, children: cats.filter((c) => String(c.parent) === String(p._id)) }));
});

router.get('/categories', cdn(120), asyncHandler(async (_req, res) => {
  res.json({ items: await categoryTree() });
}));

router.get('/districts', cdn(300), asyncHandler(async (req, res) => {
  const lang = langOf(req);
  const items = await memo(`districts:${lang}`, 120_000, async () => {
    const counts = await Article.aggregate([
      { $match: { ...PUBLIC_FILTER(lang), district: { $nin: [null, ''] } } },
      { $group: { _id: '$district', count: { $sum: 1 } } },
    ]);
    const map = Object.fromEntries(counts.map((c) => [c._id, c.count]));
    return UP_DISTRICTS.map((d) => ({ ...d, count: map[d.en] || 0 }));
  });
  res.json({ items });
}));

// Most-read stories of the week + the homepage poll: shown in the sidebar of every page.
const trendingFor = (lang) => memo(`trending:${lang}`, 60_000, () => {
  const weekAgo = new Date(Date.now() - 7 * 864e5);
  return listQuery({ ...PUBLIC_FILTER(lang), publishedAt: { $gte: weekAgo, $lte: new Date() } }, 8, { views: -1, publishedAt: -1 });
});
const homePollFor = (lang) => memo(`homepoll:${lang}`, 30_000, async () => {
  const polls = await Poll.find({ status: 'active', showOnHome: true, ...forLang(lang), ...activeWindow() }).sort({ createdAt: -1 }).limit(1).lean();
  return polls[0] ? serializePoll(polls[0], { hasVoted: false }) : null;
});

router.get('/sidebar', cdn(60), asyncHandler(async (req, res) => {
  const lang = langOf(req);
  const [trending, poll] = await Promise.all([trendingFor(lang), homePollFor(lang)]);
  res.json({ trending, poll });
}));

// ---------- Homepage bundle
router.get('/home', cdn(30, 300), asyncHandler(async (req, res) => {
  const lang = langOf(req);
  const data = await memo(`home:${lang}`, 20_000, async () => {
    const base = PUBLIC_FILTER(lang);
    const cats = (await categoryTree()).filter((c) => c.showOnHome !== false);
    const [breaking, featured, latest, trending, videos, poll, sectionLists] = await Promise.all([
      Article.find({ ...base, isBreaking: true }).select('title slug language publishedAt').sort({ publishedAt: -1 }).limit(12).lean(),
      listQuery({ ...base, isFeatured: true }, 6),
      listQuery(base, 14),
      trendingFor(lang),
      listQuery({ ...base, hasVideo: true }, 4),
      homePollFor(lang),
      Promise.all(cats.map((c) => listQuery({ ...base, category: c._id }, 5))),
    ]);
    const sections = cats.map((c, i) => ({ category: { ...c, children: undefined }, items: sectionLists[i] })).filter((s) => s.items.length);
    return { breaking, featured, latest, trending, videos, sections, poll };
  });
  res.json(data);
}));

// ---------- Article listing / search
router.get('/articles', cdn(30, 300), asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query, { defLimit: 12, maxLimit: 50 });
  const filter = PUBLIC_FILTER(langOf(req));
  const { category, district, tag, q, date, from, to, breaking, featured, author, video } = req.query;
  let categoryDoc = null;
  if (category) {
    categoryDoc = await Category.findOne({ slug: String(category), active: true }).lean();
    if (!categoryDoc) throw ApiError.notFound('Category not found');
    if (categoryDoc.parent) filter.subcategory = categoryDoc._id;
    else filter.category = categoryDoc._id;
  }
  // Districts come from a fixed list, so an exact match can use the index.
  if (district) filter.district = UP_DISTRICTS.find((d) => d.en.toLowerCase() === String(district).toLowerCase())?.en || String(district);
  if (tag) filter.tags = String(tag);
  if (breaking === 'true') filter.isBreaking = true;
  if (featured === 'true') filter.isFeatured = true;
  if (video === 'true') filter.hasVideo = true;
  if (author && mongoose.isValidObjectId(author)) filter.author = author;
  let usedText = false;
  if (q) {
    const term = String(q).trim().slice(0, 100);
    // Searching a section name ("Crime", "क्राइम") shows that section.
    const exact = new RegExp(`^${escapeRegex(term)}$`, 'i');
    const cat = await Category.findOne({ active: true, $or: [{ name: exact }, { nameEn: exact }, { slug: term.toLowerCase() }] }).lean();
    if (cat) {
      if (cat.parent) filter.subcategory = cat._id;
      else filter.category = cat._id;
    } else {
      // Full-text index; results are ranked so stories containing more of the words come first.
      filter.$text = { $search: term.replace(/["\\-]/g, ' ') };
      usedText = true;
    }
  }
  if (date) {
    const d = new Date(date);
    if (!Number.isNaN(d.getTime())) {
      const start = new Date(d); start.setHours(0, 0, 0, 0);
      const end = new Date(d); end.setHours(23, 59, 59, 999);
      filter.publishedAt = { $gte: start, $lte: end < new Date() ? end : new Date() };
    }
  } else if (from || to) {
    filter.publishedAt = { $lte: to ? new Date(to) : new Date(), ...(from ? { $gte: new Date(from) } : {}) };
  }
  const ranked = (f) => (f.$text ? Article.find(f, { score: { $meta: 'textScore' } }).sort({ score: { $meta: 'textScore' }, publishedAt: -1 }) : Article.find(f).sort({ publishedAt: -1 }));
  const run = (f) => Promise.all([
    ranked(f).select(LIST_FIELDS).skip(skip).limit(limit).populate(POPULATE).lean(),
    Article.countDocuments(f, { limit: MAX_COUNT }), // counting stops at MAX_COUNT, enough for paging
  ]);
  let [items, total] = await run(filter);
  if (usedText && !total) {
    // Nothing matched whole words: fall back to part-of-word matching on recent headlines (e.g. "अलीग" → "अलीगढ़").
    const { $text, ...rest } = filter;
    const rx = new RegExp(escapeRegex(String(q).trim().slice(0, 100)), 'i');
    const yearAgo = new Date(Date.now() - 365 * 864e5);
    [items, total] = await run({ ...rest, publishedAt: { ...(rest.publishedAt || {}), $gte: rest.publishedAt?.$gte > yearAgo ? rest.publishedAt.$gte : yearAgo, $lte: rest.publishedAt?.$lte || new Date() }, $or: [{ title: rx }, { tags: rx }, { location: rx }] });
  }
  let children = [];
  if (categoryDoc && !categoryDoc.parent) children = await Category.find({ parent: categoryDoc._id, active: true }).sort({ order: 1 }).lean();
  res.json({ items, category: categoryDoc, children, ...pageMeta(total, page, limit) });
}));

// Story page: read-only so the CDN can cache it. Views are counted by POST /articles/:slug/view.
router.get('/articles/:slug', cdn(60, 600), asyncHandler(async (req, res) => {
  const article = await Article.findOne({ slug: req.params.slug, ...PUBLIC_FILTER() })
    .select('-history')
    .populate(POPULATE)
    .lean();
  if (!article) throw ApiError.notFound('This news story is not available');
  const settings = await getSettings();
  const related = await listQuery(
    { ...PUBLIC_FILTER(article.language || 'hi'), _id: { $ne: article._id }, $or: [{ category: article.category?._id }, ...(article.tags?.length ? [{ tags: { $in: article.tags } }] : [])] },
    6,
  );
  article.author = authorPublic(article.author);
  article.commentsOpen = settings.commentsEnabled && article.commentsEnabled !== false;
  res.json({ article, related });
}));

const viewLimiter = rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false, message: { ok: false } });
router.post('/articles/:slug/view', viewLimiter, asyncHandler(async (req, res) => {
  const r = await Article.updateOne({ slug: String(req.params.slug), status: 'published' }, { $inc: { views: 1 } });
  if (r.modifiedCount) {
    // The daily count is secondary: a failure here must not turn a counted read into an error
    await DailyView.updateOne({ _id: istDay() }, { $inc: { views: 1 } }, { upsert: true, setDefaultsOnInsert: false })
      .catch((e) => console.warn(`[views] daily count failed: ${e.message}`));
  }
  res.json({ ok: true });
}));

// ---------- Site-wide "Total views" counter (header / footer)
router.get('/stats', cdn(60), asyncHandler(async (_req, res) => {
  const c = await memo('public:views', 60 * 1000, viewCounter);
  res.json({ totalViews: c.show ? c.displayed : null });
}));

// ---------- Author page
router.get('/authors/:id', cdn(300), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw ApiError.notFound();
  const u = await User.findOne({ _id: req.params.id, role: { $in: ['reporter', 'admin'] } }).lean();
  if (!u) throw ApiError.notFound('Author not found');
  res.json({ author: { ...authorPublic(u), bio: u.reporter?.bio } });
}));

// ---------- Public reporter ID verification (QR code on the ID card)
router.get('/verify/:reporterId', asyncHandler(async (req, res) => {
  const u = await User.findOne({ role: 'reporter', 'reporter.reporterId': String(req.params.reporterId).toUpperCase() }).lean();
  if (!u) throw ApiError.notFound('No reporter found with this ID');
  const valid = u.status === 'active' && (!u.reporter.validUpto || new Date(u.reporter.validUpto) >= new Date());
  // Show the number printed on the reporter's current card, so it can be matched against the card in hand
  const card = await IssuedDocument.findOne({ type: 'idcard', reporter: u._id, isCurrent: true }).select('number').lean();
  res.json({
    reporter: {
      name: u.name, reporterId: u.reporter.reporterId, cardNo: card?.number || u.reporter.cardNo || null, designation: u.reporter.designation, district: u.reporter.district,
      area: u.reporter.area, photo: u.reporter.photo, joiningDate: u.reporter.joiningDate, validUpto: u.reporter.validUpto, status: u.status, valid,
    },
  });
}));

// ---------- Ads
router.get('/ads', cdn(60), asyncHandler(async (_req, res) => {
  const items = await Ad.find({ active: true, ...activeWindow() }).select('title description image link position device order').sort({ order: 1, createdAt: -1 }).lean();
  res.json({ items });
}));

router.post('/ads/impressions', asyncHandler(async (req, res) => {
  const ids = (Array.isArray(req.body?.ids) ? req.body.ids : []).filter((id) => mongoose.isValidObjectId(id)).slice(0, 20);
  if (ids.length) await Ad.updateMany({ _id: { $in: ids } }, { $inc: { impressions: 1 } });
  res.json({ ok: true });
}));

router.get('/ads/:id/click', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw ApiError.notFound();
  const ad = await Ad.findByIdAndUpdate(req.params.id, { $inc: { clicks: 1 } }, { new: true }).lean();
  if (!ad?.link || !/^https?:\/\//.test(ad.link)) return res.redirect('/');
  res.redirect(ad.link);
}));

// ---------- Popups
router.get('/popups', cdn(60), asyncHandler(async (req, res) => {
  const items = await Popup.find({ active: true, ...forLang(langOf(req)), ...activeWindow() }).sort({ updatedAt: -1 }).limit(1).lean();
  res.json({ items });
}));

// ---------- Events / notices shown on the website
router.get('/events', cdn(60), asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query, { defLimit: 12 });
  const now = new Date();
  const filter = { status: 'active', showOnWebsite: true, ...forLang(langOf(req)), publishAt: { $lte: now }, $or: [{ expiresAt: null }, { expiresAt: { $exists: false } }, { expiresAt: { $gte: now } }] };
  const [items, total] = await Promise.all([
    Notice.find(filter).select('-readBy -reporters -districts').sort({ eventDate: -1, publishAt: -1 }).skip(skip).limit(limit).lean(),
    Notice.countDocuments(filter),
  ]);
  res.json({ items, ...pageMeta(total, page, limit) });
}));

// ---------- Contact form
const contactLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, message: { message: 'Too many messages. Please try later.' } });
router.post('/contact', contactLimiter, asyncHandler(async (req, res) => {
  const data = parse(
    z.object({
      name: z.string().trim().min(2, 'Enter your name').max(120),
      email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
      mobile: z.string().trim().max(20).optional(),
      subject: z.string().trim().max(200).optional(),
      message: z.string().trim().min(10, 'Write a message of at least 10 characters').max(3000),
    }),
    req.body,
  );
  await ContactMessage.create(Object.fromEntries(Object.entries(data).map(([k, v]) => [k, cleanText(v)])));
  notifyAll({ title: 'New contact message', message: `${data.name}: ${data.subject || data.message.slice(0, 60)}`, link: '/admin/messages', audience: 'admins' });
  res.status(201).json({ message: 'Thank you. Your message has been sent.' });
}));

export default router;
