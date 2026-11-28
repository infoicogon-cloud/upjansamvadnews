import { Router } from 'express';
import mongoose from 'mongoose';
import { getBucket, saveImage, saveDocument, decodeRef, privateFileUrl, storageProvider } from '../utils/storage.js';
import IssuedDocument from '../models/IssuedDocument.js';
import { asyncHandler, ApiError } from '../utils/ApiError.js';
import { optionalAuth, authenticate, requireRole } from '../middleware/auth.js';
import { imageUpload, docUpload } from '../middleware/upload.js';
import { renderIdCard, renderJoiningLetter } from '../services/pdf.js';

export const mediaRouter = Router();

// ---------- Signed-link files on Cloudinary: PDFs (public) and reporter documents (private: login check)
mediaRouter.get('/c/:ref', optionalAuth, asyncHandler(async (req, res) => {
  if (storageProvider() !== 'cloudinary') throw ApiError.notFound('File not found');
  const ref = decodeRef(req.params.ref);
  if (!ref) throw ApiError.notFound('File not found');
  if (!ref.p) {
    const u = req.user;
    if (!u || (u.role !== 'admin' && String(u._id) !== ref.o)) throw ApiError.forbidden('This file is private');
  }
  // The signed link lasts 10 minutes, so a public redirect may be cached for 5.
  res.setHeader('Cache-Control', ref.p ? 'public, max-age=300, s-maxage=300' : 'private, no-store');
  res.redirect(302, privateFileUrl(ref));
}));

// ---------- Serve stored media from GridFS (uploads made without Cloudinary, and older files)
mediaRouter.get('/:id', optionalAuth, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw ApiError.notFound();
  const _id = new mongoose.Types.ObjectId(req.params.id);
  const file = await getBucket().find({ _id }).next();
  if (!file) throw ApiError.notFound('File not found');
  const meta = file.metadata || {};
  if (!meta.isPublic) {
    const u = req.user;
    if (!u || (u.role !== 'admin' && String(u._id) !== meta.owner)) throw ApiError.forbidden('This file is private');
  }
  if (req.headers['if-none-match'] === `"${file._id}"`) return res.status(304).end();
  res.setHeader('Content-Type', meta.contentType || 'application/octet-stream');
  res.setHeader('Content-Length', file.length);
  res.setHeader('ETag', `"${file._id}"`);
  // Media URLs never change (new upload = new id), so browsers and the CDN keep public files for a year.
  res.setHeader('Cache-Control', meta.isPublic ? 'public, max-age=31536000, s-maxage=31536000, immutable' : 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (meta.contentType === 'application/pdf') res.setHeader('Content-Disposition', `inline; filename="${file.filename}"`);
  getBucket().openDownloadStream(_id).on('error', () => res.end()).pipe(res);
}));

// ---------- Uploads (reporters & admins)
export const uploadRouter = Router();
uploadRouter.use(authenticate, requireRole('reporter', 'admin'));

uploadRouter.post('/image', imageUpload.single('image'), asyncHandler(async (req, res) => {
  const width = Math.min(2000, Math.max(200, parseInt(req.query.width, 10) || 1600));
  const url = await saveImage(req.file, { owner: req.user._id, maxWidth: width, quality: req.query.kind === 'ad' ? 88 : 80, kind: req.query.kind || 'image' });
  res.status(201).json({ url });
}));

uploadRouter.post('/document', requireRole('admin'), docUpload.single('file'), asyncHandler(async (req, res) => {
  // Admin attachments (notices etc.) are shareable with reporters, so they are public-by-link
  const url = await saveDocument(req.file, { owner: req.user._id, isPublic: true, kind: 'attachment' });
  res.status(201).json({ url, name: req.file.originalname });
}));

// ---------- Issued ID card / joining letter PDFs
export const documentRouter = Router();
documentRouter.get('/:id/pdf', authenticate, asyncHandler(async (req, res) => {
  const doc = await IssuedDocument.findById(req.params.id).lean();
  if (!doc) throw ApiError.notFound('Document not found');
  const isAdmin = req.user.role === 'admin';
  // Reporters can only download their own current documents
  if (!isAdmin && (String(doc.reporter) !== String(req.user._id) || !doc.isCurrent)) throw ApiError.forbidden();
  const pdf = doc.type === 'idcard' ? await renderIdCard(doc.data) : await renderJoiningLetter(doc.data);
  const name = `${doc.type === 'idcard' ? 'ID-Card' : 'Joining-Letter'}-${doc.data?.reporterId || doc._id}-v${doc.version}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `${req.query.download ? 'attachment' : 'inline'}; filename="${name}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.send(pdf);
}));
