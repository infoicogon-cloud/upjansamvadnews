import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

/** Removes keys that start with "$" or contain "." to block NoSQL operator injection. */
function clean(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(clean);
  for (const k of Object.keys(obj)) {
    if (k.startsWith('$') || k.includes('.')) delete obj[k];
    else obj[k] = clean(obj[k]);
  }
  return obj;
}
export function mongoSanitize(req, _res, next) {
  clean(req.body);
  clean(req.query);
  clean(req.params);
  next();
}

/** CSRF defence in depth: state-changing requests must come from an allowed origin (when the browser sends one). */
export function originCheck(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (!origin) return next();
  const self = `${req.protocol}://${req.get('host')}`;
  if (origin === self || env.CLIENT_URLS.includes(origin) || origin === env.SITE_URL) return next();
  return next(ApiError.forbidden('Request origin not allowed'));
}
