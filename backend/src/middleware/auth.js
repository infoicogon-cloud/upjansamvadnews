import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { COOKIE_NAME, clearAuthCookie } from '../utils/tokens.js';

function readToken(req) {
  const h = req.headers.authorization;
  if (h?.startsWith('Bearer ')) return h.slice(7);
  return req.cookies?.[COOKIE_NAME];
}

async function resolveUser(req) {
  const token = readToken(req);
  if (!token) return null;
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch {
    return null;
  }
  const user = await User.findById(payload.sub).select('+tokenVersion');
  if (!user || (user.tokenVersion || 0) !== (payload.tv || 0)) return null;
  return user;
}

/** Requires a logged-in, active account. */
export async function authenticate(req, res, next) {
  try {
    const user = await resolveUser(req);
    if (!user) return next(ApiError.unauthorized('Your session has expired. Please log in again.'));
    if (user.status !== 'active') {
      clearAuthCookie(res);
      return next(ApiError.forbidden(`Your account is ${user.status}. Please contact the administrator.`));
    }
    req.user = user;
    next();
  } catch (e) {
    next(e);
  }
}

/** Attaches req.user when a valid session exists; never fails. */
export async function optionalAuth(req, _res, next) {
  try {
    const user = await resolveUser(req);
    if (user && user.status === 'active') req.user = user;
  } catch {
    /* ignore */
  }
  next();
}

export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!roles.includes(req.user.role)) return next(ApiError.forbidden());
  next();
};

export const adminOnly = [authenticate, requireRole('admin')];
export const reporterOnly = [authenticate, requireRole('reporter')];
