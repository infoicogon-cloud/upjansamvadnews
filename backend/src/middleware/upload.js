import multer from 'multer';
import { env } from '../config/env.js';

// Vercel rejects requests above ~4.5 MB, so files are capped lower there.
const MB = 1024 * 1024;
const IMAGE_MAX = env.SERVERLESS ? 4 * MB : 8 * MB;
const DOC_MAX = env.SERVERLESS ? 4 * MB : 10 * MB;

const memory = multer.memoryStorage();

export const imageUpload = multer({
  storage: memory,
  limits: { fileSize: IMAGE_MAX, files: 10 },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)),
});

export const docUpload = multer({
  storage: memory,
  limits: { fileSize: DOC_MAX, files: 6 },
  fileFilter: (_req, file, cb) => cb(null, /^(image\/(jpeg|png|webp)|application\/pdf)$/.test(file.mimetype)),
});
