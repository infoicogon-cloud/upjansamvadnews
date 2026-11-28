/**
 * Two small speed layers for public data:
 *  - memo(): in-memory cache per server instance, with concurrent requests sharing one database call.
 *  - cdn(): Cache-Control headers so Vercel's CDN (or any proxy) serves repeat visits without touching the server.
 * Any admin/reporter change clears the in-memory cache (see app.js), so edits show up immediately on this instance.
 */
const store = new Map();

export async function memo(key, ttlMs, fn) {
  const hit = store.get(key);
  const now = Date.now();
  if (hit && hit.expires > now) return hit.value ?? hit.promise;
  const promise = Promise.resolve().then(fn);
  store.set(key, { promise, expires: now + ttlMs });
  try {
    const value = await promise;
    store.set(key, { value, expires: now + ttlMs });
    return value;
  } catch (e) {
    store.delete(key);
    throw e;
  }
}

export const clearMemo = () => store.clear();

/** CDN cache for `seconds`, then serve stale for up to `staleSeconds` while refreshing in the background. */
export const cdn = (seconds, staleSeconds = seconds * 10) => (_req, res, next) => {
  res.set('Cache-Control', `public, max-age=0, s-maxage=${seconds}, stale-while-revalidate=${staleSeconds}`);
  next();
};
