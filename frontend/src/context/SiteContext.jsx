import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { api } from '../lib/api';

const SiteCtx = createContext(null);

const FALLBACK = {
  siteName: 'UP Jansamvad News', siteNameHi: 'यूपी जनसंवाद न्यूज़', tagline: 'ख़बर आपकी, आवाज़ हमारी', logo: '/logo.png',
  social: {}, breakingTickerEnabled: true, commentsEnabled: true,
};

export function SiteProvider({ children }) {
  const [settings, setSettings] = useState(FALLBACK);
  const [categories, setCategories] = useState([]);
  const [ads, setAds] = useState([]);

  const load = useCallback(async () => {
    const [s, c, a] = await Promise.allSettled([api.get('/public/settings'), api.get('/public/categories'), api.get('/public/ads')]);
    if (s.status === 'fulfilled') setSettings({ ...FALLBACK, ...s.value.data });
    if (c.status === 'fulfilled') setCategories(c.value.data.items);
    if (a.status === 'fulfilled') setAds(a.value.data.items);
  }, []);

  useEffect(() => { load(); }, [load]);

  const value = useMemo(() => ({ settings, categories, ads, reload: load }), [settings, categories, ads, load]);
  return <SiteCtx.Provider value={value}>{children}</SiteCtx.Provider>;
}

export const useSite = () => useContext(SiteCtx);
