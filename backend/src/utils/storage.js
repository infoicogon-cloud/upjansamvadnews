/**
 * File storage for uploads (images, reporter documents, notice attachments).
 *
 *  - Cloudinary (when CLOUDINARY_URL or the three CLOUDINARY_* values are set):
 *      public images/files  -> stored on Cloudinary, the saved URL is Cloudinary's CDN address (https://res.cloudinary.com/...)
 *      PDFs and private docs -> stored as Cloudinary "private" files; the saved URL is /api/media/c/<ref>, which
 *                              redirects to a link that expires after 10 minutes (after a login check for private
 *                              documents). Cloudinary blocks direct public PDF links on free plans; signed links work.
 *  - MongoDB GridFS (no Cloudinary keys, e.g. local development): saved URL is /api/media/<id>.
 *
 * Old /api/media/<id> links keep working after switching to Cloudinary.
 * Every upload is checked by its real file signature and images are resized + converted to WebP first.
 */
import mongoose from 'mongoose';
import sharp from 'sharp';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { ApiError } from './ApiError.js';

const CLD = env.CLOUDINARY;
if (CLD) cloudinary.config({ cloud_name: CLD.cloudName, api_key: CLD.apiKey, api_secret: CLD.apiSecret, secure: true });
export const storageProvider = () => (CLD ? 'cloudinary' : 'mongodb');

let bucket;
export function getBucket() {
  if (!bucket) bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'media' });
  return bucket;
}

const SIGNATURES = [
  { type: 'image/jpeg', ext: 'jpg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { type: 'image/png', ext: 'png', test: (b) => b.slice(0, 4).toString('hex') === '89504e47' },
  { type: 'image/gif', ext: 'gif', test: (b) => b.slice(0, 4).toString('ascii') === 'GIF8' },
  { type: 'image/webp', ext: 'webp', test: (b) => b.slice(0, 4).toString('ascii') === 'RIFF' && b.slice(8, 12).toString('ascii') === 'WEBP' },
  { type: 'application/pdf', ext: 'pdf', test: (b) => b.slice(0, 4).toString('ascii') === '%PDF' },
];

/** Detects the real file type from its first bytes (does not trust the browser-sent mimetype). */
export function sniff(buffer) {
  return SIGNATURES.find((s) => buffer && buffer.length > 12 && s.test(buffer)) || null;
}

const safeName = (name, fallback) => (name || fallback).replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || fallback;

// ------------------------------------------------------------------ GridFS
function storeGridFS(buffer, { filename, contentType, isPublic, owner, kind }) {
  return new Promise((resolve, reject) => {
    const up = getBucket().openUploadStream(filename, {
      metadata: { contentType, isPublic, owner: owner ? String(owner) : undefined, kind },
    });
    up.on('error', reject).on('finish', () => resolve(`/api/media/${up.id}`));
    up.end(buffer);
  });
}

// ------------------------------------------------------------------ Cloudinary
// Reference for private files, kept in our own URL: base64url(JSON) of what is needed to sign a download link.
const encodeRef = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
export const decodeRef = (s) => {
  try {
    const o = JSON.parse(Buffer.from(String(s), 'base64url').toString('utf8'));
    return o && typeof o.id === 'string' && ['image', 'raw'].includes(o.rt) ? o : null;
  } catch {
    return null;
  }
};

function storeCloudinary(buffer, { filename, ext, isPublic, owner, kind }) {
  // PDFs are stored as "raw" files (Cloudinary blocks PDF delivery as images on free plans); pictures as images.
  const resourceType = ext === 'pdf' ? 'raw' : 'image';
  const options = {
    folder: `${CLD.folder}/${kind || 'files'}`,
    public_id: `${filename}-${Date.now().toString(36)}${resourceType === 'raw' ? `.${ext}` : ''}`,
    resource_type: resourceType,
    // Public pictures get a plain CDN link; PDFs and private documents are delivered through signed links.
    type: isPublic && resourceType === 'image' ? 'upload' : 'private',
    overwrite: false,
    context: owner ? { owner: String(owner) } : undefined,
    ...(resourceType === 'image' ? { format: ext } : {}),
  };
  const attempt = () => new Promise((resolve, reject) => {
    const up = cloudinary.uploader.upload_stream(options, (err, result) => (err || !result ? reject(err || new Error('no result')) : resolve(result)));
    up.end(buffer);
  });
  // Retry once on a dropped connection (EPIPE / ECONNRESET / timeout); Cloudinary errors like bad keys fail at once.
  const transient = (e) => /EPIPE|ECONNRESET|ETIMEDOUT|socket hang up|timeout/i.test(`${e?.code || ''} ${e?.message || ''}`) || e?.http_code >= 500;
  return attempt()
    .catch((e) => (transient(e) ? new Promise((r) => setTimeout(r, 800)).then(attempt) : Promise.reject(e)))
    .catch((err) => {
      console.error('[cloudinary] upload failed:', err?.message || err);
      throw ApiError.badRequest('The file could not be uploaded right now. Please try again.');
    })
    .then((result) => {
      if (isPublic && resourceType === 'image') return result.secure_url;
      return `/api/media/c/${encodeRef({ id: result.public_id, rt: resourceType, f: resourceType === 'image' ? result.format : undefined, o: owner ? String(owner) : undefined, p: isPublic ? 1 : undefined })}`;
    });
}

/** Short-lived (10 minute) download link for a private Cloudinary file. */
export function privateFileUrl(ref) {
  return cloudinary.utils.private_download_url(ref.id, ref.f || '', {
    resource_type: ref.rt,
    type: 'private',
    expires_at: Math.floor(Date.now() / 1000) + 600,
  });
}

const store = (buffer, meta) => (CLD ? storeCloudinary(buffer, meta) : storeGridFS(buffer, meta));

// ------------------------------------------------------------------ public API
/**
 * Validates, optimises (resize + WebP) and stores an uploaded image. Returns its URL.
 * maxWidth keeps large camera photos light for fast page loads.
 */
export async function saveImage(file, { maxWidth = 1600, owner, kind = 'image', isPublic = true, quality = 80 } = {}) {
  if (!file?.buffer) throw ApiError.badRequest('No image received');
  const sig = sniff(file.buffer);
  if (!sig || sig.type === 'application/pdf') throw ApiError.badRequest('Only JPG, PNG, WEBP or GIF images are allowed');
  let out;
  try {
    out = await sharp(file.buffer, { animated: sig.type === 'image/gif' })
      .rotate()
      .resize({ width: maxWidth, withoutEnlargement: true })
      .webp({ quality })
      .toBuffer();
  } catch {
    throw ApiError.badRequest('The image file is damaged or unsupported');
  }
  const base = safeName(file.originalname, 'image');
  return store(out, { filename: base, ext: 'webp', contentType: 'image/webp', isPublic, owner, kind });
}

/** Stores a document (PDF or image) as-is after verifying its signature. */
export async function saveDocument(file, { owner, kind = 'document', isPublic = false } = {}) {
  if (!file?.buffer) throw ApiError.badRequest('No file received');
  const sig = sniff(file.buffer);
  if (!sig) throw ApiError.badRequest('Only PDF or image documents are allowed');
  const base = safeName(file.originalname, 'document');
  return store(file.buffer, { filename: base, ext: sig.ext, contentType: sig.type, isPublic, owner, kind });
}

export function mediaIdFromUrl(url) {
  const m = /\/api\/media\/([a-f0-9]{24})/.exec(url || '');
  return m ? m[1] : null;
}

export async function readMedia(url) {
  if (!url) return null;
  const id = mediaIdFromUrl(url);
  if (id) {
    const chunks = [];
    const stream = getBucket().openDownloadStream(new mongoose.Types.ObjectId(id));
    for await (const c of stream) chunks.push(c);
    return Buffer.concat(chunks);
  }
  const ref = CLD && /\/api\/media\/c\/([\w-]+)/.exec(url);
  const target = ref ? privateFileUrl(decodeRef(ref[1])) : /^https?:\/\//.test(url) ? url : null;
  if (!target) return null;
  const r = await fetch(target);
  if (!r.ok) return null;
  return Buffer.from(await r.arrayBuffer());
}

/** Converts any stored image into PNG (PDFKit cannot draw WebP). */
export async function readImageForPdf(url) {
  try {
    const buf = await readMedia(url);
    if (!buf) return null;
    return await sharp(buf).png().toBuffer();
  } catch {
    return null;
  }
}

/** Public id + type of a Cloudinary delivery URL (for deleting). */
function cloudinaryIdFromUrl(url) {
  const m = /res\.cloudinary\.com\/[^/]+\/(image|raw)\/upload\/(?:[^/]+\/)*?(?:v\d+\/)(.+)$/.exec(url || '');
  if (!m) return null;
  const rt = m[1];
  const id = rt === 'image' ? m[2].replace(/\.[^./]+$/, '') : m[2];
  return { rt, id: decodeURIComponent(id) };
}

export async function deleteMedia(url) {
  try {
    const id = mediaIdFromUrl(url);
    if (id) return await getBucket().delete(new mongoose.Types.ObjectId(id));
    if (!CLD) return undefined;
    const priv = /\/api\/media\/c\/([\w-]+)/.exec(url || '');
    const ref = priv ? decodeRef(priv[1]) : null;
    if (ref) return await cloudinary.uploader.destroy(ref.id, { resource_type: ref.rt, type: 'private', invalidate: true });
    const pub = cloudinaryIdFromUrl(url);
    if (pub) return await cloudinary.uploader.destroy(pub.id, { resource_type: pub.rt });
  } catch {
    /* already gone */
  }
  return undefined;
}
