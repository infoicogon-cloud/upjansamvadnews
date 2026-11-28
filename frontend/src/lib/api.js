import axios from 'axios';
import { currentLang } from '../i18n';

const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export const api = axios.create({ baseURL: `${API_URL}/api`, withCredentials: true, timeout: 30000 });

// Website content requests carry the edition (?lang=en) so the API returns English stories, polls and popups.
api.interceptors.request.use((config) => {
  if (currentLang() === 'en' && /^\/(public|polls)(\/|$)/.test(config.url || '')) config.params = { lang: 'en', ...(config.params || {}) };
  return config;
});

/** Human readable error message from an axios error. */
export const errMsg = (e, fallback = 'Something went wrong. Please try again.') =>
  e?.response?.data?.message || (e?.code === 'ECONNABORTED' ? 'The server took too long to respond.' : e?.message === 'Network Error' ? 'Cannot reach the server. Check your connection.' : fallback);

/** Resolves stored media paths (/api/media/..) against the API host when it is on another domain. */
export const mediaUrl = (u) => (!u ? '' : u.startsWith('/api/') ? `${API_URL}${u}` : u);
export const apiUrl = (p) => `${API_URL}/api${p}`;

/**
 * Resizes a photo in the browser before upload (max 1600px, JPEG), so phone photos stay well under the
 * hosting upload limit (about 4 MB on Vercel) and upload faster on mobile data.
 */
export async function shrinkImage(file, max = 1600, quality = 0.85) {
  if (!file?.type?.startsWith('image/') || file.type === 'image/gif') return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 1.5 * 1024 * 1024) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', quality));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
  } catch {
    return file;
  }
}

export const UPLOAD_LIMIT = 4 * 1024 * 1024;

export async function uploadImage(file, { kind, width } = {}) {
  const fd = new FormData();
  fd.append('image', await shrinkImage(file));
  const q = new URLSearchParams({ ...(kind ? { kind } : {}), ...(width ? { width } : {}) });
  const { data } = await api.post(`/uploads/image?${q}`, fd);
  return data.url;
}

export async function uploadDocument(file) {
  const fd = new FormData();
  fd.append('file', file);
  const { data } = await api.post('/uploads/document', fd);
  return data;
}
