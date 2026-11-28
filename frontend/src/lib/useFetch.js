import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errMsg } from './api';
import { currentLang } from '../i18n';

/*
 * Website data (/public/*) is kept in memory for a short time, and identical requests made at the same
 * moment share one network call. Moving between pages, or going back, then shows content instantly.
 * Panel data (admin, reporter, account) is always fetched fresh.
 */
const TTL = 30_000;
const cache = new Map(); // key -> { data, time, promise }
const cacheable = (url) => /^\/public\//.test(url);

function load(url, params) {
  const key = `${currentLang()}|${url}|${JSON.stringify(params || {})}`;
  const hit = cache.get(key);
  if (cacheable(url) && hit) {
    if (hit.data !== undefined && Date.now() - hit.time < TTL) return Promise.resolve(hit.data);
    if (hit.promise) return hit.promise;
  }
  const promise = api.get(url, { params }).then((res) => {
    if (cacheable(url)) cache.set(key, { data: res.data, time: Date.now() });
    return res.data;
  });
  if (cacheable(url)) {
    cache.set(key, { ...hit, promise });
    promise.catch(() => cache.delete(key));
  }
  return promise;
}

/** Forget cached website data. Runs automatically after any change (publish, vote, comment, settings…). */
export const clearFetchCache = () => cache.clear();
api.interceptors.response.use((res) => {
  if (res.config?.method && res.config.method !== 'get' && !/\/view$/.test(res.config.url || '')) cache.clear();
  return res;
});

/** Small data hook: const { data, loading, error, reload, setData } = useFetch('/path', { params }) */
export function useFetch(url, { params, enabled = true } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(url && enabled));
  const [error, setError] = useState(null);
  const key = JSON.stringify(params || {});
  const seq = useRef(0);

  const run = useCallback(async ({ fresh = false } = {}) => {
    if (!url || !enabled) return;
    const id = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      if (fresh) cache.clear();
      const result = await load(url, JSON.parse(key));
      if (id === seq.current) setData(result);
    } catch (e) {
      if (id === seq.current) setError({ message: errMsg(e), status: e?.response?.status });
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [url, key, enabled]);

  useEffect(() => { run(); }, [run]);
  const reload = useCallback(() => run({ fresh: true }), [run]);
  return { data, loading, error, reload, setData };
}
