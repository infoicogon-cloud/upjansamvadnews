import { articlePath } from '../../utils/lang.js';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import Article, { ARTICLE_STATUSES } from '../../models/Article.js';
import Comment from '../../models/Comment.js';
import User from '../../models/User.js';
import { getSettings } from '../../models/Settings.js';
import { asyncHandler, ApiError } from '../../utils/ApiError.js';
import { parse, paginate, pageMeta, escapeRegex } from '../../utils/validate.js';
import { adminOnly } from '../../middleware/auth.js';
import { articleInput, applyArticleInput, POPULATE } from '../../services/articles.js';
import { notifyUser, notifyAll } from '../../utils/notify.js';
import { audit } from '../../utils/audit.js';
import { cleanText } from '../../utils/html.js';

const router = Router();
router.use(adminOnly);

export function articleFilter(q) {
  const filter = {};
  if (q.status) filter.status = { $in: String(q.status).split(',').filter((s) => ARTICLE_STATUSES.includes(s)) };
  if (q.category && mongoose.isValidObjectId(q.category)) filter.$or = [{ category: q.category }, { subcategory: q.category }];
  if (q.author && mongoose.isValidObjectId(q.author)) filter.author = q.author;
  if (q.district) filter.district = String(q.district);
  if (q.q) filter.title = new RegExp(escapeRegex(q.q), 'i');
  if (['hi', 'en'].includes(q.language)) filter.language = q.language;
  if (q.breaking === 'true') filter.isBreaking = true;
  if (q.featured === 'true') filter.isFeatured = true;
  if (q.from || q.to) filter.publishedAt = { ...(q.from ? { $gte: new Date(q.from) } : {}), ...(q.to ? { $lte: new Date(`${q.to}T23:59:59`) } : {}) };
  return filter;
}

router.get('/', asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const filter = articleFilter(req.query);
  if (!req.query.status) filter.status = { $ne: 'archived' }; // archived articles have their own tab
  const sort = req.query.status === 'pending' ? { submittedAt: 1 } : { updatedAt: -1 };
  const [items, total] = await Promise.all([
    Article.find(filter).select('-content -history -images').sort(sort).skip(skip).limit(limit).populate(POPULATE).lean(),
    Article.countDocuments(filter),
  ]);
  res.json({ items, ...pageMeta(total, page, limit) });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const a = await Article.findById(req.params.id).populate(POPULATE).populate('history.by', 'name role').lean();
  if (!a) throw ApiError.notFound('Article not found');
  res.json({ article: a });
}));

function applyStatusFromAction(article, action, user) {
  if (action === 'publish') {
    if (!article.publishedAt) article.publishedAt = new Date();
    article.status = article.publishedAt > new Date() ? 'scheduled' : 'published';
    article.log(article.status === 'scheduled' ? 'scheduled' : 'published', user);
  } else if (action === 'submit') {
    article.status = 'pending';
    article.submittedAt = new Date();
    article.log('saved as pending', user);
  } else if (!article.status || article.status === 'draft') {
    article.status = 'draft';
    article.log('draft saved', user);
  } else {
    article.log('edited', user);
  }
}

router.post('/', asyncHandler(async (req, res) => {
  const data = parse(articleInput, req.body);
  if (data.author && !(await User.exists({ _id: data.author, role: { $in: ['reporter', 'admin'] } }))) throw ApiError.badRequest('Invalid author');
  const article = new Article({ author: data.author || req.user._id, publishedAt: data.publishedAt || new Date() });
  await applyArticleInput(article, data, { isAdmin: true });
  applyStatusFromAction(article, data.action, req.user);
  await article.save();
  await afterPublish(req, article, false);
  await audit(req, 'article.create', { entity: 'Article', entityId: article._id, summary: `${article.title} (${article.status})` });
  res.status(201).json({ article });
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const data = parse(articleInput, req.body);
  const article = await Article.findById(req.params.id);
  if (!article) throw ApiError.notFound();
  const wasPublished = article.status === 'published';
  await applyArticleInput(article, data, { isAdmin: true });
  if (data.action === 'publish' || data.action === 'submit') applyStatusFromAction(article, data.action, req.user);
  else {
    // Saving a published/scheduled article keeps it live; date changes can move it between the two.
    if (['published', 'scheduled'].includes(article.status)) article.status = article.publishedAt > new Date() ? 'scheduled' : 'published';
    article.log('edited', req.user);
  }
  await article.save();
  await afterPublish(req, article, wasPublished);
  await audit(req, 'article.update', { entity: 'Article', entityId: article._id, summary: article.title });
  res.json({ article });
}));

async function afterPublish(req, article, wasPublished) {
  if (article.status !== 'published' || wasPublished) return;
  const settings = await getSettings();
  if (article.isBreaking && settings.notifyOnBreaking) {
    await notifyAll({ title: 'ब्रेकिंग न्यूज़', message: article.title, link: articlePath(article), type: 'article', createdBy: req.user._id });
  }
}

// ---------- Review workflow: approve / reject / correction / publish / unpublish / schedule
router.post('/:id/review', asyncHandler(async (req, res) => {
  const d = parse(z.object({
    action: z.enum(['approve', 'reject', 'correction', 'unpublish', 'schedule', 'pending']),
    note: z.string().trim().max(2000).optional(),
    publishedAt: z.coerce.date().optional(),
    notify: z.boolean().optional(),
  }), req.body);
  const article = await Article.findById(req.params.id).populate('author', 'name role');
  if (!article) throw ApiError.notFound();
  const wasPublished = article.status === 'published';
  const note = d.note ? cleanText(d.note) : undefined;
  let msg;
  switch (d.action) {
    case 'approve':
      article.publishedAt = d.publishedAt || new Date();
      article.status = article.publishedAt > new Date() ? 'scheduled' : 'published';
      article.reviewNote = note;
      msg = article.status === 'scheduled' ? 'approved and scheduled' : 'approved and published';
      break;
    case 'schedule':
      if (!d.publishedAt || d.publishedAt <= new Date()) throw ApiError.badRequest('Pick a future date and time to schedule');
      article.publishedAt = d.publishedAt;
      article.status = 'scheduled';
      msg = 'scheduled';
      break;
    case 'reject':
      if (!note) throw ApiError.badRequest('Write the reason for rejection');
      article.status = 'rejected';
      article.reviewNote = note;
      msg = 'rejected';
      break;
    case 'correction':
      if (!note) throw ApiError.badRequest('Explain what needs to be corrected');
      article.status = 'correction';
      article.reviewNote = note;
      msg = 'returned for correction';
      break;
    case 'unpublish':
      article.status = 'unpublished';
      article.reviewNote = note;
      msg = 'unpublished';
      break;
    case 'pending':
      article.status = 'pending';
      msg = 'moved to pending';
      break;
    default:
  }
  article.log(msg, req.user, note);
  await article.save();
  if (article.author?.role === 'reporter') {
    await notifyUser(article.author._id, {
      title: `Your article was ${msg}`,
      message: `${article.title}${note ? ` — ${note}` : ''}`,
      link: `/reporter/articles/${article._id}`,
      type: 'status',
    });
  }
  await afterPublish(req, article, wasPublished);
  await audit(req, `article.${d.action}`, { entity: 'Article', entityId: article._id, summary: `${article.title}: ${msg}`, details: note ? { note } : undefined });
  res.json({ article: await Article.findById(article._id).populate(POPULATE).populate('history.by', 'name role').lean() });
}));

router.patch('/:id/flags', asyncHandler(async (req, res) => {
  const d = parse(z.object({ isBreaking: z.boolean().optional(), isFeatured: z.boolean().optional(), commentsEnabled: z.boolean().optional() }), req.body);
  const a = await Article.findById(req.params.id);
  if (!a) throw ApiError.notFound();
  const becameBreaking = d.isBreaking && !a.isBreaking;
  Object.assign(a, d);
  await a.save();
  if (becameBreaking && a.status === 'published') {
    const settings = await getSettings();
    if (settings.notifyOnBreaking) await notifyAll({ title: 'ब्रेकिंग न्यूज़', message: a.title, link: articlePath(a), type: 'article', createdBy: req.user._id });
  }
  res.json({ article: a });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const a = await Article.findByIdAndDelete(req.params.id);
  if (!a) throw ApiError.notFound();
  await Comment.deleteMany({ article: a._id });
  await audit(req, 'article.delete', { entity: 'Article', entityId: a._id, summary: a.title });
  res.json({ message: 'Article deleted' });
}));

export default router;
