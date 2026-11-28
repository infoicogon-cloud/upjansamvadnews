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
import { ContactMessage } from '../models/misc.js';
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

const router = Router();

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
router.get('/settings', asyncHandler(async (_req, res) => {
  const s = await getSettings();
  res.json({
    siteName: s.siteName, siteNameHi: s.siteNameHi, tagline: s.tagline, taglineEn: s.taglineEn, logo: s.logo, regNo: s.regNo,
    address: s.address, phone: s.phone, email: s.email, whatsapp: s.whatsapp, social: s.social, aboutText: s.aboutText, aboutTextEn: s.aboutTextEn,
    seoTitle: s.seoTitle, seoDescription: s.seoDescription, seoTitleEn: s.seoTitleEn, seoDescriptionEn: s.seoDescriptionEn, seoKeywords: s.seoKeywords,
    englishEdition: s.englishEdition !== false,
    breakingTickerEnabled: s.breakingTickerEnabled, commentsEnabled: s.commentsEnabled, pollRequireLogin: s.pollRequireLogin,
    reporterSelfRegistration: s.reporterSelfRegistration, userRegistration: s.userRegistration,
  });
}));

// ---------- Categories as a tree
router.get('/categories', asyncHandler(async (_req, res) => {
  const cats = await Category.find({ active: true }).sort({ order: 1, name: 1 }).lean();
  const parents = cats.filter((c) => !c.parent);
  const tree = parents.map((p) => ({ ...p, children: cats.filter((c) => String(c.parent) === String(p._id)) }));
  res.json({ items: tree });
}));

router.get('/districts', asyncHandler(async (req, res) => {
  const counts = await Article.aggregate([
    { $match: { ...PUBLIC_FILTER(langOf(req)), district: { $nin: [null, ''] } } },
    { $group: { _id: '$district', count: { $sum: 1 } } },
  ]);
  const map = Object.fromEntries(counts.map((c) => [c._id, c.count]));
  res.json({ items: UP_DISTRICTS.map((d) => ({ ...d, count: map[d.en] || 0 })) });
}));

// ---------- Homepage bundle
router.get('/home', asyncHandler(async (req, res) => {
  const lang = langOf(req);
  const base = PUBLIC_FILTER(lang);
  const weekAgo = new Date(Date.now() - 7 * 864e5);
  const cats = await Category.find({ active: true, parent: null, showOnHome: true }).sort({ order: 1 }).lean();
  const [breaking, featured, latest, trending, videos, polls] = await Promise.all([
    Article.find({ ...base, isBreaking: true }).select('title slug publishedAt').sort({ publishedAt: -1 }).limit(12).lean(),
    listQuery({ ...base, isFeatured: true }, 6),
    listQuery(base, 14),
    listQuery({ ...base, publishedAt: { $gte: weekAgo, $lte: new Date() } }, 8, { views: -1, publishedAt: -1 }),
    listQuery({ ...base, videoUrl: { $nin: [null, ''] } }, 4),
    Poll.find({ status: 'active', showOnHome: true, ...forLang(lang), ...activeWindow() }).sort({ createdAt: -1 }).limit(1).lean(),
  ]);
  const sections = (
    await Promise.all(cats.map(async (c) => ({ category: c, items: await listQuery({ ...base, category: c._id }, 5) })))
  ).filter((s) => s.items.length);
  res.json({ breaking, featured, latest, trending, videos, sections, poll: polls[0] ? serializePoll(polls[0], { hasVoted: false }) : null });
}));

// ---------- Article listing / search
router.get('/articles', asyncHandler(async (req, res) => {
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
  if (district) filter.district = new RegExp(`^${escapeRegex(district)}$`, 'i');
  if (tag) filter.tags = String(tag);
  if (breaking === 'true') filter.isBreaking = true;
  if (featured === 'true') filter.isFeatured = true;
  if (video === 'true') filter.videoUrl = { $nin: [null, ''] };
  if (author && mongoose.isValidObjectId(author)) filter.author = author;
  if (q) {
    const rx = new RegExp(escapeRegex(String(q).trim().slice(0, 100)), 'i');
    const catIds = await Category.find({ $or: [{ name: rx }, { nameEn: rx }] }).distinct('_id');
    filter.$or = [{ title: rx }, { summary: rx }, { tags: rx }, { location: rx }, { district: rx }, { category: { $in: catIds } }, { subcategory: { $in: catIds } }];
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
  const [items, total] = await Promise.all([
    Article.find(filter).select(LIST_FIELDS).sort({ publishedAt: -1 }).skip(skip).limit(limit).populate(POPULATE).lean(),
    Article.countDocuments(filter),
  ]);
  let children = [];
  if (categoryDoc && !categoryDoc.parent) children = await Category.find({ parent: categoryDoc._id, active: true }).sort({ order: 1 }).lean();
  res.json({ items, category: categoryDoc, children, ...pageMeta(total, page, limit) });
}));

router.get('/articles/:slug', asyncHandler(async (req, res) => {
  const article = await Article.findOneAndUpdate({ slug: req.params.slug, ...PUBLIC_FILTER() }, { $inc: { views: 1 } }, { new: true })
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

// ---------- Author page
router.get('/authors/:id', asyncHandler(async (req, res) => {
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
  res.json({
    reporter: {
      name: u.name, reporterId: u.reporter.reporterId, designation: u.reporter.designation, district: u.reporter.district,
      area: u.reporter.area, photo: u.reporter.photo, joiningDate: u.reporter.joiningDate, validUpto: u.reporter.validUpto, status: u.status, valid,
    },
  });
}));

// ---------- Ads
router.get('/ads', asyncHandler(async (_req, res) => {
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
router.get('/popups', asyncHandler(async (req, res) => {
  const items = await Popup.find({ active: true, ...forLang(langOf(req)), ...activeWindow() }).sort({ updatedAt: -1 }).limit(1).lean();
  res.json({ items });
}));

// ---------- Events / notices shown on the website
router.get('/events', asyncHandler(async (req, res) => {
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
