import { Router } from 'express';
import { z } from 'zod';
import Notification from '../models/Notification.js';
import { asyncHandler, ApiError } from '../utils/ApiError.js';
import { parse, paginate, pageMeta } from '../utils/validate.js';
import { optionalAuth, authenticate, adminOnly } from '../middleware/auth.js';
import { cleanText } from '../utils/html.js';
import { audit } from '../utils/audit.js';

function audienceFilter(user) {
  const now = new Date();
  const roleAud = user ? { user: 'users', reporter: 'reporters', admin: 'admins' }[user.role] : null;
  const or = [{ audience: 'all' }];
  if (roleAud) or.push({ audience: roleAud });
  if (user) or.push({ audience: 'user', recipient: user._id });
  return { $and: [{ $or: or }, { $or: [{ expiresAt: null }, { expiresAt: { $exists: false } }, { expiresAt: { $gte: now } }] }] };
}

// ------------------------------------------------------------------ public / any user
export const notificationsRouter = Router();

notificationsRouter.get('/', optionalAuth, asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query, { defLimit: 15, maxLimit: 50 });
  const filter = audienceFilter(req.user);
  const [items, total, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    req.user ? Notification.countDocuments({ ...filter, readBy: { $ne: req.user._id } }) : Promise.resolve(null),
  ]);
  res.json({
    items: items.map((n) => ({ _id: n._id, title: n.title, message: n.message, link: n.link, type: n.type, createdAt: n.createdAt, read: req.user ? n.readBy?.some((id) => String(id) === String(req.user._id)) : undefined })),
    unread,
    ...pageMeta(total, page, limit),
  });
}));

notificationsRouter.post('/read-all', authenticate, asyncHandler(async (req, res) => {
  await Notification.updateMany({ ...audienceFilter(req.user), readBy: { $ne: req.user._id } }, { $addToSet: { readBy: req.user._id } });
  res.json({ ok: true });
}));

notificationsRouter.post('/:id/read', authenticate, asyncHandler(async (req, res) => {
  await Notification.updateOne({ _id: req.params.id }, { $addToSet: { readBy: req.user._id } });
  res.json({ ok: true });
}));

// ------------------------------------------------------------------ admin
export const adminNotifications = Router();
adminNotifications.use(adminOnly);

const input = z.object({
  title: z.string().trim().min(3, 'Write a title').max(200),
  message: z.string().trim().max(1000).optional(),
  link: z.string().trim().max(500).optional(),
  type: z.enum(['general', 'article', 'poll', 'notice']).optional(),
  audience: z.enum(['all', 'users', 'reporters', 'admins']).default('all'),
  expiresAt: z.coerce.date().optional().nullable(),
});

adminNotifications.get('/', asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const filter = { audience: { $ne: 'user' } };
  const [items, total] = await Promise.all([Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), Notification.countDocuments(filter)]);
  res.json({ items: items.map((n) => ({ ...n, readCount: n.readBy?.length || 0, readBy: undefined })), ...pageMeta(total, page, limit) });
}));

adminNotifications.post('/', asyncHandler(async (req, res) => {
  const d = parse(input, req.body);
  const n = await Notification.create({ ...d, title: cleanText(d.title), message: cleanText(d.message || ''), createdBy: req.user._id });
  await audit(req, 'notification.create', { entity: 'Notification', entityId: n._id, summary: n.title });
  res.status(201).json({ notification: n });
}));

adminNotifications.put('/:id', asyncHandler(async (req, res) => {
  const d = parse(input, req.body);
  const n = await Notification.findByIdAndUpdate(req.params.id, { ...d, title: cleanText(d.title), message: cleanText(d.message || '') }, { new: true });
  if (!n) throw ApiError.notFound();
  res.json({ notification: n });
}));

adminNotifications.delete('/:id', asyncHandler(async (req, res) => {
  const n = await Notification.findByIdAndDelete(req.params.id);
  if (!n) throw ApiError.notFound();
  await audit(req, 'notification.delete', { entity: 'Notification', entityId: n._id, summary: n.title });
  res.json({ message: 'Notification deleted' });
}));
