import { useEffect, useState } from 'react';
import { api } from './api';

/**
 * Live data that refreshes on its own. Every component asking for the same URL shares one request and one copy of
 * the data (the header strip, the home sidebar and the full page all use the same weather/market/cricket data).
 * Refreshes pause while the tab is hidden.
 */
const store = new Map(); // url -> { data, error, at, promise, subs:Set }

function entry(url) {
  if (!store.has(url)) store.set(url, { data: null, error: null, at: 0, promise: null, subs: new Set() });
  return store.get(url);
}

function load(url) {
  const e = entry(url);
  if (e.promise) return e.promise;
  e.promise = api.get(url)
    .then((r) => { e.data = r.data; e.error = null; })
    .catch((err) => { e.error = err?.response?.data?.message || err.message || 'error'; })
    .finally(() => { e.at = Date.now(); e.promise = null; e.subs.forEach((fn) => fn()); });
  return e.promise;
}

export function useLive(url, refreshMs = 5 * 60 * 1000) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!url) return undefined;
    const e = entry(url);
    const rerender = () => tick((n) => n + 1);
    e.subs.add(rerender);
    if (!e.data || Date.now() - e.at > refreshMs / 2) load(url);
    const timer = setInterval(() => { if (document.visibilityState === 'visible') load(url); }, refreshMs);
    return () => { clearInterval(timer); e.subs.delete(rerender); };
  }, [url, refreshMs]);
  const e = url ? entry(url) : null;
  return { data: e?.data || null, error: e?.error || null, loading: Boolean(e && !e.data && !e.error) };
}

// The visitor's chosen weather city is remembered on this device
const CITY_KEY = 'weatherCity';
export const savedCity = () => { try { return localStorage.getItem(CITY_KEY) || ''; } catch { return ''; } };
export const saveCity = (c) => { try { localStorage.setItem(CITY_KEY, c); } catch { /* private mode */ } window.dispatchEvent(new Event('weathercity')); };
export function useWeatherCity(fallback) {
  const [city, setCity] = useState(savedCity() || fallback || '');
  useEffect(() => {
    const on = () => setCity(savedCity() || fallback || '');
    window.addEventListener('weathercity', on);
    return () => window.removeEventListener('weathercity', on);
  }, [fallback]);
  return [city, saveCity];
}
