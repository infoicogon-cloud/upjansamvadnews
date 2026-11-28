import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { env } from '../config/env.js';

export const COOKIE_NAME = 'upj_token';

export function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role, tv: user.tokenVersion || 0 }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

function maxAgeMs() {
  const m = /^(\d+)([smhd])$/.exec(env.JWT_EXPIRES_IN);
  if (!m) return 7 * 864e5;
  return Number(m[1]) * { s: 1e3, m: 6e4, h: 36e5, d: 864e5 }[m[2]];
}

export function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAMESITE,
    maxAge: maxAgeMs(),
    path: '/',
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, { httpOnly: true, secure: env.COOKIE_SECURE, sameSite: env.COOKIE_SAMESITE, path: '/' });
}

/** Returns [rawToken, sha256Hash]. Only the hash is stored in the DB. */
export function randomToken() {
  const raw = crypto.randomBytes(32).toString('hex');
  return [raw, hashToken(raw)];
}
export const hashToken = (raw) => crypto.createHash('sha256').update(String(raw)).digest('hex');
