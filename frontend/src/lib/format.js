import { currentLang } from '../i18n';

const hiDate = new Intl.DateTimeFormat('hi-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
const hiDateTime = new Intl.DateTimeFormat('hi-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const hiTime = new Intl.DateTimeFormat('hi-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const hiToday = new Intl.DateTimeFormat('hi-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
const enLongDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
const enLongDateTime = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const enTime = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const enToday = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
const enDT = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const enD = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

const ok = (d) => d && !Number.isNaN(new Date(d).getTime());
const en = () => currentLang() === 'en';

// Website dates follow the edition being viewed (Hindi on /, English on /en).
export const fmtDate = (d) => (ok(d) ? (en() ? enLongDate : hiDate).format(new Date(d)) : '');
export const fmtDateTime = (d) => (ok(d) ? (en() ? enLongDateTime : hiDateTime).format(new Date(d)) : '');
export const fmtTime = (d) => (ok(d) ? (en() ? enTime : hiTime).format(new Date(d)) : '');
export const todayHi = () => (en() ? enToday : hiToday).format(new Date());
// Panels always use these compact English dates.
export const enDateTime = (d) => (ok(d) ? enDT.format(new Date(d)) : '—');
export const enDate = (d) => (ok(d) ? enD.format(new Date(d)) : '—');

export function timeAgo(d) {
  if (!ok(d)) return '';
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  const E = en();
  if (s < 60) return E ? 'Just now' : 'अभी';
  const m = Math.floor(s / 60);
  if (m < 60) return E ? `${m} min ago` : `${m} मिनट पहले`;
  const h = Math.floor(m / 60);
  if (h < 24) return E ? `${h} hr${h > 1 ? 's' : ''} ago` : `${h} घंटे पहले`;
  const days = Math.floor(h / 24);
  if (days < 7) return E ? `${days} day${days > 1 ? 's' : ''} ago` : `${days} दिन पहले`;
  return fmtDate(d);
}

/** Value for <input type="datetime-local"> in local time. */
export function toLocalInput(d) {
  if (!ok(d)) return '';
  const x = new Date(d);
  const pad = (n) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}T${pad(x.getHours())}:${pad(x.getMinutes())}`;
}
export const toDateInput = (d) => (ok(d) ? toLocalInput(d).slice(0, 10) : '');

export const num = (n) => new Intl.NumberFormat('en-IN').format(n || 0);

/** YouTube video id from any common link form (watch, youtu.be, shorts, live, embed); ignores invisible copy-paste characters */
export function youtubeId(url) {
  const clean = String(url || '').replace(/[\u200B-\u200F\u2060\uFEFF\s]/g, '');
  return /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(clean)?.[1] || null;
}

export function youtubeEmbed(url) {
  const id = youtubeId(url);
  return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}
