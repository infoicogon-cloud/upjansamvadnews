import { Link as RouterLink, useLocation } from 'react-router';
import { useLang, switchPath, LANGUAGES } from '../../i18n';
import { useSite } from '../../context/SiteContext';
import { cx } from '../ui';

/**
 * Edition switch shown in the top strip, like the "English | हिन्दी" links on Zee News.
 * Each label is written in its own language so a reader finds theirs without reading the other.
 */
export default function LanguageSwitch({ className, tone = 'dark' }) {
  const { lang } = useLang();
  const { settings } = useSite();
  const { pathname, search } = useLocation();
  if (settings.englishEdition === false) return null;
  return (
    <nav aria-label="Language / भाषा" className={cx('flex items-center rounded-full p-0.5 text-[0.82rem] font-semibold', tone === 'dark' ? 'bg-white/10' : 'bg-mist', className)}>
      {Object.entries(LANGUAGES).map(([code, { label }]) => {
        const active = code === lang;
        return (
          <RouterLink
            key={code}
            to={switchPath(pathname, search, code)}
            lang={code}
            hrefLang={code}
            aria-current={active ? 'true' : undefined}
            onClick={() => { try { localStorage.setItem('upj_lang', code); } catch { /* private mode */ } }}
            className={cx(
              'rounded-full px-2.5 py-0.5 leading-5 transition-colors',
              active ? 'bg-marigold text-ink' : tone === 'dark' ? 'text-white/80 hover:text-white' : 'text-ink-2 hover:text-ink',
            )}
          >
            {label}
          </RouterLink>
        );
      })}
    </nav>
  );
}
