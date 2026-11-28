/**
 * Two editions, the way Zee News and Aaj Tak/India Today do it:
 *   Hindi edition   →  /            /news/:slug   /category/:slug ...
 *   English edition →  /en          /en/news/:slug /en/category/:slug ...
 * The URL decides the language, so every page has one stable, shareable, indexable address.
 * Interface text switches with the edition; each story belongs to the edition it was written for.
 */
import { useCallback, useMemo } from 'react';
import { Link as RouterLink, NavLink as RouterNavLink, useLocation, useNavigate } from 'react-router';

export const LANGUAGES = { hi: { label: 'हिन्दी', locale: 'hi-IN' }, en: { label: 'English', locale: 'en-IN' } };

const EN_PATH = /^\/en(?=\/|$)/;
const SHARED = /^\/(admin|reporter|account|api)(\/|$)/; // panels are the same for both editions

export const langFromPath = (p = '') => (EN_PATH.test(p) ? 'en' : 'hi');
/** Language of the page being shown right now (usable outside React, e.g. in API calls). */
export const currentLang = () => (typeof window === 'undefined' ? 'hi' : langFromPath(window.location.pathname));
export const stripLang = (p) => p.replace(EN_PATH, '') || '/';

/** "/latest" → "/en/latest" in the English edition. Panel and external links are left alone. */
export function localize(to, lang) {
  if (lang !== 'en' || typeof to !== 'string' || !to.startsWith('/') || SHARED.test(to) || EN_PATH.test(to)) return to;
  return to === '/' ? '/en' : `/en${to}`;
}

/** Address of the current page in the other edition. A story lives in one edition, so it goes to that edition's home page. */
export function switchPath(pathname, search, target) {
  const base = stripLang(pathname);
  if (/^\/news\//.test(base)) return target === 'en' ? '/en' : '/';
  return `${target === 'en' ? localize(base, 'en') : base}${search || ''}`;
}

export const articlePath = (a) => `${a?.language === 'en' ? '/en' : ''}/news/${a?.slug}`;

export function useLang() {
  const { pathname } = useLocation();
  const lang = langFromPath(pathname);
  return useMemo(() => ({
    lang,
    isEn: lang === 'en',
    locale: LANGUAGES[lang].locale,
    /** t('हिंदी पाठ', 'English text') */
    t: (hi, en) => (lang === 'en' ? en : hi),
    path: (to) => localize(to, lang),
  }), [lang]);
}

export function Link({ to, ...rest }) {
  const { path } = useLang();
  return <RouterLink to={path(to)} {...rest} />;
}

export function NavLink({ to, ...rest }) {
  const { path } = useLang();
  return <RouterNavLink to={path(to)} {...rest} />;
}

export function useLangNavigate() {
  const nav = useNavigate();
  const { path } = useLang();
  return useCallback((to, opts) => nav(typeof to === 'string' ? path(to) : to, opts), [nav, path]);
}

/** Category label for the edition (English name falls back to Hindi). */
export const catName = (c, lang) => (!c ? '' : lang === 'en' ? c.nameEn || c.name : c.name);
export const catDesc = (c, lang) => (!c ? '' : lang === 'en' ? c.descriptionEn || '' : c.description || '');

/** Small HI / EN marker before a headline in panel lists. */
export function LangTag({ a }) {
  const en = a?.language === 'en';
  return <span title={en ? 'English story' : 'Hindi story'} className={`mr-1.5 inline-block rounded px-1 align-[2px] text-[0.62rem] font-bold leading-4 ${en ? 'bg-sky-100 text-sky-800' : 'bg-orange-100 text-orange-800'}`}>{en ? 'EN' : 'HI'}</span>;
}
