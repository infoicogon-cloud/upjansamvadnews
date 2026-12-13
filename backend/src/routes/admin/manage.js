import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import User from '../../models/User.js';
import Article from '../../models/Article.js';
import Category from '../../models/Category.js';
import Comment from '../../models/Comment.js';
import Ad, { AD_POSITIONS } from '../../models/Ad.js';
import Popup from '../../models/Popup.js';
import Poll from '../../models/Poll.js';
import Notice from '../../models/Notice.js';
import Settings, { getSettings, clearSettingsCache } from '../../models/Settings.js';
import { AuditLog, ContactMessage, CorrectionRequest, DailyView, istDay } from '../../models/misc.js';
import { viewCounter } from '../../services/views.js';
import { archivePreview, runArchive } from '../../services/archive.js';
import Rashifal, { RASHIS, RASHI_KEYS } from '../../models/Rashifal.js';
import { cricket } from '../../services/live.js';
import { LiveCache } from '../../models/misc.js';
import { asyncHandler, ApiError } from '../../utils/ApiError.js';
import { parse, paginate, pageMeta, escapeRegex, maskMobile, maskEmail } from '../../utils/validate.js';
import { adminOnly } from '../../middleware/auth.js';
import { audit } from '../../utils/audit.js';
import { slugify } from '../../utils/slug.js';
import { cleanText } from '../../utils/html.js';
import { notifyAll } from '../../utils/notify.js';
import { sendCsv } from '../../utils/csv.js';
import { pollState } from '../polls.js';
import { articleFilter } from './articles.js';

const router = Router();
router.use(adminOnly);

const optDate = z.coerce.date().optional().nullable().or(z.literal('').transform(() => null));

// ====================================================================== DASHBOARD
router.get('/dashboard', asyncHandler(async (_req, res) => {
  const now = new Date();
  const since = new Date(Date.now() - 13 * 864e5); since.setHours(0, 0, 0, 0);
  const monthStart = istDay(new Date(Date.now() - 29 * 864e5)); // last 30 days including today
  const [articleStatus, reporterStatus, users, ads, popups, polls, notices, activity, pendingComments, corrections, messages, perDay, topArticles, counter, viewDays] = await Promise.all([
    Article.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    User.aggregate([{ $match: { role: 'reporter' } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    User.countDocuments({ role: 'user' }),
    Ad.countDocuments({ active: true, $or: [{ endAt: null }, { endAt: { $exists: false } }, { endAt: { $gte: now } }] }),
    Popup.countDocuments({ active: true }),
    Poll.find({}).select('status startAt endAt').lean(),
    Notice.find({ status: 'active' }).select('title priority publishAt kind').sort({ publishAt: -1 }).limit(5).lean(),
    AuditLog.find({}).sort({ createdAt: -1 }).limit(10).lean(),
    Comment.countDocuments({ status: 'pending' }),
    CorrectionRequest.countDocuments({ status: 'pending' }),
    ContactMessage.countDocuments({ read: false }),
    Article.aggregate([
      { $match: { status: 'published', publishedAt: { $gte: since, $lte: now } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$publishedAt', timezone: 'Asia/Kolkata' } }, n: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Article.find({ status: 'published' }).select('language title slug views').sort({ views: -1 }).limit(5).lean(),
    viewCounter(),
    DailyView.find({ _id: { $gte: monthStart } }).sort({ _id: 1 }).lean(),
  ]);
  const siteSettings = await getSettings();
  const today = istDay();
  const a = Object.fromEntries(articleStatus.map((s) => [s._id, s.n]));
  const r = Object.fromEntries(reporterStatus.map((s) => [s._id, s.n]));
  const pollStates = polls.map((p) => pollState(p));
  res.json({
    articles: { total: articleStatus.reduce((x, s) => x + s.n, 0), ...a },
    reporters: { total: reporterStatus.reduce((x, s) => x + s.n, 0), ...r },
    users,
    activeAds: ads,
    activePopups: popups,
    polls: { active: pollStates.filter((s) => s === 'active').length, closed: pollStates.filter((s) => s === 'closed').length },
    pendingComments, corrections, unreadMessages: messages,
    notices, activity, perDay, topArticles,
    archive: { enabled: Boolean(siteSettings.archive?.enabled), months: siteSettings.archive?.afterMonths || 12 },
    views: {
      ...counter, // real, offset, displayed, show
      today: viewDays.find((d) => d._id === today)?.views || 0,
      last30: viewDays.reduce((x, d) => x + d.views, 0),
      perDay: viewDays.map((d) => ({ _id: d._id, n: d.views })),
    },
  });
}));

// ---------------------------------------------------------------------- daily rashifal
const dateParam = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD');
router.get('/rashifal', asyncHandler(async (req, res) => {
  const date = parse(dateParam, req.query.date || istDay());
  const [doc, recent] = await Promise.all([
    Rashifal.findOne({ date }).populate('updatedBy', 'name').lean(),
    Rashifal.find().select('date updatedAt').sort({ date: -1 }).limit(14).lean(),
  ]);
  const prev = doc ? null : await Rashifal.findOne({ date: { $lt: date } }).sort({ date: -1 }).lean(); // to copy from
  res.json({ date, signs: RASHIS, rashifal: doc, previous: prev, recent });
}));
router.put('/rashifal/:date', asyncHandler(async (req, res) => {
  const date = parse(dateParam, req.params.date);
  const { items } = parse(z.object({
    items: z.array(z.object({ sign: z.enum(RASHI_KEYS), text: z.string().trim().max(1500).optional().default(''), textEn: z.string().trim().max(1500).optional().default(''), lucky: z.string().trim().max(200).optional().default('') })).max(12),
  }), req.body);
  const clean = items.map((i) => ({ sign: i.sign, text: cleanText(i.text), textEn: cleanText(i.textEn), lucky: cleanText(i.lucky) })).filter((i) => i.text || i.textEn);
  const doc = await Rashifal.findOneAndUpdate({ date }, { $set: { items: clean, updatedBy: req.user._id } }, { new: true, upsert: true });
  await audit(req, 'rashifal.update', { entity: 'Rashifal', entityId: date, summary: `Rashifal for ${date}: ${clean.length}/12 rashis` });
  res.json({ rashifal: doc });
}));
router.delete('/rashifal/:date', asyncHandler(async (req, res) => {
  const date = parse(dateParam, req.params.date);
  await Rashifal.deleteOne({ date });
  await audit(req, 'rashifal.delete', { entity: 'Rashifal', entityId: date, summary: `Deleted rashifal for ${date}` });
  res.json({ ok: true });
}));

// Check the cricket API key now (clears the cached result first)
router.post('/live/cricket-test', asyncHandler(async (_req, res) => {
  await LiveCache.deleteOne({ _id: 'cricket' });
  try {
    const c = await cricket();
    res.json({ ok: c.enabled, matches: c.matches?.length || 0, hitsToday: c.hitsToday, hitsLimit: c.hitsLimit, message: c.enabled ? 'Key works' : 'No API key saved' });
  } catch (e) {
    res.json({ ok: false, message: e.message });
  }
}));

// ---------------------------------------------------------------------- automatic archive
router.get('/archive', asyncHandler(async (_req, res) => res.json(await archivePreview())));

// "Archive now": runs the archive straight away (even when the automatic run is off), up to 200 articles per click
router.post('/archive/run', asyncHandler(async (req, res) => {
  const r = await runArchive({ limit: 200, force: true });
  await audit(req, 'article.archive', { entity: 'Article', summary: `Archived ${r.archived} old article(s), deleted ${r.imagesDeleted} image(s)` });
  res.json({ ...r, ...(await archivePreview()) });
}));

// Edit the "Total views" number shown on the website. The admin types the number to show; it is stored as an offset
// from the real count, so the shown number keeps growing with new reads.
router.put('/view-counter', asyncHandler(async (req, res) => {
  const d = parse(z.object({ displayed: z.coerce.number().int().min(0).max(1e12).optional(), show: z.boolean().optional() }), req.body);
  const before = await viewCounter();
  const set = {};
  if (d.displayed !== undefined) set['viewCounter.offset'] = d.displayed - before.real;
  if (d.show !== undefined) set['viewCounter.show'] = d.show;
  await Settings.updateOne({ key: 'site' }, { $set: set }, { upsert: true });
  clearSettingsCache();
  const after = await viewCounter();
  await audit(req, 'settings.view-counter', { entity: 'Settings', summary: `Total views counter: ${before.displayed} → ${after.displayed}${d.show !== undefined ? `, ${d.show ? 'shown' : 'hidden'} on website` : ''}` });
  res.json({ views: after });
}));

// ====================================================================== USERS & ADMINS
router.get('/users', asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const role = ['user', 'admin', 'reporter'].includes(req.query.role) ? req.query.role : 'user';
  const filter = { role };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.q) { const rx = new RegExp(escapeRegex(req.query.q), 'i'); filter.$or = [{ name: rx }, { email: rx }, { mobile: rx }]; }
  const [items, total] = await Promise.all([User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), User.countDocuments(filter)]);
  const counts = await Comment.aggregate([{ $match: { user: { $in: items.map((u) => u._id) } } }, { $group: { _id: '$user', n: { $sum: 1 } } }]);
  const cmap = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
  res.json({
    items: items.map((u) => ({ _id: u._id, name: u.name, email: role === 'admin' ? u.email : maskEmail(u.email), mobile: maskMobile(u.mobile), status: u.status, role: u.role, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt, comments: cmap[String(u._id)] || 0 })),
    ...pageMeta(total, page, limit),
  });
}));

router.patch('/users/:id/status', asyncHandler(async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(['active', 'blocked', 'inactive', 'suspended']) }), req.body);
  if (String(req.params.id) === String(req.user._id)) throw ApiError.badRequest('You cannot change your own status');
  const u = await User.findById(req.params.id).select('+tokenVersion');
  if (!u) throw ApiError.notFound();
  u.status = status;
  if (status !== 'active') u.tokenVersion = (u.tokenVersion || 0) + 1;
  await u.save();
  await audit(req, 'user.status', { entity: 'User', entityId: u._id, summary: `${u.name} → ${status}` });
  res.json({ message: 'Updated' });
}));

// Promote a registered user to reporter (or demote)
router.patch('/users/:id/role', asyncHandler(async (req, res) => {
  const { role } = parse(z.object({ role: z.enum(['user', 'reporter']) }), req.body);
  const u = await User.findById(req.params.id);
  if (!u || u.role === 'admin') throw ApiError.badRequest('This account role cannot be changed here');
  u.role = role;
  if (role === 'reporter' && !u.reporter) u.reporter = { designation: 'Reporter', permissions: {} };
  if (role === 'reporter') u.status = 'pending';
  await u.save();
  await audit(req, 'user.role', { entity: 'User', entityId: u._id, summary: `${u.name} role → ${role}` });
  res.json({ message: role === 'reporter' ? 'Moved to reporters (pending approval)' : 'Role updated' });
}));

router.delete('/users/:id', asyncHandler(async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) throw ApiError.badRequest('You cannot delete your own account');
  const u = await User.findById(req.params.id);
  if (!u) throw ApiError.notFound();
  if (u.role !== 'user') throw ApiError.badRequest('Only registered users can be deleted. Deactivate reporters/admins instead.');
  await Comment.deleteMany({ user: u._id });
  await u.deleteOne();
  await audit(req, 'user.delete', { entity: 'User', entityId: u._id, summary: `Deleted user ${u.name}` });
  res.json({ message: 'User deleted' });
}));

router.post('/admins', asyncHandler(async (req, res) => {
  const d = parse(z.object({ name: z.string().trim().min(2), email: z.string().trim().toLowerCase().email(), password: z.string().min(8, 'Password must be at least 8 characters') }), req.body);
  const u = await User.create({ ...d, role: 'admin', status: 'active' });
  await audit(req, 'admin.create', { entity: 'User', entityId: u._id, summary: `Created administrator ${u.name}` });
  res.status(201).json({ user: u.toSafeJSON() });
}));

router.patch('/admins/:id/status', asyncHandler(async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(['active', 'inactive']) }), req.body);
  if (String(req.params.id) === String(req.user._id)) throw ApiError.badRequest('You cannot deactivate yourself');
  const u = await User.findOne({ _id: req.params.id, role: 'admin' }).select('+tokenVersion');
  if (!u) throw ApiError.notFound();
  if (status === 'inactive' && (await User.countDocuments({ role: 'admin', status: 'active' })) <= 1) throw ApiError.badRequest('At least one active administrator is required');
  u.status = status;
  u.tokenVersion = (u.tokenVersion || 0) + 1;
  await u.save();
  await audit(req, 'admin.status', { entity: 'User', entityId: u._id, summary: `${u.name} → ${status}` });
  res.json({ message: 'Updated' });
}));

// ====================================================================== CATEGORIES
const catInput = z.object({
  name: z.string().trim().min(2, 'Enter the category name').max(80),
  nameEn: z.string().trim().max(80).optional(),
  slug: z.string().trim().max(80).optional(),
  description: z.string().trim().max(500).optional(),
  descriptionEn: z.string().trim().max(500).optional(),
  parent: z.string().optional().nullable().or(z.literal('').transform(() => null)),
  order: z.coerce.number().int().optional(),
  image: z.string().max(500).optional(),
  active: z.boolean().optional(),
  showInMenu: z.boolean().optional(),
  showOnHome: z.boolean().optional(),
});

router.get('/categories', asyncHandler(async (_req, res) => {
  const cats = await Category.find().sort({ order: 1, name: 1 }).lean();
  const counts = await Article.aggregate([{ $group: { _id: '$category', n: { $sum: 1 } } }]);
  const subCounts = await Article.aggregate([{ $match: { subcategory: { $ne: null } } }, { $group: { _id: '$subcategory', n: { $sum: 1 } } }]);
  const cmap = Object.fromEntries([...counts, ...subCounts].map((c) => [String(c._id), c.n]));
  res.json({ items: cats.map((c) => ({ ...c, articles: cmap[String(c._id)] || 0 })) });
}));

async function catSlug(d, excludeId) {
  const base = slugify(d.slug || d.nameEn || d.name) || `category-${Date.now().toString(36)}`;
  let slug = base; let i = 2;
  // eslint-disable-next-line no-await-in-loop
  while (await Category.exists({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) })) slug = `${base}-${i++}`;
  return slug;
}

router.post('/categories', asyncHandler(async (req, res) => {
  const d = parse(catInput, req.body);
  if (d.parent && !(await Category.exists({ _id: d.parent, parent: null }))) throw ApiError.badRequest('Parent must be a main category');
  const c = await Category.create({ ...d, slug: await catSlug(d) });
  await audit(req, 'category.create', { entity: 'Category', entityId: c._id, summary: c.name });
  res.status(201).json({ category: c });
}));

router.put('/categories/:id', asyncHandler(async (req, res) => {
  const d = parse(catInput, req.body);
  const c = await Category.findById(req.params.id);
  if (!c) throw ApiError.notFound();
  if (d.parent && String(d.parent) === String(c._id)) throw ApiError.badRequest('A category cannot be its own parent');
  if (d.parent && (await Category.exists({ parent: c._id }))) throw ApiError.badRequest('This category has subcategories, so it cannot become a subcategory');
  Object.assign(c, d);
  if (d.slug !== undefined || !c.slug) c.slug = await catSlug(d, c._id);
  await c.save();
  await audit(req, 'category.update', { entity: 'Category', entityId: c._id, summary: c.name });
  res.json({ category: c });
}));

// Deletion is blocked while articles use the category, unless they are reassigned
router.delete('/categories/:id', asyncHandler(async (req, res) => {
  const c = await Category.findById(req.params.id);
  if (!c) throw ApiError.notFound();
  if (await Category.exists({ parent: c._id })) throw ApiError.conflict('Delete or move the subcategories first');
  const field = c.parent ? 'subcategory' : 'category';
  const used = await Article.countDocuments({ [field]: c._id });
  const { reassignTo } = req.query;
  if (used) {
    if (!reassignTo && !c.parent) throw new ApiError(409, `${used} articles use this category. Choose a category to move them to.`, { articles: used });
    if (c.parent) {
      await Article.updateMany({ subcategory: c._id }, { subcategory: null });
    } else {
      const target = await Category.findOne({ _id: reassignTo, parent: null });
      if (!target || String(target._id) === String(c._id)) throw ApiError.badRequest('Choose a different main category');
      await Article.updateMany({ category: c._id }, { category: target._id, subcategory: null });
    }
  }
  await c.deleteOne();
  await audit(req, 'category.delete', { entity: 'Category', entityId: c._id, summary: `${c.name}${used ? ` (${used} articles moved)` : ''}` });
  res.json({ message: 'Category deleted' });
}));

// ====================================================================== ADS / BANNERS
const adInput = z.object({
  title: z.string().trim().min(2, 'Enter a title').max(150),
  description: z.string().trim().max(500).optional(),
  image: z.string().min(1, 'Upload the banner image').max(500),
  link: z.string().trim().max(500).refine((v) => !v || /^https?:\/\//.test(v), 'Link must start with http:// or https://').optional(),
  position: z.enum(AD_POSITIONS),
  device: z.enum(['all', 'desktop', 'mobile']).default('all'),
  order: z.coerce.number().int().optional(),
  active: z.boolean().optional(),
  startAt: optDate,
  endAt: optDate,
});

router.get('/ads', asyncHandler(async (req, res) => {
  const filter = req.query.position ? { position: req.query.position } : {};
  const items = await Ad.find(filter).sort({ position: 1, order: 1, createdAt: -1 }).lean();
  res.json({ items });
}));
router.post('/ads', asyncHandler(async (req, res) => {
  const ad = await Ad.create(parse(adInput, req.body));
  await audit(req, 'ad.create', { entity: 'Ad', entityId: ad._id, summary: ad.title });
  res.status(201).json({ ad });
}));
router.put('/ads/:id', asyncHandler(async (req, res) => {
  const ad = await Ad.findByIdAndUpdate(req.params.id, parse(adInput, req.body), { new: true, runValidators: true });
  if (!ad) throw ApiError.notFound();
  await audit(req, 'ad.update', { entity: 'Ad', entityId: ad._id, summary: ad.title });
  res.json({ ad });
}));
router.delete('/ads/:id', asyncHandler(async (req, res) => {
  const ad = await Ad.findByIdAndDelete(req.params.id);
  if (!ad) throw ApiError.notFound();
  await audit(req, 'ad.delete', { entity: 'Ad', entityId: ad._id, summary: ad.title });
  res.json({ message: 'Banner deleted' });
}));

// ====================================================================== POPUPS
const popupInput = z.object({
  kind: z.enum(['image', 'text']),
  title: z.string().trim().min(2, 'Enter a title').max(150),
  description: z.string().trim().max(1000).optional(),
  image: z.string().max(500).optional(),
  link: z.string().trim().max(500).optional(),
  linkText: z.string().trim().max(60).optional(),
  startAt: optDate,
  endAt: optDate,
  active: z.boolean().optional(),
  frequency: z.enum(['every', 'session', 'daily', 'once']).default('session'),
  language: z.enum(['all', 'hi', 'en']).default('all'),
}).refine((d) => d.kind === 'text' || d.image, { message: 'Upload the popup image', path: ['image'] });

const overlapping = (language) => (language === 'all' ? {} : { language: { $in: [language, 'all', null] } });

router.get('/popups', asyncHandler(async (_req, res) => res.json({ items: await Popup.find().sort({ updatedAt: -1 }).lean() })));
router.post('/popups', asyncHandler(async (req, res) => {
  const d = parse(popupInput, req.body);
  if (d.active) await Popup.updateMany(overlapping(d.language), { active: false }); // one popup per edition at a time
  const p = await Popup.create(d);
  await audit(req, 'popup.create', { entity: 'Popup', entityId: p._id, summary: p.title });
  res.status(201).json({ popup: p });
}));
router.put('/popups/:id', asyncHandler(async (req, res) => {
  const d = parse(popupInput, req.body);
  if (d.active) await Popup.updateMany({ _id: { $ne: req.params.id }, ...overlapping(d.language) }, { active: false });
  const p = await Popup.findByIdAndUpdate(req.params.id, d, { new: true });
  if (!p) throw ApiError.notFound();
  await audit(req, 'popup.update', { entity: 'Popup', entityId: p._id, summary: `${p.title} (${p.active ? 'active' : 'inactive'})` });
  res.json({ popup: p });
}));
router.delete('/popups/:id', asyncHandler(async (req, res) => {
  const p = await Popup.findByIdAndDelete(req.params.id);
  if (!p) throw ApiError.notFound();
  await audit(req, 'popup.delete', { entity: 'Popup', entityId: p._id, summary: p.title });
  res.json({ message: 'Popup deleted' });
}));

// ====================================================================== NOTICES / EVENTS
const noticeInput = z.object({
  title: z.string().trim().min(3, 'Enter a title').max(200),
  description: z.string().trim().max(5000).optional(),
  kind: z.enum(['notice', 'event']).default('notice'),
  eventDate: optDate,
  eventTime: z.string().trim().max(40).optional(),
  venue: z.string().trim().max(200).optional(),
  image: z.string().max(500).optional(),
  attachment: z.object({ name: z.string().max(200).optional(), url: z.string().max(500).optional() }).optional().nullable(),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'),
  publishAt: optDate,
  expiresAt: optDate,
  audience: z.enum(['all', 'districts', 'reporters']).default('all'),
  districts: z.array(z.string()).optional(),
  reporters: z.array(z.string().refine((v) => mongoose.isValidObjectId(v))).optional(),
  showOnWebsite: z.boolean().optional(),
  status: z.enum(['active', 'inactive', 'archived']).optional(),
  language: z.enum(['all', 'hi', 'en']).default('all'),
});

router.get('/notices', asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const filter = req.query.status ? { status: req.query.status } : {};
  const [items, total] = await Promise.all([
    Notice.find(filter).sort({ publishAt: -1 }).skip(skip).limit(limit).populate('reporters', 'name reporter.reporterId').lean(),
    Notice.countDocuments(filter),
  ]);
  res.json({ items: items.map((n) => ({ ...n, readCount: n.readBy?.length || 0, readBy: undefined })), ...pageMeta(total, page, limit) });
}));

function noticeData(d) {
  return { ...d, title: cleanText(d.title), description: cleanText(d.description || ''), publishAt: d.publishAt || new Date() };
}
router.post('/notices', asyncHandler(async (req, res) => {
  const n = await Notice.create({ ...noticeData(parse(noticeInput, req.body)), createdBy: req.user._id });
  if (n.showOnWebsite && n.status === 'active') notifyAll({ title: n.kind === 'event' ? 'नया कार्यक्रम' : 'नई सूचना', message: n.title, link: '/events', type: 'notice', createdBy: req.user._id });
  await audit(req, 'notice.create', { entity: 'Notice', entityId: n._id, summary: `${n.title} → ${n.audience}` });
  res.status(201).json({ notice: n });
}));
router.put('/notices/:id', asyncHandler(async (req, res) => {
  const n = await Notice.findByIdAndUpdate(req.params.id, noticeData(parse(noticeInput, req.body)), { new: true });
  if (!n) throw ApiError.notFound();
  await audit(req, 'notice.update', { entity: 'Notice', entityId: n._id, summary: `${n.title} (${n.status})` });
  res.json({ notice: n });
}));
router.delete('/notices/:id', asyncHandler(async (req, res) => {
  const n = await Notice.findByIdAndDelete(req.params.id);
  if (!n) throw ApiError.notFound();
  await audit(req, 'notice.delete', { entity: 'Notice', entityId: n._id, summary: n.title });
  res.json({ message: 'Notice deleted' });
}));

// ====================================================================== SETTINGS
router.get('/settings', asyncHandler(async (_req, res) => res.json({ settings: await getSettings({ fresh: true }) })));
router.put('/settings', asyncHandler(async (req, res) => {
  const body = { ...req.body };
  // viewCounter is edited from the dashboard (PUT /view-counter): a stale copy from the settings form must not overwrite it
  for (const k of ['_id', 'key', 'createdAt', 'updatedAt', '__v', 'viewCounter', 'dbVersion']) delete body[k];
  const s = await Settings.findOneAndUpdate({ key: 'site' }, { $set: body }, { new: true, upsert: true, runValidators: true });
  clearSettingsCache();
  await audit(req, 'settings.update', { entity: 'Settings', summary: `Updated: ${Object.keys(body).join(', ')}` });
  res.json({ settings: s });
}));

// ====================================================================== CONTACT MESSAGES
router.get('/messages', asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const [items, total] = await Promise.all([ContactMessage.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), ContactMessage.countDocuments()]);
  res.json({ items, ...pageMeta(total, page, limit) });
}));
router.patch('/messages/:id', asyncHandler(async (req, res) => {
  await ContactMessage.updateOne({ _id: req.params.id }, { read: Boolean(req.body.read) });
  res.json({ ok: true });
}));
router.delete('/messages/:id', asyncHandler(async (req, res) => {
  await ContactMessage.deleteOne({ _id: req.params.id });
  res.json({ message: 'Message deleted' });
}));

// ====================================================================== AUDIT LOG
router.get('/audit', asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query, { defLimit: 30 });
  const filter = {};
  if (req.query.action) filter.action = new RegExp(`^${escapeRegex(req.query.action)}`);
  if (req.query.q) filter.summary = new RegExp(escapeRegex(req.query.q), 'i');
  if (req.query.from || req.query.to) filter.createdAt = { ...(req.query.from ? { $gte: new Date(req.query.from) } : {}), ...(req.query.to ? { $lte: new Date(`${req.query.to}T23:59:59`) } : {}) };
  const [items, total] = await Promise.all([AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), AuditLog.countDocuments(filter)]);
  if (req.query.format === 'csv') {
    const all = await AuditLog.find(filter).sort({ createdAt: -1 }).limit(5000).lean();
    return sendCsv(res, 'activity-log.csv', [
      { label: 'Date', value: 'createdAt' }, { label: 'Admin', value: 'actorName' }, { label: 'Action', value: 'action' }, { label: 'Summary', value: 'summary' }, { label: 'IP', value: 'ip' },
    ], all);
  }
  res.json({ items, ...pageMeta(total, page, limit) });
}));

// ====================================================================== REPORTS (JSON or CSV)
router.get('/reports/:type', asyncHandler(async (req, res) => {
  const csv = req.query.format === 'csv';
  const fmt = (d) => (d ? new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '');
  switch (req.params.type) {
    case 'articles': {
      const filter = articleFilter(req.query);
      const rows = await Article.find(filter).select('language title status district publishedAt createdAt views author category').populate('author', 'name reporter.reporterId').populate('category', 'name nameEn').sort({ publishedAt: -1 }).limit(csv ? 10000 : 500).lean();
      const summary = {
        byStatus: await Article.aggregate([{ $match: filter }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
        byLanguage: await Article.aggregate([{ $match: filter }, { $group: { _id: { $ifNull: ['$language', 'hi'] }, n: { $sum: 1 } } }]),
        byCategory: await Article.aggregate([{ $match: filter }, { $group: { _id: '$category', n: { $sum: 1 } } }, { $lookup: { from: 'categories', localField: '_id', foreignField: '_id', as: 'c' } }, { $project: { n: 1, name: { $first: '$c.name' } } }, { $sort: { n: -1 } }]),
        byReporter: await Article.aggregate([{ $match: filter }, { $group: { _id: '$author', n: { $sum: 1 }, views: { $sum: '$views' } } }, { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'u' } }, { $project: { n: 1, views: 1, name: { $first: '$u.name' } } }, { $sort: { n: -1 } }, { $limit: 20 }]),
        byDistrict: await Article.aggregate([{ $match: { ...filter, district: { $nin: [null, ''] } } }, { $group: { _id: '$district', n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 20 }]),
      };
      if (csv) return sendCsv(res, 'articles-report.csv', [
        { label: 'Title', value: 'title' }, { label: 'Language', value: (r) => (r.language === 'en' ? 'English' : 'Hindi') }, { label: 'Status', value: 'status' }, { label: 'Category', value: (r) => r.category?.nameEn || r.category?.name },
        { label: 'Reporter', value: (r) => r.author?.name }, { label: 'Reporter ID', value: (r) => r.author?.reporter?.reporterId }, { label: 'District', value: 'district' },
        { label: 'Publication date', value: (r) => fmt(r.publishedAt) }, { label: 'Created', value: (r) => fmt(r.createdAt) }, { label: 'Views', value: 'views' },
      ], rows);
      return res.json({ rows, summary });
    }
    case 'reporters': {
      const filter = { role: 'reporter', ...(req.query.status ? { status: req.query.status } : {}), ...(req.query.district ? { 'reporter.district': req.query.district } : {}) };
      const rows = await User.find(filter).sort({ createdAt: -1 }).lean();
      const counts = await Article.aggregate([{ $match: { author: { $in: rows.map((r) => r._id) } } }, { $group: { _id: '$author', total: { $sum: 1 }, published: { $sum: { $cond: [{ $eq: ['$status', 'published'] }, 1, 0] } } } }]);
      const cmap = Object.fromEntries(counts.map((c) => [String(c._id), c]));
      const data = rows.map((u) => ({ _id: u._id, name: u.name, reporterId: u.reporter?.reporterId, designation: u.reporter?.designation, district: u.reporter?.district, status: u.status, registered: u.createdAt, joiningDate: u.reporter?.joiningDate, validUpto: u.reporter?.validUpto, directPublish: u.reporter?.permissions?.directPublish, articles: cmap[String(u._id)]?.total || 0, published: cmap[String(u._id)]?.published || 0 }));
      if (csv) return sendCsv(res, 'reporters-report.csv', [
        { label: 'Name', value: 'name' }, { label: 'Reporter ID', value: 'reporterId' }, { label: 'Designation', value: 'designation' }, { label: 'District', value: 'district' },
        { label: 'Status', value: 'status' }, { label: 'Registered', value: (r) => fmt(r.registered) }, { label: 'Joining date', value: (r) => fmt(r.joiningDate) }, { label: 'Valid upto', value: (r) => fmt(r.validUpto) },
        { label: 'Direct publish', value: (r) => (r.directPublish ? 'Yes' : 'No') }, { label: 'Articles', value: 'articles' }, { label: 'Published', value: 'published' },
      ], data);
      return res.json({ rows: data });
    }
    case 'polls': {
      const rows = (await Poll.find().sort({ createdAt: -1 }).lean()).map((p) => ({ _id: p._id, question: p.question, state: pollState(p), totalVotes: p.totalVotes, startAt: p.startAt, endAt: p.endAt, options: p.options }));
      if (csv) return sendCsv(res, 'polls-report.csv', [
        { label: 'Question', value: 'question' }, { label: 'State', value: 'state' }, { label: 'Total votes', value: 'totalVotes' }, { label: 'Start', value: (r) => fmt(r.startAt) }, { label: 'End', value: (r) => fmt(r.endAt) },
        { label: 'Results', value: (r) => r.options.map((o) => `${o.text}: ${o.votes}`).join(' | ') },
      ], rows);
      return res.json({ rows });
    }
    case 'ads': {
      const rows = await Ad.find().sort({ position: 1, order: 1 }).lean();
      if (csv) return sendCsv(res, 'banners-report.csv', [
        { label: 'Title', value: 'title' }, { label: 'Position', value: 'position' }, { label: 'Device', value: 'device' }, { label: 'Active', value: (r) => (r.active ? 'Yes' : 'No') },
        { label: 'Start', value: (r) => fmt(r.startAt) }, { label: 'End', value: (r) => fmt(r.endAt) }, { label: 'Impressions', value: 'impressions' }, { label: 'Clicks', value: 'clicks' },
        { label: 'CTR %', value: (r) => (r.impressions ? ((r.clicks / r.impressions) * 100).toFixed(2) : '0') },
      ], rows);
      return res.json({ rows });
    }
    case 'notices': {
      const rows = await Notice.find().sort({ publishAt: -1 }).populate('createdBy', 'name').lean();
      const data = rows.map((n) => ({ _id: n._id, title: n.title, kind: n.kind, priority: n.priority, audience: n.audience === 'districts' ? `Districts: ${n.districts.join(', ')}` : n.audience, status: n.status, publishAt: n.publishAt, expiresAt: n.expiresAt, reads: n.readBy?.length || 0, createdBy: n.createdBy?.name }));
      if (csv) return sendCsv(res, 'notices-report.csv', [
        { label: 'Title', value: 'title' }, { label: 'Type', value: 'kind' }, { label: 'Priority', value: 'priority' }, { label: 'Audience', value: 'audience' }, { label: 'Status', value: 'status' },
        { label: 'Published', value: (r) => fmt(r.publishAt) }, { label: 'Expires', value: (r) => fmt(r.expiresAt) }, { label: 'Read by', value: 'reads' }, { label: 'Created by', value: 'createdBy' },
      ], data);
      return res.json({ rows: data });
    }
    default:
      throw ApiError.notFound('Unknown report');
  }
}));

export default router;
