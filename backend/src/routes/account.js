import { Router } from 'express';
import { z } from 'zod';
import User from '../models/User.js';
import Comment from '../models/Comment.js';
import { getSettings } from '../models/Settings.js';
import { asyncHandler, ApiError } from '../utils/ApiError.js';
import { parse, paginate, pageMeta } from '../utils/validate.js';
import { authenticate } from '../middleware/auth.js';
import { imageUpload } from '../middleware/upload.js';
import { saveImage } from '../utils/storage.js';
import { randomToken } from '../utils/tokens.js';
import { sendMail, button, emailEnabled } from '../utils/email.js';
import { normMobile } from '../utils/people.js';
import { env } from '../config/env.js';

const router = Router();
router.use(authenticate);

// Update permitted profile details (any role)
router.patch('/profile', asyncHandler(async (req, res) => {
  const settings = await getSettings();
  const data = parse(
    z.object({
      name: z.string().trim().min(2).max(120).optional(),
      mobile: z.string().trim().optional(),
      notificationPrefs: z.object({ website: z.boolean().optional(), email: z.boolean().optional() }).optional(),
      address: z.string().trim().max(400).optional(),
      bio: z.string().trim().max(1000).optional(),
    }),
    req.body,
  );
  const user = req.user;
  const isReporter = user.role === 'reporter';
  const allowed = new Set(settings.reporterEditableFields || []);
  // Reporters cannot change their official name here; that goes through a correction request.
  if (data.name && !isReporter) user.name = data.name;
  if (data.mobile !== undefined && (!isReporter || allowed.has('mobile'))) {
    const m = normMobile(data.mobile);
    if (m && !/^[6-9]\d{9}$/.test(m)) throw ApiError.badRequest('Enter a valid 10-digit mobile number');
    user.mobile = m;
  }
  if (data.notificationPrefs) user.notificationPrefs = { ...user.notificationPrefs?.toObject?.(), ...data.notificationPrefs };
  if (isReporter) {
    if (data.address !== undefined && allowed.has('address')) user.reporter.address = data.address;
    if (data.bio !== undefined && allowed.has('bio')) user.reporter.bio = data.bio;
  }
  await user.save();
  res.json({ user: user.toSafeJSON() });
}));

router.post('/avatar', imageUpload.single('image'), asyncHandler(async (req, res) => {
  const settings = await getSettings();
  const user = req.user;
  if (user.role === 'reporter' && !(settings.reporterEditableFields || []).includes('photo')) {
    throw ApiError.forbidden('Photo changes need administrator approval. Submit a correction request.');
  }
  const url = await saveImage(req.file, { maxWidth: 600, owner: user._id, kind: 'avatar' });
  if (user.role === 'reporter') user.reporter.photo = url;
  else user.avatar = url;
  await user.save();
  res.json({ user: user.toSafeJSON() });
}));

// Email change with verification link
router.post('/email', asyncHandler(async (req, res) => {
  const { email } = parse(z.object({ email: z.string().trim().toLowerCase().email('Enter a valid email address') }), req.body);
  if (await User.exists({ email, _id: { $ne: req.user._id } })) throw ApiError.conflict('This email is already used by another account');
  if (!emailEnabled()) {
    // Without SMTP there is no way to verify, so apply directly (development mode)
    req.user.email = email;
    await req.user.save();
    return res.json({ user: req.user.toSafeJSON(), message: 'Email updated.' });
  }
  const [raw, hash] = randomToken();
  req.user.emailChange = { newEmail: email, tokenHash: hash, expires: new Date(Date.now() + 24 * 3600 * 1000) };
  await req.user.save();
  await sendMail({ to: email, subject: 'Confirm your new email address', html: `<p>Confirm that you want to use this email for your UP Jansamvad News account.</p>${button(`${env.SITE_URL}/verify-email/${raw}`, 'Confirm email')}` });
  res.json({ user: req.user.toSafeJSON(), message: `We sent a confirmation link to ${email}. Your email changes after you open it.` });
}));

// Own comment history with moderation status
router.get('/comments', asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const filter = { user: req.user._id };
  const [items, total] = await Promise.all([
    Comment.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('article', 'title slug language').lean(),
    Comment.countDocuments(filter),
  ]);
  res.json({ items, ...pageMeta(total, page, limit) });
}));

export default router;
