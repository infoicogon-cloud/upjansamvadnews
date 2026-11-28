import { ApiError } from './ApiError.js';

/** Parse `data` with a zod schema; throws a 400 ApiError with readable messages. */
export function parse(schema, data) {
  const r = schema.safeParse(data);
  if (!r.success) {
    const issues = r.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    const first = issues[0];
    throw ApiError.badRequest(first ? `${first.field ? first.field + ': ' : ''}${first.message}` : 'Invalid input', issues);
  }
  return r.data;
}

export const escapeRegex = (s = '') => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function paginate(query, { defLimit = 20, maxLimit = 100 } = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || defLimit));
  return { page, limit, skip: (page - 1) * limit };
}

export const pageMeta = (total, page, limit) => ({ total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });

export function maskMobile(m) {
  if (!m) return m;
  const s = String(m);
  return s.length <= 4 ? '****' : s.slice(0, 2) + '*'.repeat(Math.max(0, s.length - 4)) + s.slice(-2);
}

export function maskEmail(e) {
  if (!e) return e;
  const [u, d] = String(e).split('@');
  return `${u.slice(0, 2)}${'*'.repeat(Math.max(1, u.length - 2))}@${d}`;
}
