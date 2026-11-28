import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import User from '../models/User.js';
import { getSettings } from '../models/Settings.js';
import { asyncHandler, ApiError } from '../utils/ApiError.js';
import { parse } from '../utils/validate.js';
import { signToken, setAuthCookie, clearAuthCookie, randomToken, hashToken } from '../utils/tokens.js';
import { sendMail, button } from '../utils/email.js';
import { normMobile } from '../utils/people.js';
import { authenticate } from '../middleware/auth.js';
import { docUpload } from '../middleware/upload.js';
import { saveImage, saveDocument } from '../utils/storage.js';
import { notifyAll } from '../utils/notify.js';
import { env } from '../config/env.js';

const router = Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many attempts. Please try again in a few minutes.' } });

const password = z.string().min(8, 'Password must be at least 8 characters').max(100);
const email = z.string().trim().toLowerCase().email('Enter a valid email address');
const mobile = z.string().trim().transform(normMobile).refine((v) => !v || /^[6-9]\d{9}$/.test(v), 'Enter a valid 10-digit mobile number');

function sendSession(res, user, status = 200) {
  setAuthCookie(res, signToken(user));
  res.status(status).json({ user: user.toSafeJSON() });
}

// ---------- Public user registration
router.post('/register', authLimiter, asyncHandler(async (req, res) => {
  const settings = await getSettings();
  if (!settings.userRegistration) throw ApiError.forbidden('New registrations are closed right now');
  const data = parse(
    z.object({
      name: z.string().trim().min(2, 'Enter your full name').max(120),
      email: email.optional().or(z.literal('').transform(() => undefined)),
      mobile: mobile.optional(),
      password,
      confirmPassword: z.string(),
      consent: z.literal(true, { error: 'Please accept the terms and privacy policy' }),
    }).refine((d) => d.password === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] })
      .refine((d) => d.email || d.mobile, { message: 'Enter an email address or mobile number', path: ['email'] }),
    req.body,
  );
  const user = await User.create({ name: data.name, email: data.email, mobile: data.mobile, password: data.password, role: 'user', status: 'active', consentAt: new Date() });
  if (user.email) sendMail({ to: user.email, subject: 'Welcome to UP Jansamvad News', html: `<p>Namaste ${user.name},</p><p>Your account has been created. You can now comment on news and take part in polls.</p>` });
  sendSession(res, user, 201);
}));

// ---------- Reporter registration (public form, pending admin approval)
router.post(
  '/register-reporter',
  authLimiter,
  docUpload.fields([{ name: 'photo', maxCount: 1 }, { name: 'documents', maxCount: 4 }]),
  asyncHandler(async (req, res) => {
    const settings = await getSettings();
    if (!settings.reporterSelfRegistration) throw ApiError.forbidden('Reporter registration is closed. Please contact the office.');
    const data = parse(
      z.object({
        name: z.string().trim().min(2, 'Enter your full name').max(120),
        fatherName: z.string().trim().max(120).optional(),
        email,
        mobile: mobile.refine(Boolean, 'Mobile number is required'),
        password,
        address: z.string().trim().min(5, 'Enter your full address').max(400),
        district: z.string().trim().min(2, 'Select your district'),
        area: z.string().trim().max(200).optional(),
        requestedDesignation: z.string().trim().max(80).optional(),
        bio: z.string().trim().max(1000).optional(),
        consent: z.enum(['true', 'on', '1'], { error: 'Please accept the terms' }),
      }),
      req.body,
    );
    const photoFile = req.files?.photo?.[0];
    if (!photoFile) throw ApiError.badRequest('Please upload your photograph');

    const exists = await User.findOne({ $or: [{ email: data.email }, { mobile: data.mobile }] });
    if (exists) throw ApiError.conflict('An account with this email or mobile already exists');

    const user = new User({
      name: data.name, email: data.email, mobile: data.mobile, password: data.password,
      role: 'reporter', status: 'pending', consentAt: new Date(),
      reporter: {
        fatherName: data.fatherName, address: data.address, district: data.district, area: data.area,
        requestedDesignation: data.requestedDesignation || 'Reporter', designation: data.requestedDesignation || 'Reporter', bio: data.bio,
      },
    });
    user.reporter.photo = await saveImage(photoFile, { maxWidth: 600, owner: user._id, kind: 'reporter-photo' });
    for (const f of req.files?.documents || []) {
      // eslint-disable-next-line no-await-in-loop
      const url = await saveDocument(f, { owner: user._id, kind: 'reporter-document' });
      user.reporter.documents.push({ name: f.originalname, url });
    }
    await user.save();
    notifyAll({ title: 'New reporter registration', message: `${user.name} (${data.district}) has applied as a reporter.`, link: `/admin/reporters/${user._id}`, audience: 'admins', type: 'status' });
    sendMail({ to: user.email, subject: 'Reporter application received', html: `<p>Namaste ${user.name},</p><p>We have received your reporter application. You will be able to log in once the administrator approves it.</p>` });
    res.status(201).json({ message: 'Application submitted. You can log in after the administrator approves it.' });
  }),
);

// ---------- Login with email / mobile / reporter ID
router.post('/login', authLimiter, asyncHandler(async (req, res) => {
  const { identifier, password: pw } = parse(z.object({ identifier: z.string().trim().min(3, 'Enter your email, mobile or reporter ID'), password: z.string().min(1, 'Enter your password') }), req.body);
  const id = identifier.toLowerCase();
  const or = [{ email: id }, { 'reporter.reporterId': identifier.toUpperCase() }];
  const m = normMobile(identifier);
  if (m && /^\d{10}$/.test(m)) or.push({ mobile: m });
  const user = await User.findOne({ $or: or }).select('+password +tokenVersion');
  if (!user || !(await user.comparePassword(pw))) throw ApiError.unauthorized('Incorrect login details');
  const blocked = {
    pending: 'Your account is waiting for administrator approval.',
    rejected: 'Your application was not approved. Please contact the office.',
    inactive: 'Your account is inactive. Please contact the administrator.',
    suspended: 'Your account is suspended. Please contact the administrator.',
    blocked: 'Your account has been blocked.',
  };
  if (user.status !== 'active') throw ApiError.forbidden(blocked[user.status]);
  user.lastLoginAt = new Date();
  await user.save();
  sendSession(res, user);
}));

router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ message: 'Logged out' });
});

// Logs out every device by bumping the token version
router.post('/logout-all', authenticate, asyncHandler(async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  clearAuthCookie(res);
  res.json({ message: 'Logged out from all devices' });
}));

router.get('/me', authenticate, (req, res) => res.json({ user: req.user.toSafeJSON() }));

// ---------- Forgot / reset password
router.post('/forgot-password', authLimiter, asyncHandler(async (req, res) => {
  const { email: em } = parse(z.object({ email }), req.body);
  const user = await User.findOne({ email: em });
  if (user && user.status !== 'blocked') {
    const [raw, hash] = randomToken();
    user.resetTokenHash = hash;
    user.resetTokenExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();
    const link = `${env.SITE_URL}/reset-password/${raw}`;
    await sendMail({ to: user.email, subject: 'Reset your password', html: `<p>Namaste ${user.name},</p><p>Use the button below to set a new password. This link is valid for 30 minutes.</p>${button(link, 'Set new password')}<p>If you did not ask for this, you can ignore this email.</p>` });
  }
  // Same answer either way so emails cannot be discovered
  res.json({ message: 'If an account exists for this email, a reset link has been sent.' });
}));

router.post('/reset-password/:token', authLimiter, asyncHandler(async (req, res) => {
  const { password: pw } = parse(z.object({ password, confirmPassword: z.string() }).refine((d) => d.password === d.confirmPassword, { message: 'Passwords do not match' }), req.body);
  const user = await User.findOne({ resetTokenHash: hashToken(req.params.token), resetTokenExpires: { $gt: new Date() } }).select('+tokenVersion');
  if (!user) throw ApiError.badRequest('This reset link is invalid or has expired. Request a new one.');
  user.password = pw;
  user.resetTokenHash = undefined;
  user.resetTokenExpires = undefined;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  res.json({ message: 'Password updated. You can now log in.' });
}));

router.post('/change-password', authenticate, asyncHandler(async (req, res) => {
  const data = parse(z.object({ currentPassword: z.string().min(1), newPassword: password, confirmPassword: z.string() }).refine((d) => d.newPassword === d.confirmPassword, { message: 'Passwords do not match' }), req.body);
  const user = await User.findById(req.user._id).select('+password +tokenVersion');
  if (!(await user.comparePassword(data.currentPassword))) throw ApiError.badRequest('Current password is incorrect');
  user.password = data.newPassword;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  sendSession(res, user);
}));

// ---------- Email change verification
router.get('/verify-email/:token', asyncHandler(async (req, res) => {
  const user = await User.findOne({ 'emailChange.tokenHash': hashToken(req.params.token), 'emailChange.expires': { $gt: new Date() } });
  if (!user) throw ApiError.badRequest('This verification link is invalid or has expired.');
  const taken = await User.exists({ email: user.emailChange.newEmail, _id: { $ne: user._id } });
  if (taken) throw ApiError.conflict('This email is already used by another account');
  user.email = user.emailChange.newEmail;
  user.emailChange = undefined;
  await user.save();
  res.json({ message: 'Email address updated.' });
}));

export default router;
