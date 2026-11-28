import mongoose from 'mongoose';
import sharp from 'sharp';
import { ApiError } from './ApiError.js';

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

function store(buffer, { filename, contentType, isPublic, owner, kind }) {
  return new Promise((resolve, reject) => {
    const up = getBucket().openUploadStream(filename, {
      metadata: { contentType, isPublic, owner: owner ? String(owner) : undefined, kind },
    });
    up.on('error', reject).on('finish', () => resolve(`/api/media/${up.id}`));
    up.end(buffer);
  });
}

/**
 * Validates, optimises (resize + WebP) and stores an uploaded image. Returns its public URL.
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
  const base = (file.originalname || 'image').replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '-').slice(0, 40);
  return store(out, { filename: `${base}.webp`, contentType: 'image/webp', isPublic, owner, kind });
}

/** Stores a document (PDF or image) as-is after verifying its signature. */
export async function saveDocument(file, { owner, kind = 'document', isPublic = false } = {}) {
  if (!file?.buffer) throw ApiError.badRequest('No file received');
  const sig = sniff(file.buffer);
  if (!sig) throw ApiError.badRequest('Only PDF or image documents are allowed');
  const base = (file.originalname || 'document').replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '-').slice(0, 40);
  return store(file.buffer, { filename: `${base}.${sig.ext}`, contentType: sig.type, isPublic, owner, kind });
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
  if (/^https?:\/\//.test(url)) {
    const r = await fetch(url);
    if (!r.ok) return null;
    return Buffer.from(await r.arrayBuffer());
  }
  return null;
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

export async function deleteMedia(url) {
  const id = mediaIdFromUrl(url);
  if (!id) return;
  try {
    await getBucket().delete(new mongoose.Types.ObjectId(id));
  } catch {
    /* already gone */
  }
}
