import { Router } from 'express';
import { z } from 'zod';
import Notification, { NotificationRead } from '../models/Notification.js';
import User from '../models/User.js';
import { asyncHandler, ApiError } from '../utils/ApiError.js';
import { parse, paginate, pageMeta } from '../utils/validate.js';
import { optionalAuth, authenticate, adminOnly } from '../middleware/auth.js';
import { cleanText } from '../utils/html.js';
import { audit } from '../utils/audit.js';

const notExpired = () => ({ $or: [{ expiresAt: null }, { expiresAt: { $exists: false } }, { expiresAt: { $gte: new Date() } }] });
const broadcastAudiences = (user) => ['all', ...(user ? [{ user: 'users', reporter: 'reporters', admin: 'admins' }[user.role]] : [])].filter(Boolean);

function audienceFilter(user) {
  const or = [{ audience: { $in: broadcastAudiences(user) } }];
  if (user) or.push({ audience: 'user', recipient: user._id });
  return { $and: [{ $or: or }, notExpired()] };
}

/*
 * Read state without arrays that grow with the audience:
 *  - personal notifications (audience 'user') keep readBy, which only ever holds the one recipient;
 *  - broadcasts are read when older than user.notificationsReadAt ("mark all read") or opened (NotificationRead).
 * Only the last 90 days are counted for the unread badge.
 */
const readSince = (user) => {
  const floor = new Date(Date.now() - 90 * 864e5);
  const t = user.notificationsReadAt || user.createdAt || floor;
  return t > floor ? t : floor;
};

// ------------------------------------------------------------------ public / any user
export const notificationsRouter = Router();

notificationsRouter.get('/', optionalAuth, asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query, { defLimit: 15, maxLimit: 50 });
  const user = req.user;
  const filter = audienceFilter(user);
  const [items, total] = await Promise.all([
    Notification.find(filter).select('-readBy').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter, { limit: 1000 }),
  ]);
  let unread = null;
  let readIds = new Set();
  if (user) {
    const since = readSince(user);
    const ids = items.map((n) => n._id);
    const [personalRead, opened, personalUnread, newBroadcasts] = await Promise.all([
      Notification.find({ _id: { $in: ids }, audience: 'user', readBy: user._id }).distinct('_id'),
      NotificationRead.find({ user: user._id, notification: { $in: ids } }).distinct('notification'),
      Notification.countDocuments({ audience: 'user', recipient: user._id, readBy: { $ne: user._id }, createdAt: { $gt: since }, ...notExpired() }),
      Notification.find({ audience: { $in: broadcastAudiences(user) }, createdAt: { $gt: since }, ...notExpired() }).select('_id').limit(200).lean(),
    ]);
    readIds = new Set([...personalRead, ...opened].map(String));
    const openedNew = newBroadcasts.length
      ? await NotificationRead.countDocuments({ user: user._id, notification: { $in: newBroadcasts.map((n) => n._id) } })
      : 0;
    unread = personalUnread + newBroadcasts.length - openedNew;
    items.forEach((n) => { n.read = readIds.has(String(n._id)) || n.createdAt <= since; });
  }
  res.json({
    items: items.map((n) => ({ _id: n._id, title: n.title, message: n.message, link: n.link, type: n.type, createdAt: n.createdAt, read: user ? n.read : undefined })),
    unread,
    ...pageMeta(total, page, limit),
  });
}));

notificationsRouter.post('/read-all', authenticate, asyncHandler(async (req, res) => {
  await Promise.all([
    User.updateOne({ _id: req.user._id }, { $set: { notificationsReadAt: new Date() } }),
    Notification.updateMany({ audience: 'user', recipient: req.user._id, readBy: { $ne: req.user._id } }, { $addToSet: { readBy: req.user._id } }),
  ]);
  res.json({ ok: true });
}));

notificationsRouter.post('/:id/read', authenticate, asyncHandler(async (req, res) => {
  const n = await Notification.findById(req.params.id).select('audience recipient').lean();
  if (!n) throw ApiError.notFound();
  if (n.audience === 'user') {
    if (String(n.recipient) === String(req.user._id)) await Notification.updateOne({ _id: n._id }, { $addToSet: { readBy: req.user._id } });
  } else {
    await NotificationRead.updateOne({ user: req.user._id, notification: n._id }, { $setOnInsert: { createdAt: new Date() } }, { upsert: true });
  }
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
  const [items, total] = await Promise.all([Notification.find(filter).select('-readBy').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), Notification.countDocuments(filter)]);
  const counts = await NotificationRead.aggregate([{ $match: { notification: { $in: items.map((n) => n._id) } } }, { $group: { _id: '$notification', n: { $sum: 1 } } }]);
  const map = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
  res.json({ items: items.map((n) => ({ ...n, readCount: map[String(n._id)] || 0 })), ...pageMeta(total, page, limit) });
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
