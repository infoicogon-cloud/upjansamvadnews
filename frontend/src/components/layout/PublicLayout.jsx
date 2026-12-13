import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import Header from './Header';
import Footer from './Footer';
import BreakingTicker from './BreakingTicker';
import { LiveStrip } from '../live/LiveWidgets';
import PopupManager from './PopupManager';
import Analytics from './Analytics';
import { useSite } from '../../context/SiteContext';
import { useLang, stripLang } from '../../i18n';

export default function PublicLayout() {
  const { lang, t } = useLang();
  const { settings } = useSite();
  const loc = useLocation();
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  // Admin can switch the English edition off in Settings; its links then fall back to Hindi.
  if (lang === 'en' && settings.englishEdition === false) return <Navigate to={stripLang(loc.pathname) + loc.search} replace />;
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-[100] focus:bg-marigold focus:px-3 focus:py-2 focus:font-semibold">{t('मुख्य सामग्री पर जाएं', 'Skip to main content')}</a>
      <Header />
      <LiveStrip />
      <BreakingTicker />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <PopupManager />
      <Analytics />
    </div>
  );
}
