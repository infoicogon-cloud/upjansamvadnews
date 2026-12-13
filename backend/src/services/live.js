import { LiveCache } from '../models/misc.js';
import { getSettings } from '../models/Settings.js';
import { memo } from '../utils/cache.js';
import { WEATHER_CITIES, findCity } from '../utils/cities.js';

/**
 * Live widgets: weather (Open-Meteo), Sensex/Nifty + gold/silver (Yahoo Finance public chart data) and cricket
 * (CricketData.org, needs the admin's API key). Results are cached in MongoDB so every server instance shares them:
 * outside services are called at most once per refresh period, whatever the traffic. If a refresh fails the last good
 * data is served (marked stale) instead of an error.
 */

// Generic client name only: no site or visitor details are sent to outside services
const UA = 'Mozilla/5.0 (compatible; NewsWidgets/1.0)';

async function fetchJson(url, { timeout = 8000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Data from the shared cache when it is younger than ttlMs; otherwise refreshed (falls back to stale data on failure). */
async function cached(key, ttlMs, fetcher) {
  // A short in-memory layer keeps repeated page views from hitting the database
  return memo(`live:${key}`, Math.min(ttlMs, 60 * 1000), async () => {
    const hit = await LiveCache.findById(key).lean();
    if (hit && Date.now() - new Date(hit.fetchedAt).getTime() < ttlMs) return { ...hit.data, fetchedAt: hit.fetchedAt };
    try {
      const data = await fetcher();
      const fetchedAt = new Date();
      await LiveCache.updateOne({ _id: key }, { $set: { data, fetchedAt } }, { upsert: true });
      return { ...data, fetchedAt };
    } catch (e) {
      console.warn(`[live] ${key} refresh failed: ${e.message}`);
      if (hit) return { ...hit.data, fetchedAt: hit.fetchedAt, stale: true };
      throw e;
    }
  });
}

// ------------------------------------------------------------------------------------------------ weather
export async function weather(cityName) {
  const settings = await getSettings();
  const city = findCity(cityName) || findCity(settings.live?.weatherCity) || WEATHER_CITIES[0];
  const data = await cached(`weather:${city.name}`, 15 * 60 * 1000, async () => {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}`
      + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day'
      + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&forecast_days=5&timezone=Asia%2FKolkata';
    const d = await fetchJson(url);
    return {
      current: {
        temp: d.current?.temperature_2m, feels: d.current?.apparent_temperature, humidity: d.current?.relative_humidity_2m,
        wind: d.current?.wind_speed_10m, code: d.current?.weather_code, isDay: d.current?.is_day === 1, time: d.current?.time,
      },
      daily: (d.daily?.time || []).map((date, i) => ({
        date, code: d.daily.weather_code[i], max: d.daily.temperature_2m_max[i], min: d.daily.temperature_2m_min[i],
        rain: d.daily.precipitation_probability_max?.[i], sunrise: d.daily.sunrise?.[i], sunset: d.daily.sunset?.[i],
      })),
    };
  });
  return { city: { name: city.name, hi: city.hi }, ...data };
}

export const weatherCities = () => WEATHER_CITIES.map(({ name, hi }) => ({ name, hi }));

// ------------------------------------------------------------------------------------------------ market
async function yahoo(symbol, { points = false } = {}) {
  const d = await fetchJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=5m`);
  const r = d?.chart?.result?.[0];
  const m = r?.meta;
  if (!m || typeof m.regularMarketPrice !== 'number') throw new Error(`no price for ${symbol}`);
  const prev = m.chartPreviousClose ?? m.previousClose;
  const out = {
    price: m.regularMarketPrice,
    prevClose: prev,
    change: prev ? m.regularMarketPrice - prev : null,
    changePct: prev ? ((m.regularMarketPrice - prev) / prev) * 100 : null,
    time: m.regularMarketTime ? new Date(m.regularMarketTime * 1000) : null,
    currency: m.currency,
  };
  if (points) {
    const closes = r.indicators?.quote?.[0]?.close || [];
    out.points = (r.timestamp || []).map((t, i) => [t * 1000, closes[i]]).filter(([, v]) => typeof v === 'number');
  }
  return out;
}

const round = (n, step = 1) => (typeof n === 'number' ? Math.round(n / step) * step : null);
const OZ = 31.1035; // grams in a troy ounce

export async function market() {
  const settings = await getSettings();
  const live = settings.live || {};
  const data = await cached('market', 5 * 60 * 1000, async () => {
    const [sensex, nifty, gold, silver, usdinr] = await Promise.all([
      yahoo('^BSESN', { points: true }), yahoo('^NSEI', { points: true }),
      yahoo('GC=F').catch(() => null), yahoo('SI=F').catch(() => null), yahoo('INR=X').catch(() => null),
    ]);
    return { sensex, nifty, intl: { gold, silver, usdinr } };
  });
  // Indian rate ≈ international price in ₹ + import duty & GST (admin-set %). An admin-entered rate replaces it.
  const premium = 1 + (Number(live.metalPremiumPct ?? 9) || 0) / 100;
  const { gold, silver, usdinr } = data.intl || {};
  const fx = usdinr?.price;
  const gold24 = live.goldManual ? Number(live.goldManual) : (gold && fx ? round((gold.price * fx / OZ) * 10 * premium, 10) : null);
  const silverKg = live.silverManual ? Number(live.silverManual) : (silver && fx ? round((silver.price * fx / OZ) * 1000 * premium, 10) : null);
  const metalChange = (q) => (q?.changePct != null ? q.changePct : null);
  return {
    sensex: data.sensex, nifty: data.nifty,
    metals: {
      gold24, gold22: gold24 ? round(gold24 * (22 / 24), 10) : null, silverKg,
      goldChangePct: live.goldManual ? null : metalChange(gold), silverChangePct: live.silverManual ? null : metalChange(silver),
      manual: Boolean(live.goldManual || live.silverManual),
      manualUpdatedAt: live.metalManualUpdatedAt || null,
      premiumPct: Number(live.metalPremiumPct ?? 9) || 0,
    },
    fetchedAt: data.fetchedAt, stale: data.stale,
  };
}

// ------------------------------------------------------------------------------------------------ cricket
export async function cricket() {
  const settings = await getSettings();
  const key = settings.live?.cricketApiKey;
  if (!key) return { enabled: false, matches: [] };
  const ttl = Math.max(5, Number(settings.live?.cricketRefreshMinutes) || 15) * 60 * 1000;
  const data = await cached('cricket', ttl, async () => {
    const d = await fetchJson(`https://api.cricapi.com/v1/currentMatches?apikey=${encodeURIComponent(key)}&offset=0`);
    if (d?.status !== 'success') throw new Error(d?.reason || d?.status || 'cricket API error');
    const matches = (d.data || []).map((m) => ({
      id: m.id, name: m.name, type: m.matchType, status: m.status, venue: m.venue, date: m.dateTimeGMT || m.date,
      started: Boolean(m.matchStarted), ended: Boolean(m.matchEnded),
      teams: (m.teamInfo?.length ? m.teamInfo : (m.teams || []).map((n) => ({ name: n }))).map((t) => ({ name: t.name, short: t.shortname, img: t.img })),
      score: (m.score || []).map((s) => ({ inning: s.inning, r: s.r, w: s.w, o: s.o })),
    }));
    // Live first, then upcoming, then finished; newest first inside each group
    const rank = (m) => (m.started && !m.ended ? 0 : !m.started ? 1 : 2);
    matches.sort((a, b) => rank(a) - rank(b) || new Date(b.date) - new Date(a.date));
    return { matches: matches.slice(0, 20), hitsToday: d.info?.hitsToday, hitsLimit: d.info?.hitsLimit };
  });
  return { enabled: true, ...data };
}
