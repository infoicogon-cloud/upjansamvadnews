import { Router } from 'express';
import { z } from 'zod';
import User from '../../models/User.js';
import Article from '../../models/Article.js';
import IssuedDocument from '../../models/IssuedDocument.js';
import { CorrectionRequest, AuditLog, Counter, nextSeq } from '../../models/misc.js';
import { getSettings } from '../../models/Settings.js';
import { asyncHandler, ApiError } from '../../utils/ApiError.js';
import { parse, paginate, pageMeta, escapeRegex, maskMobile, maskEmail } from '../../utils/validate.js';
import { adminOnly } from '../../middleware/auth.js';
import { imageUpload } from '../../middleware/upload.js';
import { saveImage } from '../../utils/storage.js';
import { generateReporterId, normMobile } from '../../utils/people.js';
import { audit } from '../../utils/audit.js';
import { notifyUser } from '../../utils/notify.js';
import { sendMail, button } from '../../utils/email.js';
import { randomToken } from '../../utils/tokens.js';
import { buildSnapshot, renderIdCard, renderJoiningLetter } from '../../services/pdf.js';
import { cleanText } from '../../utils/html.js';
import { env } from '../../config/env.js';

const router = Router();
router.use(adminOnly);

const addMonths = (d, m) => { const x = new Date(d); x.setMonth(x.getMonth() + m); return x; };

router.get('/', asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const filter = { role: 'reporter' };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.district) filter['reporter.district'] = req.query.district;
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { mobile: rx }, { 'reporter.reporterId': rx }];
  }
  const [items, total, statusCounts] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    User.countDocuments(filter),
    User.aggregate([{ $match: { role: 'reporter' } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);
  // Mask personal contact details in routine listings
  const masked = items.map((u) => ({ _id: u._id, name: u.name, email: maskEmail(u.email), mobile: maskMobile(u.mobile), status: u.status, createdAt: u.createdAt, reporter: { reporterId: u.reporter?.reporterId, district: u.reporter?.district, designation: u.reporter?.designation, photo: u.reporter?.photo, permissions: u.reporter?.permissions } }));
  res.json({ items: masked, counts: Object.fromEntries(statusCounts.map((s) => [s._id, s.n])), ...pageMeta(total, page, limit) });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const u = await User.findOne({ _id: req.params.id, role: 'reporter' });
  if (!u) throw ApiError.notFound('Reporter not found');
  const [stats, documents, activity, corrections] = await Promise.all([
    Article.aggregate([{ $match: { author: u._id } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    IssuedDocument.find({ reporter: u._id }).sort({ createdAt: -1 }).populate('issuedBy', 'name').lean(),
    AuditLog.find({ entityId: String(u._id) }).sort({ createdAt: -1 }).limit(20).lean(),
    CorrectionRequest.find({ reporter: u._id }).sort({ createdAt: -1 }).limit(10).lean(),
  ]);
  const recentArticles = await Article.find({ author: u._id }).select('title slug status updatedAt').sort({ updatedAt: -1 }).limit(10).lean();
  res.json({ reporter: u.toSafeJSON(), stats: Object.fromEntries(stats.map((s) => [s._id, s.n])), documents, activity, corrections, recentArticles });
}));

const reporterFields = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().toLowerCase().email().optional(),
  mobile: z.string().trim().optional(),
  fatherName: z.string().trim().max(120).optional(),
  address: z.string().trim().max(400).optional(),
  district: z.string().trim().max(80).optional(),
  area: z.string().trim().max(200).optional(),
  designation: z.string().trim().max(80).optional(),
  bio: z.string().trim().max(1000).optional(),
  reporterId: z.string().trim().max(40).optional(),
  letterRefNo: z.string().trim().max(40).regex(/^[A-Za-z0-9/-]*$/, 'Ref. No. may contain only letters, numbers, / and -').optional(),
  cardNo: z.string().trim().regex(/^\d{0,3}$/, 'I-Card No. must be a number of up to 3 digits').refine((v) => !v || Number(v) > 0, 'I-Card No. must be 001 or higher').optional(),
  joiningDate: z.coerce.date().optional().nullable(),
  validUpto: z.coerce.date().optional().nullable(),
  showMobileOnCard: z.boolean().optional(),
  directPublish: z.boolean().optional(),
  canEditPublished: z.boolean().optional(),
  photo: z.string().max(500).optional(),
});

// I-Card numbers are at most 3 digits, always printed zero-padded: 001 … 999
const MAX_CARD_NO = 999;
const padCardNo = (n) => String(Number(n)).padStart(3, '0');

// Joining letter Ref. No.: PREFIX/YEAR/0001 — the serial is 4 digits and restarts every year
const refPrefix = (settings) => settings.letter?.refPrefix || 'UPJSN';
const composeRefNo = (settings, serial, year = new Date().getFullYear()) => `${refPrefix(settings)}/${year}/${String(Number(serial)).padStart(4, '0')}`;

// The admin may type the full Ref. No. or just the serial ("12" → UPJSN/2026/0012)
function normalizeRefNo(input, settings) {
  const v = (input || '').trim().toUpperCase();
  if (!v) return '';
  if (/^\d{1,4}$/.test(v)) {
    if (Number(v) === 0) throw ApiError.badRequest('Ref. No. serial must be 0001 or higher');
    return composeRefNo(settings, v);
  }
  if (!/^[A-Z0-9-]+(\/[A-Z0-9-]+)+$/.test(v)) throw ApiError.badRequest('Enter the Ref. No. like UPJSN/2026/0012, or just the 4-digit number');
  return v;
}

async function assertRefNoFree(refNo, selfId) {
  if (!refNo) return;
  const taken = await User.exists({ 'reporter.letterRefNo': refNo, _id: { $ne: selfId } });
  if (taken) throw ApiError.conflict(`Ref. No. ${refNo} is already assigned to another reporter`);
}

async function assertCardNoFree(cardNo, selfId) {
  if (!cardNo) return;
  const no = padCardNo(cardNo);
  const taken = await User.exists({ 'reporter.cardNo': no, _id: { $ne: selfId } });
  if (taken) throw ApiError.conflict(`I-Card No. ${no} is already assigned to another reporter`);
}

function applyReporterFields(u, d) {
  if (d.name) u.name = cleanText(d.name);
  if (d.email) u.email = d.email;
  if (d.mobile !== undefined) u.mobile = normMobile(d.mobile);
  u.reporter = u.reporter || {};
  for (const k of ['fatherName', 'address', 'district', 'area', 'designation', 'bio', 'photo']) if (d[k] !== undefined) u.reporter[k] = k === 'photo' ? d[k] : cleanText(d[k]);
  if (d.reporterId) u.reporter.reporterId = d.reporterId.toUpperCase();
  if (d.cardNo !== undefined) u.reporter.cardNo = d.cardNo ? padCardNo(d.cardNo) : undefined;
  if (d.letterRefNo !== undefined) u.reporter.letterRefNo = d.letterRefNo || undefined; // already normalized by the route
  for (const k of ['joiningDate', 'validUpto', 'showMobileOnCard']) if (d[k] !== undefined) u.reporter[k] = d[k];
  if (d.directPublish !== undefined) u.reporter.permissions.directPublish = d.directPublish;
  if (d.canEditPublished !== undefined) u.reporter.permissions.canEditPublished = d.canEditPublished;
}

// Admin-created reporter (active immediately)
router.post('/', asyncHandler(async (req, res) => {
  const d = parse(reporterFields.extend({ name: z.string().trim().min(2), email: z.string().trim().toLowerCase().email(), mobile: z.string().trim().min(10), password: z.string().min(8, 'Password must be at least 8 characters') }), req.body);
  await assertCardNoFree(d.cardNo);
  const settings = await getSettings();
  if (d.letterRefNo !== undefined) { d.letterRefNo = normalizeRefNo(d.letterRefNo, settings); await assertRefNoFree(d.letterRefNo); }
  const u = new User({ name: d.name, email: d.email, password: d.password, role: 'reporter', status: 'active', reporter: { permissions: {} } });
  applyReporterFields(u, d);
  u.reporter.reporterId = u.reporter.reporterId || (await generateReporterId());
  u.reporter.joiningDate = u.reporter.joiningDate || new Date();
  u.reporter.validUpto = u.reporter.validUpto || addMonths(u.reporter.joiningDate, settings.idCard?.validityMonths || 12);
  u.reporter.approvedAt = new Date();
  u.reporter.approvedBy = req.user._id;
  await u.save();
  await audit(req, 'reporter.create', { entity: 'User', entityId: u._id, summary: `Created reporter ${u.name} (${u.reporter.reporterId})` });
  const documents = await autoIssueDocuments(req, u);
  res.status(201).json({ reporter: u.toSafeJSON(), documents });
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const d = parse(reporterFields, req.body);
  const u = await User.findOne({ _id: req.params.id, role: 'reporter' });
  if (!u) throw ApiError.notFound();
  await assertCardNoFree(d.cardNo, u._id);
  if (d.letterRefNo !== undefined) { d.letterRefNo = normalizeRefNo(d.letterRefNo, await getSettings()); await assertRefNoFree(d.letterRefNo, u._id); }
  const before = { ...u.reporter?.permissions?.toObject?.() };
  applyReporterFields(u, d);
  await u.save();
  const after = u.reporter.permissions.toObject();
  if (before.directPublish !== after.directPublish || before.canEditPublished !== after.canEditPublished) {
    await audit(req, 'reporter.permissions', { entity: 'User', entityId: u._id, summary: `Permissions for ${u.name}: direct publish ${after.directPublish ? 'on' : 'off'}, edit published ${after.canEditPublished ? 'on' : 'off'}` });
  }
  await audit(req, 'reporter.update', { entity: 'User', entityId: u._id, summary: `Updated ${u.name}` });
  res.json({ reporter: u.toSafeJSON() });
}));

router.post('/:id/photo', imageUpload.single('image'), asyncHandler(async (req, res) => {
  const u = await User.findOne({ _id: req.params.id, role: 'reporter' });
  if (!u) throw ApiError.notFound();
  u.reporter.photo = await saveImage(req.file, { maxWidth: 600, owner: u._id, kind: 'reporter-photo' });
  await u.save();
  res.json({ reporter: u.toSafeJSON() });
}));

// Approve / reject / activate / deactivate / suspend
router.post('/:id/status', asyncHandler(async (req, res) => {
  const { status, reason } = parse(z.object({ status: z.enum(['active', 'rejected', 'inactive', 'suspended', 'pending']), reason: z.string().trim().max(500).optional() }), req.body);
  const u = await User.findOne({ _id: req.params.id, role: 'reporter' }).select('+tokenVersion');
  if (!u) throw ApiError.notFound();
  const prev = u.status;
  const settings = await getSettings();
  const firstApproval = status === 'active' && !u.reporter.approvedAt;
  u.status = status;
  u.reporter.statusReason = reason;
  if (firstApproval) {
    u.reporter.reporterId = u.reporter.reporterId || (await generateReporterId());
    u.reporter.joiningDate = u.reporter.joiningDate || new Date();
    u.reporter.validUpto = u.reporter.validUpto || addMonths(u.reporter.joiningDate, settings.idCard?.validityMonths || 12);
    u.reporter.approvedAt = new Date();
    u.reporter.approvedBy = req.user._id;
    sendMail({ to: u.email, subject: 'Your reporter account is approved', html: `<p>Namaste ${u.name},</p><p>Your reporter account has been approved. Your Reporter ID is <b>${u.reporter.reporterId}</b>.</p>${button(`${env.SITE_URL}/login`, 'Log in to reporter panel')}` });
    notifyUser(u._id, { title: 'Account approved', message: `Welcome! Your Reporter ID is ${u.reporter.reporterId}.`, link: '/reporter' });
  } else if (status === 'rejected') {
    sendMail({ to: u.email, subject: 'Reporter application update', html: `<p>Namaste ${u.name},</p><p>Your reporter application was not approved.${reason ? ` Reason: ${reason}` : ''}</p>` });
  }
  if (status !== 'active') u.tokenVersion = (u.tokenVersion || 0) + 1; // force logout
  await u.save();
  await audit(req, 'reporter.status', { entity: 'User', entityId: u._id, summary: `${u.name}: ${prev} → ${status}`, details: reason ? { reason } : undefined });
  const documents = firstApproval ? await autoIssueDocuments(req, u) : undefined;
  res.json({ reporter: u.toSafeJSON(), documents });
}));

// Reset login: either set a new password or email a secure reset link
router.post('/:id/reset-password', asyncHandler(async (req, res) => {
  const { password, sendLink } = parse(z.object({ password: z.string().min(8).optional(), sendLink: z.boolean().optional() }), req.body);
  const u = await User.findOne({ _id: req.params.id, role: { $in: ['reporter', 'user', 'admin'] } }).select('+tokenVersion');
  if (!u) throw ApiError.notFound();
  if (sendLink) {
    if (!u.email) throw ApiError.badRequest('This account has no email address');
    const [raw, hash] = randomToken();
    u.resetTokenHash = hash;
    u.resetTokenExpires = new Date(Date.now() + 24 * 3600 * 1000);
    await u.save();
    await sendMail({ to: u.email, subject: 'Set your password', html: `<p>Namaste ${u.name},</p><p>The administrator has asked you to set a new password.</p>${button(`${env.SITE_URL}/reset-password/${raw}`, 'Set password')}` });
  } else if (password) {
    u.password = password;
    u.tokenVersion = (u.tokenVersion || 0) + 1;
    await u.save();
  } else throw ApiError.badRequest('Enter a new password or choose to send a reset link');
  await audit(req, 'user.reset-password', { entity: 'User', entityId: u._id, summary: `Password reset for ${u.name}${sendLink ? ' (link emailed)' : ''}` });
  res.json({ message: sendLink ? 'Reset link sent' : 'Password updated' });
}));

// ---------------------------------------------------------------------- ID card & joining letter
async function loadForDoc(id) {
  const u = await User.findOne({ _id: id, role: 'reporter' });
  if (!u) throw ApiError.notFound('Reporter not found');
  if (!u.reporter?.reporterId) throw ApiError.badRequest('Approve the reporter (or assign a Reporter ID) before generating documents');
  return u;
}

// I-Card No.: the admin-set number wins; otherwise keep the number of the last issued card; otherwise the next in sequence.
// Auto-assigned numbers are saved on the reporter so they show (and can be edited) in the admin panel.
async function idCardNumber(u, { assign }) {
  if (u.reporter?.cardNo) return u.reporter.cardNo;
  const prev = await IssuedDocument.findOne({ type: 'idcard', reporter: u._id }).sort({ createdAt: -1 }).lean();
  if (prev?.number) {
    // Cards issued before 3-digit numbers (e.g. "01") are shown in the new format ("001")
    const no = /^\d{1,3}$/.test(prev.number) ? padCardNo(prev.number) : prev.number;
    // Keep the old number unless an admin has since given it to another reporter
    if (!(await User.exists({ 'reporter.cardNo': no, _id: { $ne: u._id } }))) {
      if (assign) { u.reporter.cardNo = no; await u.save(); }
      return no;
    }
  }
  if (!assign) {
    const c = await Counter.findById('idcard').lean();
    const next = (c?.seq || 0) + 1;
    return next > MAX_CARD_NO ? '---' : padCardNo(next); // preview only: show the number it will most likely get
  }
  return claimNumber(u, 'cardNo', async () => {
    const n = await nextSeq('idcard');
    if (n > MAX_CARD_NO) throw ApiError.badRequest('All automatic I-Card numbers (001–999) are used. Enter an I-Card No. for this reporter by hand.');
    return padCardNo(n);
  });
}

// Takes numbers from an atomic counter (two approvals at once never get the same one), skips numbers an admin
// already gave to someone by hand, and saves the first free one on the reporter. The unique index on the field is
// the final guard: if someone took the number meanwhile, it moves on to the next one.
async function claimNumber(u, field, next) {
  for (;;) {
    const no = await next();
    if (await User.exists({ [`reporter.${field}`]: no })) continue;
    u.reporter[field] = no;
    try {
      await u.save();
      return no;
    } catch (e) {
      if (e?.code === 11000 && e.keyPattern?.[`reporter.${field}`]) { u.reporter[field] = undefined; continue; }
      throw e;
    }
  }
}

// Ref. No.: the admin-set number wins; otherwise keep the number of the last issued letter; otherwise the next serial of this year.
async function letterRefNumber(u, settings, { assign }) {
  if (u.reporter?.letterRefNo) return u.reporter.letterRefNo;
  const prev = await IssuedDocument.findOne({ type: 'letter', reporter: u._id }).sort({ createdAt: -1 }).lean();
  if (prev?.number && !(await User.exists({ 'reporter.letterRefNo': prev.number, _id: { $ne: u._id } }))) {
    if (assign) { u.reporter.letterRefNo = prev.number; await u.save(); }
    return prev.number;
  }
  const year = new Date().getFullYear();
  if (!assign) {
    const c = await Counter.findById(`letter-${year}`).lean();
    return composeRefNo(settings, (c?.seq || 0) + 1, year); // preview only: the number it will most likely get
  }
  return claimNumber(u, 'letterRefNo', async () => composeRefNo(settings, await nextSeq(`letter-${year}`), year));
}

// Creates a new current version of the ID card / joining letter from the reporter's record
async function issueDocument(req, u, type, { settings } = {}) {
  settings = settings || (await getSettings({ fresh: true }));
  const number = type === 'idcard' ? await idCardNumber(u, { assign: true }) : await letterRefNumber(u, settings, { assign: true });
  const last = await IssuedDocument.findOne({ type, reporter: u._id }).sort({ version: -1 }).lean();
  const snap = buildSnapshot(u, settings, type === 'idcard' ? { cardNo: number } : { refNo: number });
  await IssuedDocument.updateMany({ type, reporter: u._id }, { isCurrent: false });
  const doc = await IssuedDocument.create({ type, reporter: u._id, version: (last?.version || 0) + 1, number, data: snap, isCurrent: true, issuedBy: req.user._id });
  notifyUser(u._id, { title: type === 'idcard' ? 'Your ID card is ready' : 'Your joining letter is ready', message: 'Download it from the reporter panel.', link: '/reporter/documents' });
  await audit(req, `document.${type}`, { entity: 'User', entityId: u._id, summary: `${type === 'idcard' ? 'ID card' : 'Joining letter'} v${doc.version} (no. ${number}) generated for ${u.name}` });
  return doc;
}

// On approval the ID card and joining letter are issued automatically. A failure here must not undo the approval:
// the admin can still generate the document by hand.
async function autoIssueDocuments(req, u) {
  const settings = await getSettings({ fresh: true });
  const out = {};
  for (const type of ['idcard', 'letter']) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const doc = await issueDocument(req, u, type, { settings });
      out[type] = { _id: doc._id, number: doc.number, version: doc.version };
    } catch (e) {
      console.warn(`[documents] automatic ${type} for ${u._id} failed: ${e.message}`);
      out[type] = { error: e.message };
    }
  }
  return out;
}

router.get('/:id/documents/preview/:type', asyncHandler(async (req, res) => {
  const type = req.params.type === 'letter' ? 'letter' : 'idcard';
  const u = await loadForDoc(req.params.id);
  const settings = await getSettings({ fresh: true });
  const snap = type === 'idcard'
    ? buildSnapshot(u, settings, { cardNo: await idCardNumber(u, { assign: false }) })
    : buildSnapshot(u, settings, { refNo: await letterRefNumber(u, settings, { assign: false }) });
  const pdf = type === 'idcard' ? await renderIdCard(snap) : await renderJoiningLetter(snap);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'inline; filename="preview.pdf"');
  res.send(pdf);
}));

router.post('/:id/documents', asyncHandler(async (req, res) => {
  const { type } = parse(z.object({ type: z.enum(['idcard', 'letter']), reissue: z.boolean().optional() }), req.body);
  const u = await loadForDoc(req.params.id);
  const doc = await issueDocument(req, u, type);
  res.status(201).json({ document: { _id: doc._id, type, number: doc.number, version: doc.version, createdAt: doc.createdAt } });
}));

// ---------------------------------------------------------------------- correction requests
export const corrections = Router();
corrections.use(adminOnly);

corrections.get('/', asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const filter = req.query.status ? { status: req.query.status } : {};
  const [items, total] = await Promise.all([
    CorrectionRequest.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('reporter', 'name reporter.reporterId reporter.district reporter.designation reporter.fatherName reporter.address reporter.area').lean(),
    CorrectionRequest.countDocuments(filter),
  ]);
  res.json({ items, ...pageMeta(total, page, limit) });
}));

corrections.post('/:id/resolve', asyncHandler(async (req, res) => {
  const { decision, note } = parse(z.object({ decision: z.enum(['approved', 'rejected']), note: z.string().trim().max(500).optional() }), req.body);
  const c = await CorrectionRequest.findById(req.params.id);
  if (!c || c.status !== 'pending') throw ApiError.badRequest('This request is already resolved');
  if (decision === 'approved') {
    const u = await User.findById(c.reporter);
    if (u) {
      const ch = c.changes || {};
      if (ch.name) u.name = ch.name;
      for (const k of ['fatherName', 'designation', 'district', 'area', 'address']) if (ch[k]) u.reporter[k] = ch[k];
      await u.save();
    }
  }
  c.status = decision;
  c.adminNote = note;
  c.resolvedBy = req.user._id;
  c.resolvedAt = new Date();
  await c.save();
  notifyUser(c.reporter, { title: `Correction request ${decision}`, message: note || (decision === 'approved' ? 'Your profile has been updated. Ask the office to regenerate your ID card if needed.' : ''), link: '/reporter/profile' });
  await audit(req, 'reporter.correction', { entity: 'User', entityId: c.reporter, summary: `Correction request ${decision}` });
  res.json({ correction: c });
}));

export default router;
