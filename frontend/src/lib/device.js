/** Anonymous per-device key used to stop duplicate poll votes from the same browser. */
export function voterKey() {
  const k = 'upj_vk';
  let v = localStorage.getItem(k);
  if (!v) {
    v = (crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^\w-]/g, '');
    localStorage.setItem(k, v);
  }
  return v;
}

export const store = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
};
