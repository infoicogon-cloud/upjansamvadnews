import { langOf, forLang } from '../utils/lang.js';
import { Router } from 'express';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import Poll, { Vote } from '../models/Poll.js';
import { getSettings } from '../models/Settings.js';
import { asyncHandler, ApiError } from '../utils/ApiError.js';
import { parse, paginate, pageMeta } from '../utils/validate.js';
import { optionalAuth, adminOnly } from '../middleware/auth.js';
import { audit } from '../utils/audit.js';
import { cleanText } from '../utils/html.js';
import { notifyAll } from '../utils/notify.js';
import { sendCsv } from '../utils/csv.js';

export function pollState(p, now = new Date()) {
  if (p.status === 'archived') return 'archived';
  if (p.status === 'closed' || (p.endAt && new Date(p.endAt) < now)) return 'closed';
  if (p.status === 'draft') return 'draft';
  if (p.status === 'paused') return 'paused';
  if (p.startAt && new Date(p.startAt) > now) return 'upcoming';
  return 'active';
}

/** Hides vote counts unless the poll's result-visibility rule allows them. */
export function serializePoll(p, { hasVoted = false, votedOption = null, admin = false } = {}) {
  const state = pollState(p);
  const showResults = admin || p.resultVisibility === 'always' || ['closed', 'archived'].includes(state) || (p.resultVisibility === 'after_vote' && hasVoted);
  return {
    _id: p._id, question: p.question, description: p.description, startAt: p.startAt, endAt: p.endAt,
    status: p.status, state, resultVisibility: p.resultVisibility, requireLogin: p.requireLogin, showOnHome: p.showOnHome, language: p.language || 'all',
    hasVoted, votedOption, showResults,
    totalVotes: showResults ? p.totalVotes : undefined,
    options: p.options.map((o) => ({ _id: o._id, text: o.text, ...(showResults ? { votes: o.votes } : {}) })),
    createdAt: p.createdAt,
  };
}

const voterKeyFor = (req, key) => (req.user ? `u:${req.user._id}` : key ? `d:${String(key).slice(0, 64)}` : null);

async function votedMap(req, polls, key) {
  const vk = voterKeyFor(req, key);
  if (!vk || !polls.length) return {};
  const votes = await Vote.find({ poll: { $in: polls.map((p) => p._id) }, voterKey: vk }).lean();
  return Object.fromEntries(votes.map((v) => [String(v.poll), String(v.option)]));
}

// ------------------------------------------------------------------ public
export const publicPolls = Router();

publicPolls.get('/', optionalAuth, asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query, { defLimit: 10 });
  const now = new Date();
  const closed = req.query.state === 'closed';
  const filter = closed
    ? { ...forLang(langOf(req)), $or: [{ status: 'closed' }, { status: 'active', endAt: { $lt: now } }] }
    : { status: 'active', ...forLang(langOf(req)), $and: [{ $or: [{ endAt: null }, { endAt: { $exists: false } }, { endAt: { $gte: now } }] }, { $or: [{ startAt: null }, { startAt: { $lte: now } }] }] };
  const [polls, total] = await Promise.all([
    Poll.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Poll.countDocuments(filter),
  ]);
  const voted = await votedMap(req, polls, req.query.voterKey);
  res.json({ items: polls.map((p) => serializePoll(p, { hasVoted: Boolean(voted[String(p._id)]), votedOption: voted[String(p._id)] || null })), ...pageMeta(total, page, limit) });
}));

publicPolls.get('/:id', optionalAuth, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw ApiError.notFound();
  const p = await Poll.findOne({ _id: req.params.id, status: { $in: ['active', 'closed', 'paused'] } }).lean();
  if (!p) throw ApiError.notFound('Poll not found');
  const voted = await votedMap(req, [p], req.query.voterKey);
  res.json({ poll: serializePoll(p, { hasVoted: Boolean(voted[String(p._id)]), votedOption: voted[String(p._id)] || null }) });
}));

const voteLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 60, message: { message: 'Too many votes from this network. Try again later.' } });
publicPolls.post('/:id/vote', voteLimiter, optionalAuth, asyncHandler(async (req, res) => {
  const { optionId, voterKey } = parse(z.object({ optionId: z.string(), voterKey: z.string().min(12).max(64).optional() }), req.body);
  if (!mongoose.isValidObjectId(req.params.id)) throw ApiError.notFound();
  const poll = await Poll.findById(req.params.id);
  if (!poll) throw ApiError.notFound('Poll not found');
  if (pollState(poll) !== 'active') throw ApiError.badRequest('This poll is not open for voting');
  const settings = await getSettings();
  if ((poll.requireLogin || settings.pollRequireLogin) && !req.user) throw ApiError.unauthorized('Please log in to vote in this poll');
  const option = poll.options.id(optionId);
  if (!option) throw ApiError.badRequest('Choose a valid option');
  const vk = voterKeyFor(req, voterKey);
  if (!vk) throw ApiError.badRequest('Unable to record vote from this device');
  // Also block a logged-out vote from the same device after logging in (and vice versa)
  const keys = [vk, voterKey ? `d:${voterKey}` : null].filter(Boolean);
  if (await Vote.exists({ poll: poll._id, $or: [{ voterKey: { $in: keys } }, ...(req.user ? [{ user: req.user._id }] : [])] })) {
    throw ApiError.conflict('You have already voted in this poll');
  }
  try {
    await Vote.create({ poll: poll._id, option: option._id, user: req.user?._id, voterKey: vk, ip: req.ip });
  } catch (e) {
    if (e.code === 11000) throw ApiError.conflict('You have already voted in this poll');
    throw e;
  }
  const updated = await Poll.findOneAndUpdate({ _id: poll._id, 'options._id': option._id }, { $inc: { 'options.$.votes': 1, totalVotes: 1 } }, { new: true }).lean();
  res.json({ poll: serializePoll(updated, { hasVoted: true, votedOption: String(option._id) }) });
}));

// ------------------------------------------------------------------ admin
export const adminPolls = Router();
adminPolls.use(adminOnly);

const pollInput = z.object({
  question: z.string().trim().min(5, 'Write the poll question').max(300),
  description: z.string().trim().max(1000).optional(),
  options: z.array(z.object({ _id: z.string().optional(), text: z.string().trim().min(1).max(200) })).min(2, 'Add at least two options').max(10),
  startAt: z.coerce.date().optional().nullable(),
  endAt: z.coerce.date().optional().nullable(),
  status: z.enum(['draft', 'active', 'paused', 'closed', 'archived']).optional(),
  resultVisibility: z.enum(['always', 'after_vote', 'after_close']).optional(),
  requireLogin: z.boolean().optional(),
  showOnHome: z.boolean().optional(),
  language: z.enum(['all', 'hi', 'en']).optional(),
  notify: z.boolean().optional(),
});

adminPolls.get('/', asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const filter = req.query.status ? { status: req.query.status } : {};
  const [items, total] = await Promise.all([Poll.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), Poll.countDocuments(filter)]);
  res.json({ items: items.map((p) => serializePoll(p, { admin: true })), ...pageMeta(total, page, limit) });
}));

adminPolls.post('/', asyncHandler(async (req, res) => {
  const d = parse(pollInput, req.body);
  if (d.endAt && d.startAt && d.endAt <= d.startAt) throw ApiError.badRequest('End time must be after start time');
  const poll = await Poll.create({ ...d, question: cleanText(d.question), description: cleanText(d.description || ''), options: d.options.map((o) => ({ text: cleanText(o.text) })), startAt: d.startAt || new Date(), createdBy: req.user._id });
  if (d.notify && poll.status === 'active') notifyAll({ title: 'नया पोल', message: poll.question, link: poll.language === 'en' ? '/en/polls' : '/polls', type: 'poll', createdBy: req.user._id });
  await audit(req, 'poll.create', { entity: 'Poll', entityId: poll._id, summary: poll.question });
  res.status(201).json({ poll: serializePoll(poll.toObject(), { admin: true }) });
}));

adminPolls.put('/:id', asyncHandler(async (req, res) => {
  const d = parse(pollInput, req.body);
  const poll = await Poll.findById(req.params.id);
  if (!poll) throw ApiError.notFound();
  const prevStatus = poll.status;
  poll.question = cleanText(d.question);
  poll.description = cleanText(d.description || '');
  // Keep vote counts for options that still exist
  poll.options = d.options.map((o) => {
    const existing = o._id && poll.options.id(o._id);
    return existing ? { _id: existing._id, text: cleanText(o.text), votes: existing.votes } : { text: cleanText(o.text), votes: 0 };
  });
  poll.totalVotes = poll.options.reduce((a, o) => a + o.votes, 0);
  for (const k of ['startAt', 'endAt', 'status', 'resultVisibility', 'requireLogin', 'showOnHome', 'language']) if (d[k] !== undefined) poll[k] = d[k];
  if (poll.status === 'closed' && prevStatus !== 'closed') poll.closedAt = new Date();
  await poll.save();
  if (prevStatus !== poll.status) await audit(req, 'poll.status', { entity: 'Poll', entityId: poll._id, summary: `${prevStatus} → ${poll.status}` });
  res.json({ poll: serializePoll(poll.toObject(), { admin: true }) });
}));

adminPolls.patch('/:id/status', asyncHandler(async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(['draft', 'active', 'paused', 'closed', 'archived']) }), req.body);
  const poll = await Poll.findById(req.params.id);
  if (!poll) throw ApiError.notFound();
  const prev = poll.status;
  poll.status = status;
  if (status === 'closed') { poll.closedAt = new Date(); if (!poll.endAt || poll.endAt > new Date()) poll.endAt = new Date(); }
  if (status === 'active' && poll.endAt && poll.endAt < new Date()) poll.endAt = null;
  await poll.save();
  await audit(req, 'poll.status', { entity: 'Poll', entityId: poll._id, summary: `${poll.question}: ${prev} → ${status}` });
  res.json({ poll: serializePoll(poll.toObject(), { admin: true }) });
}));

adminPolls.delete('/:id', asyncHandler(async (req, res) => {
  const poll = await Poll.findByIdAndDelete(req.params.id);
  if (!poll) throw ApiError.notFound();
  await Vote.deleteMany({ poll: poll._id });
  await audit(req, 'poll.delete', { entity: 'Poll', entityId: poll._id, summary: poll.question });
  res.json({ message: 'Poll deleted' });
}));

adminPolls.get('/:id/export', asyncHandler(async (req, res) => {
  const p = await Poll.findById(req.params.id).lean();
  if (!p) throw ApiError.notFound();
  sendCsv(res, `poll-${p._id}.csv`, [
    { label: 'Option', value: 'text' }, { label: 'Votes', value: 'votes' },
    { label: 'Percent', value: (o) => (p.totalVotes ? ((o.votes / p.totalVotes) * 100).toFixed(1) : '0') },
  ], p.options);
}));
