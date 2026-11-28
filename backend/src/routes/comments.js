import { cdn } from '../utils/cache.js';
import { Router } from 'express';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import Comment from '../models/Comment.js';
import Article, { PUBLIC_FILTER } from '../models/Article.js';
import User from '../models/User.js';
import { getSettings } from '../models/Settings.js';
import { asyncHandler, ApiError } from '../utils/ApiError.js';
import { parse, paginate, pageMeta, escapeRegex } from '../utils/validate.js';
import { authenticate, adminOnly } from '../middleware/auth.js';
import { cleanText } from '../utils/html.js';
import { audit } from '../utils/audit.js';

// ------------------------------------------------------------------ public
export const publicComments = Router();

publicComments.get('/', cdn(15, 120), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.query.article)) throw ApiError.badRequest('Article is required');
  const { page, limit, skip } = paginate(req.query, { defLimit: 20 });
  const filter = { article: req.query.article, status: 'approved' };
  const [items, total] = await Promise.all([
    Comment.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('user', 'name avatar reporter.photo').lean(),
    Comment.countDocuments(filter),
  ]);
  res.json({ items: items.map((c) => ({ _id: c._id, content: c.content, createdAt: c.createdAt, editedAt: c.editedAt, user: c.user && { _id: c.user._id, name: c.user.name, avatar: c.user.avatar || c.user.reporter?.photo } })), ...pageMeta(total, page, limit) });
}));

const commentLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 15, message: { message: 'You are commenting too fast. Please wait a little.' } });

publicComments.post('/', commentLimiter, authenticate, asyncHandler(async (req, res) => {
  const { article: articleId, content } = parse(z.object({ article: z.string(), content: z.string().trim().min(2, 'Write a comment').max(2000) }), req.body);
  const settings = await getSettings();
  if (!settings.commentsEnabled) throw ApiError.forbidden('Comments are turned off');
  if (!mongoose.isValidObjectId(articleId)) throw ApiError.badRequest('Invalid article');
  const article = await Article.findOne({ _id: articleId, ...PUBLIC_FILTER() });
  if (!article) throw ApiError.notFound('Article not found');
  if (article.commentsEnabled === false) throw ApiError.forbidden('Comments are closed for this article');
  const status = settings.commentAutoApprove || req.user.role === 'admin' ? 'approved' : 'pending';
  const c = await Comment.create({ article: article._id, user: req.user._id, content: cleanText(content), status, ip: req.ip });
  res.status(201).json({ comment: c, message: status === 'approved' ? 'Comment posted' : 'Comment sent for moderation. It will appear after approval.' });
}));

async function ownComment(req) {
  const c = await Comment.findById(req.params.id);
  if (!c) throw ApiError.notFound('Comment not found');
  if (String(c.user) !== String(req.user._id)) throw ApiError.forbidden();
  const settings = await getSettings();
  const mins = settings.commentEditMinutes ?? 15;
  if (mins >= 0 && Date.now() - c.createdAt.getTime() > mins * 60000) throw ApiError.forbidden(`Comments can only be changed within ${mins} minutes of posting`);
  return { c, settings };
}

publicComments.put('/:id', authenticate, asyncHandler(async (req, res) => {
  const { content } = parse(z.object({ content: z.string().trim().min(2).max(2000) }), req.body);
  const { c, settings } = await ownComment(req);
  c.content = cleanText(content);
  c.editedAt = new Date();
  if (!settings.commentAutoApprove) c.status = 'pending';
  await c.save();
  res.json({ comment: c });
}));

publicComments.delete('/:id', authenticate, asyncHandler(async (req, res) => {
  const { c } = await ownComment(req);
  await c.deleteOne();
  res.json({ message: 'Comment deleted' });
}));

// ------------------------------------------------------------------ admin
export const adminComments = Router();
adminComments.use(adminOnly);

adminComments.get('/', asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const filter = {};
  const { status, article, user, from, to, q } = req.query;
  if (status) filter.status = status;
  if (article && mongoose.isValidObjectId(article)) filter.article = article;
  if (user && mongoose.isValidObjectId(user)) filter.user = user;
  if (from || to) filter.createdAt = { ...(from ? { $gte: new Date(from) } : {}), ...(to ? { $lte: new Date(`${to}T23:59:59`) } : {}) };
  if (q) filter.content = new RegExp(escapeRegex(q), 'i');
  const [items, total] = await Promise.all([
    Comment.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('user', 'name email status').populate('article', 'title slug language').lean(),
    Comment.countDocuments(filter),
  ]);
  res.json({ items, ...pageMeta(total, page, limit) });
}));

adminComments.patch('/:id', asyncHandler(async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(['pending', 'approved', 'rejected', 'hidden']) }), req.body);
  const c = await Comment.findByIdAndUpdate(req.params.id, { status }, { new: true });
  if (!c) throw ApiError.notFound();
  await audit(req, 'comment.moderate', { entity: 'Comment', entityId: c._id, summary: `Comment marked ${status}` });
  res.json({ comment: c });
}));

adminComments.post('/bulk', asyncHandler(async (req, res) => {
  const { ids, action } = parse(z.object({ ids: z.array(z.string()).min(1).max(200), action: z.enum(['approved', 'rejected', 'hidden', 'delete']) }), req.body);
  if (action === 'delete') await Comment.deleteMany({ _id: { $in: ids } });
  else await Comment.updateMany({ _id: { $in: ids } }, { status: action });
  await audit(req, 'comment.bulk', { entity: 'Comment', summary: `${action} ${ids.length} comments` });
  res.json({ message: 'Updated' });
}));

adminComments.delete('/:id', asyncHandler(async (req, res) => {
  const c = await Comment.findByIdAndDelete(req.params.id);
  if (!c) throw ApiError.notFound();
  await audit(req, 'comment.delete', { entity: 'Comment', entityId: c._id });
  res.json({ message: 'Comment deleted' });
}));

// Block a user who repeatedly posts spam/abuse (and hide their comments)
adminComments.post('/block-user/:userId', asyncHandler(async (req, res) => {
  const u = await User.findById(req.params.userId);
  if (!u || u.role === 'admin') throw ApiError.badRequest('This account cannot be blocked');
  u.status = 'blocked';
  await u.save();
  await User.updateOne({ _id: u._id }, { $inc: { tokenVersion: 1 } });
  await Comment.updateMany({ user: u._id }, { status: 'hidden' });
  await audit(req, 'user.block', { entity: 'User', entityId: u._id, summary: `Blocked ${u.name} for comments` });
  res.json({ message: `${u.name} has been blocked` });
}));
