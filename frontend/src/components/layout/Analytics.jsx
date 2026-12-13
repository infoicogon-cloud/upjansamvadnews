import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { useSite } from '../../context/SiteContext';
import { useAuth } from '../../context/AuthContext';

/**
 * Google Analytics 4 for the public website. The admin sets the Measurement ID in Settings → SEO; nothing is loaded
 * without one. This is a single-page app, so every route change is sent as a page view (the automatic first page view
 * is switched off to avoid counting it twice). Admin, reporter and account panels are not tracked: this component
 * only lives in the public layout.
 */
const GA_ID = /^G-[A-Z0-9]{4,20}$/;
let loaded = null;

function load(id) {
  if (loaded === id) return;
  window.dataLayer = window.dataLayer || [];
  // gtag must push the `arguments` object itself, as Google's snippet does
  // eslint-disable-next-line prefer-rest-params
  window.gtag = window.gtag || function gtag() { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', id, { send_page_view: false });
  if (!loaded) {
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    document.head.appendChild(s);
  }
  loaded = id;
}

export default function Analytics() {
  const { settings } = useSite();
  const { user, ready } = useAuth();
  const loc = useLocation();
  const id = GA_ID.test(settings.gaId || '') ? settings.gaId : null;
  const skip = settings.gaSkipStaff !== false && ['admin', 'reporter'].includes(user?.role);
  useEffect(() => {
    if (!id || !ready || skip) return undefined;
    load(id);
    // Wait a moment so the page has set its <title>
    const t = setTimeout(() => {
      window.gtag('event', 'page_view', {
        page_location: window.location.href,
        page_path: loc.pathname + loc.search,
        page_title: document.title,
        language: document.documentElement.lang || 'hi',
      });
    }, 400);
    return () => clearTimeout(t);
  }, [id, ready, skip, loc.pathname, loc.search]);
  return null;
}
