import { Router } from 'express';
import { z } from 'zod';
import Article from '../models/Article.js';
import Notice from '../models/Notice.js';
import IssuedDocument from '../models/IssuedDocument.js';
import { CorrectionRequest } from '../models/misc.js';
import { getSettings } from '../models/Settings.js';
import { asyncHandler, ApiError } from '../utils/ApiError.js';
import { parse, paginate, pageMeta, escapeRegex } from '../utils/validate.js';
import { reporterOnly } from '../middleware/auth.js';
import { articleInput, applyArticleInput, assertSubmittable, POPULATE } from '../services/articles.js';
import { notifyAll } from '../utils/notify.js';
import { cleanText } from '../utils/html.js';

const router = Router();
router.use(reporterOnly);

const EDITABLE = ['draft', 'pending', 'correction', 'rejected'];

// ---------- Dashboard
router.get('/dashboard', asyncHandler(async (req, res) => {
  const me = req.user._id;
  const [byStatus, recent, notices, unreadNotices, docs] = await Promise.all([
    Article.aggregate([{ $match: { author: me } }, { $group: { _id: '$status', n: { $sum: 1 }, views: { $sum: '$views' } } }]),
    Article.find({ author: me }).select('language title slug status reviewNote updatedAt publishedAt').sort({ updatedAt: -1 }).limit(6).lean(),
    Notice.find(noticeFilter(req.user)).select('-readBy -reporters -districts').sort({ priority: -1, publishAt: -1 }).limit(5).lean(),
    Notice.countDocuments({ ...noticeFilter(req.user), readBy: { $ne: me } }),
    IssuedDocument.find({ reporter: me, isCurrent: true }).select('type number version createdAt').lean(),
  ]);
  const counts = Object.fromEntries(byStatus.map((s) => [s._id, s.n]));
  const total = byStatus.reduce((a, s) => a + s.n, 0);
  const myViews = byStatus.reduce((a, s) => a + (s.views || 0), 0); // reads of this reporter's articles
  res.json({ counts: { total, ...counts }, myViews, recent, notices, unreadNotices, documents: docs });
}));

// ---------- My articles
router.get('/articles', asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const filter = { author: req.user._id };
  if (req.query.status) filter.status = { $in: String(req.query.status).split(',') };
  if (req.query.q) filter.title = new RegExp(escapeRegex(req.query.q), 'i');
  if (['hi', 'en'].includes(req.query.language)) filter.language = req.query.language;
  const [items, total] = await Promise.all([
    Article.find(filter).select('language title slug status reviewNote category featuredImage updatedAt publishedAt views submittedAt').sort({ updatedAt: -1 }).skip(skip).limit(limit).populate(POPULATE.slice(0, 1)).lean(),
    Article.countDocuments(filter),
  ]);
  res.json({ items, ...pageMeta(total, page, limit) });
}));

router.get('/articles/:id', asyncHandler(async (req, res) => {
  const a = await Article.findOne({ _id: req.params.id, author: req.user._id }).populate(POPULATE.slice(0, 2)).lean();
  if (!a) throw ApiError.notFound('Article not found');
  res.json({ article: a });
}));

async function submitOrDraft(article, action, user, isNew) {
  const perms = user.reporter?.permissions || {};
  if (action === 'submit' || action === 'publish') {
    assertSubmittable(article);
    if (perms.directPublish) {
      article.status = 'published';
      article.publishedAt = new Date();
      article.log('published (direct)', user);
    } else {
      article.status = 'pending';
      article.submittedAt = new Date();
      article.log('submitted for review', user);
      notifyAll({ title: 'Article waiting for review', message: `${user.name}: ${article.title}`, link: `/admin/articles/${article._id}`, audience: 'admins', type: 'article' });
    }
  } else {
    article.status = 'draft';
    article.log(isNew ? 'draft created' : 'draft saved', user);
  }
}

router.post('/articles', asyncHandler(async (req, res) => {
  const data = parse(articleInput, req.body);
  const article = new Article({ author: req.user._id, district: req.user.reporter?.district, publishedAt: new Date() });
  await applyArticleInput(article, data, { isAdmin: false });
  await submitOrDraft(article, data.action, req.user, true);
  await article.save();
  res.status(201).json({ article });
}));

router.put('/articles/:id', asyncHandler(async (req, res) => {
  const data = parse(articleInput, req.body);
  const article = await Article.findOne({ _id: req.params.id, author: req.user._id });
  if (!article) throw ApiError.notFound('Article not found');
  const perms = req.user.reporter?.permissions || {};
  const settings = await getSettings();

  if (EDITABLE.includes(article.status)) {
    await applyArticleInput(article, data, { isAdmin: false });
    await submitOrDraft(article, data.action, req.user, false);
  } else if (article.status === 'published') {
    if (!perms.canEditPublished && !perms.directPublish) throw ApiError.forbidden('Published articles can only be edited by the administrator');
    await applyArticleInput(article, data, { isAdmin: false });
    if (perms.directPublish || !settings.editPublishedNeedsApproval) {
      article.log('edited after publishing', req.user);
    } else {
      article.status = 'pending';
      article.submittedAt = new Date();
      article.log('edited after publishing - sent for re-approval', req.user);
      notifyAll({ title: 'Edited article needs re-approval', message: `${req.user.name}: ${article.title}`, link: `/admin/articles/${article._id}`, audience: 'admins', type: 'article' });
    }
  } else {
    throw ApiError.forbidden(`An article that is ${article.status} cannot be edited`);
  }
  await article.save();
  res.json({ article });
}));

router.delete('/articles/:id', asyncHandler(async (req, res) => {
  const a = await Article.findOne({ _id: req.params.id, author: req.user._id });
  if (!a) throw ApiError.notFound();
  if (!['draft', 'rejected'].includes(a.status)) throw ApiError.forbidden('Only drafts and rejected articles can be deleted');
  await a.deleteOne();
  res.json({ message: 'Article deleted' });
}));

// ---------- Notices
export function noticeFilter(user) {
  const now = new Date();
  return {
    status: 'active',
    publishAt: { $lte: now },
    $and: [
      { $or: [{ expiresAt: null }, { expiresAt: { $exists: false } }, { expiresAt: { $gte: now } }] },
      { $or: [{ audience: 'all' }, { audience: 'districts', districts: user.reporter?.district }, { audience: 'reporters', reporters: user._id }] },
    ],
  };
}

router.get('/notices', asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  // History: include archived/expired notices the reporter was targeted by
  const base = noticeFilter(req.user);
  const filter = req.query.history === 'true' ? { $and: base.$and.slice(1), status: { $in: ['active', 'archived'] }, publishAt: { $lte: new Date() } } : base;
  const [items, total] = await Promise.all([
    Notice.find(filter).sort({ publishAt: -1 }).skip(skip).limit(limit).lean(),
    Notice.countDocuments(filter),
  ]);
  res.json({ items: items.map((n) => ({ ...n, read: n.readBy?.some((id) => String(id) === String(req.user._id)), readBy: undefined, reporters: undefined })), ...pageMeta(total, page, limit) });
}));

router.post('/notices/:id/read', asyncHandler(async (req, res) => {
  await Notice.updateOne({ _id: req.params.id }, { $addToSet: { readBy: req.user._id } });
  res.json({ ok: true });
}));

// ---------- Own documents (current ID card + joining letter only)
router.get('/documents', asyncHandler(async (req, res) => {
  const items = await IssuedDocument.find({ reporter: req.user._id, isCurrent: true }).select('type number version createdAt').lean();
  res.json({ items });
}));

// ---------- Correction requests for official details
const CORRECTABLE = ['name', 'fatherName', 'designation', 'district', 'area', 'address', 'photo'];
router.get('/corrections', asyncHandler(async (req, res) => {
  const items = await CorrectionRequest.find({ reporter: req.user._id }).sort({ createdAt: -1 }).limit(50).lean();
  res.json({ items });
}));

router.post('/corrections', asyncHandler(async (req, res) => {
  const d = parse(z.object({ changes: z.record(z.string(), z.string().max(400)), reason: z.string().trim().min(5, 'Explain why this change is needed').max(1000) }), req.body);
  const changes = Object.fromEntries(Object.entries(d.changes).filter(([k, v]) => CORRECTABLE.includes(k) && v.trim()).map(([k, v]) => [k, cleanText(v)]));
  if (!Object.keys(changes).length) throw ApiError.badRequest('Enter at least one corrected detail');
  if (await CorrectionRequest.exists({ reporter: req.user._id, status: 'pending' })) throw ApiError.conflict('You already have a pending correction request');
  const c = await CorrectionRequest.create({ reporter: req.user._id, changes, reason: cleanText(d.reason) });
  notifyAll({ title: 'Profile correction request', message: `${req.user.name} asked to update: ${Object.keys(changes).join(', ')}`, link: '/admin/corrections', audience: 'admins' });
  res.status(201).json({ correction: c });
}));

export default router;
