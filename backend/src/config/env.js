import fs from 'node:fs';
import dotenv from 'dotenv';

/**
 * Settings are read from backend/.env (development) and, in production, backend/.env.production on top of it.
 *   npm run dev   → development: .env
 *   npm start     → production:  .env + .env.production (production values win)
 * Variables set by the hosting panel (Render, Railway, PM2 …) always win over both files.
 */
const MODE = process.env.NODE_ENV === 'production' ? 'production' : 'development';
const read = (name) => {
  const file = new URL(`../../${name}`, import.meta.url);
  return fs.existsSync(file) ? dotenv.parse(fs.readFileSync(file)) : {};
};
const fromFiles = { ...read('.env'), ...(MODE === 'production' ? read('.env.production') : {}) };
for (const [k, v] of Object.entries(fromFiles)) if (process.env[k] === undefined) process.env[k] = v;
process.env.NODE_ENV = MODE;

const missing = ['MONGO_URI', 'JWT_SECRET'].filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`\n[config] Missing required environment variables: ${missing.join(', ')}`);
  console.error('[config] Copy backend/.env.example to backend/.env and fill in the values.\n');
  process.exit(1);
}

/** Cloudinary: either CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name> or the three separate values. */
function cloudinaryConfig() {
  let cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  let apiKey = process.env.CLOUDINARY_API_KEY;
  let apiSecret = process.env.CLOUDINARY_API_SECRET;
  const url = process.env.CLOUDINARY_URL;
  if (url && (!cloudName || !apiKey || !apiSecret)) {
    const m = /^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/.exec(url.trim());
    if (m) [, apiKey, apiSecret, cloudName] = m;
  }
  if (!cloudName || !apiKey || !apiSecret) return null;
  return { cloudName: cloudName.trim(), apiKey: apiKey.trim(), apiSecret: apiSecret.trim(), folder: (process.env.CLOUDINARY_FOLDER || 'upjansamvad').replace(/^\/+|\/+$/g, '') };
}

const bool = (v, d = false) => (v === undefined || v === '' ? d : ['1', 'true', 'yes'].includes(String(v).toLowerCase()));
const isProd = process.env.NODE_ENV === 'production';

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  isProd,
  PORT: Number(process.env.PORT) || 5050,
  MONGO_URI: process.env.MONGO_URI,
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  // Comma separated list of allowed frontend origins (CORS + CSRF origin check)
  CLIENT_URLS: (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean),
  // Public URL of the website, used in emails, QR codes, sitemap and share links
  SITE_URL: (process.env.SITE_URL || process.env.CLIENT_URL?.split(',')[0] || 'http://localhost:5173').replace(/\/$/, ''),
  COOKIE_SECURE: bool(process.env.COOKIE_SECURE, isProd),
  COOKIE_SAMESITE: process.env.COOKIE_SAMESITE || 'lax',
  SMTP_HOST: process.env.SMTP_HOST,
  SMTP_PORT: Number(process.env.SMTP_PORT) || 587,
  SMTP_SECURE: bool(process.env.SMTP_SECURE, false),
  SMTP_USER: process.env.SMTP_USER,
  SMTP_PASS: process.env.SMTP_PASS,
  MAIL_FROM: process.env.MAIL_FROM || 'UP Jansamvad News <no-reply@localhost>',
  ADMIN_NAME: process.env.ADMIN_NAME || 'Administrator',
  ADMIN_EMAIL: process.env.ADMIN_EMAIL,
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
  SERVE_FRONTEND: bool(process.env.SERVE_FRONTEND, false),
  FRONTEND_DIST: process.env.FRONTEND_DIST || '../frontend/dist',
  TRUST_PROXY: process.env.TRUST_PROXY || (isProd ? '1' : '0'),
  // Uploaded images and files go to Cloudinary when configured, otherwise into MongoDB (GridFS).
  CLOUDINARY: cloudinaryConfig(),
  // Set automatically on Vercel. Requests there are limited to about 4.5 MB and there is no always-on server.
  SERVERLESS: Boolean(process.env.VERCEL),
};
