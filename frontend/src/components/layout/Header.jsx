import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { Link, NavLink, useLang, useLangNavigate, catName } from '../../i18n';
import LanguageSwitch from './LanguageSwitch';
import { Search, Menu, X, House, UserRound, ChevronDown, LogOut, LayoutDashboard, KeyRound } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { useAuth, homeFor } from '../../context/AuthContext';
import { todayHi } from '../../lib/format';
import NotificationBell from './NotificationBell';
import SocialLinks from './SocialLinks';
import TotalViews from './TotalViews';
import { cx } from '../ui';

function SearchBox({ className, onDone, autoFocus }) {
  const [q, setQ] = useState('');
  const nav = useLangNavigate();
  const { t } = useLang();
  return (
    <form role="search" className={cx('relative', className)} onSubmit={(e) => { e.preventDefault(); if (q.trim()) { nav(`/search?q=${encodeURIComponent(q.trim())}`); onDone?.(); } }}>
      <label htmlFor="site-search" className="sr-only">{t('ख़बर खोजें', 'Search news')}</label>
      <input id="site-search" autoFocus={autoFocus} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('ख़बर, ज़िला या विषय खोजें', 'Search news, districts or topics')} className="input h-10 rounded-full border-zinc-300 pl-4 pr-11" />
      <button type="submit" aria-label="Search" className="absolute right-1 top-1 flex size-8 items-center justify-center rounded-full bg-brand text-white hover:bg-brand-700"><Search className="size-4" /></button>
    </form>
  );
}

function AccountMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const nav = useLangNavigate();
  const { t } = useLang();
  if (!user) {
    return (
      <Link to="/login" className="flex items-center gap-1.5 rounded-full border border-zinc-300 px-3 py-1.5 text-sm font-semibold hover:border-ink">
        <UserRound className="size-4" /> {t('लॉग इन', 'Log in')}
      </Link>
    );
  }
  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex items-center gap-1.5 rounded-full border border-zinc-300 py-1 pl-1 pr-2.5 text-sm font-semibold hover:border-ink">
        <span className="flex size-7 items-center justify-center rounded-full bg-ink font-display text-white">{user.name.charAt(0).toUpperCase()}</span>
        <span className="hidden max-w-28 truncate sm:inline">{user.name.split(' ')[0]}</span>
        <ChevronDown className="size-4" />
      </button>
      {open && (
        <div className="absolute right-0 z-[60] mt-2 w-52 overflow-hidden rounded-lg border border-line bg-white py-1 shadow-xl">
          <Link to={homeFor(user)} onClick={() => setOpen(false)} className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-mist"><LayoutDashboard className="size-4" />{user.role === 'admin' ? 'Admin panel' : user.role === 'reporter' ? t('रिपोर्टर पैनल', 'Reporter panel') : t('मेरा खाता', 'My account')}</Link>
          <Link to={{ admin: '/admin/profile', reporter: '/reporter/profile' }[user.role] || '/account/profile'} onClick={() => setOpen(false)} className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-mist"><KeyRound className="size-4" />{t('प्रोफ़ाइल व पासवर्ड', 'Profile & password')}</Link>
          <button type="button" onClick={async () => { await logout(); setOpen(false); nav('/'); }} className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm hover:bg-mist"><LogOut className="size-4" />{t('लॉग आउट', 'Log out')}</button>
        </div>
      )}
    </div>
  );
}

// Live widget pages (weather, cricket, market, rashifal)
const LIVE_LINKS = (t) => [
  ['/cricket', t('लाइव क्रिकेट स्कोर', 'Live cricket score')], ['/market', t('शेयर बाज़ार, सोना-चांदी', 'Market, gold & silver')],
  ['/weather', t('मौसम', 'Weather')], ['/rashifal', t('आज का राशिफल', "Today's horoscope")],
];

export default function Header() {
  const { settings, categories } = useSite();
  const [drawer, setDrawer] = useState(false);
  const [mobileSearch, setMobileSearch] = useState(false);
  const loc = useLocation();
  const { lang, t } = useLang();
  useEffect(() => { setDrawer(false); setMobileSearch(false); }, [loc.pathname, loc.search]);
  const menu = categories.filter((c) => c.showInMenu);

  return (
    <header>
      {/* Utility strip */}
      <div className="bg-ink text-[0.82rem] text-white/80">
        <div className="mx-auto flex h-9 max-w-7xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-3">
            <LanguageSwitch className="shrink-0" />
            <p className="hidden truncate sm:block">{todayHi()}</p>
            <TotalViews className="hidden border-l border-white/20 pl-3 text-white/85 lg:inline-flex" />
          </div>
          <div className="flex items-center gap-3">
            {settings.advertiseEnabled && <Link to="/advertise" className="font-semibold text-marigold hover:underline">{t('विज्ञापन दें', 'Advertise')}</Link>}
            <Link to="/reporter-register" className="hidden font-semibold text-marigold hover:underline sm:inline">{t('रिपोर्टर बनें', 'Become a reporter')}</Link>
            <Link to="/polls" className="hidden hover:text-white md:inline">{t('पोल', 'Polls')}</Link>
            <Link to="/events" className="hidden hover:text-white md:inline">{t('सूचनाएं', 'Notices')}</Link>
            <SocialLinks itemClass="text-white/75 hover:text-white hover:bg-white/10" iconClass="size-[15px]" />
          </div>
        </div>
      </div>

      {/* Masthead */}
      <div className="bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-2">
            <button type="button" className="rounded p-1.5 hover:bg-mist lg:hidden" onClick={() => setDrawer(true)} aria-label={t('मेनू खोलें', 'Open menu')}><Menu className="size-6" /></button>
            <Link to="/" aria-label={`${settings.siteName} - ${t('होम', 'Home')}`} className="block">
              <img src={settings.logo || '/logo.png'} alt={settings.siteName} className="h-12 w-auto bg-transparent sm:h-[68px]" width="176" height="68" />
            </Link>
          </div>
          <div className="hidden flex-1 justify-center px-6 md:flex"><SearchBox className="w-full max-w-md" /></div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button type="button" className="rounded-full p-2 hover:bg-mist md:hidden" onClick={() => setMobileSearch((s) => !s)} aria-label="Search"><Search className="size-[22px]" /></button>
            <NotificationBell />
            <AccountMenu />
          </div>
        </div>
        {mobileSearch && <div className="px-4 pb-3 md:hidden"><SearchBox autoFocus /></div>}
      </div>

      {/* Category navigation */}
      <nav className="sticky top-0 z-40 border-b-[3px] border-marigold bg-brand text-white shadow-sm" aria-label={t('श्रेणियां', 'Sections')}>
        <div className="mx-auto flex max-w-7xl items-stretch px-2 sm:px-4">
          <NavLink to="/" end aria-label={t('होम', 'Home')} className={({ isActive }) => cx('flex items-center px-3 hover:bg-brand-700', isActive && 'bg-brand-700')}><House className="size-5" /></NavLink>
          <ul className="no-scrollbar flex flex-1 items-stretch overflow-x-auto lg:overflow-visible">
            <li><NavLink to="/latest" className={({ isActive }) => cx('flex h-full items-center whitespace-nowrap px-3 py-2.5 font-display text-[1.12rem] font-semibold hover:bg-brand-700', isActive && 'bg-brand-700 text-marigold')}>{t('ताज़ा', 'Latest')}</NavLink></li>
            {menu.map((c) => (
              <li key={c._id} className="group relative">
                <NavLink to={`/category/${c.slug}`} className={({ isActive }) => cx('flex h-full items-center gap-0.5 whitespace-nowrap px-3 py-2.5 font-display text-[1.12rem] font-semibold hover:bg-brand-700', isActive && 'bg-brand-700 text-marigold')}>
                  {catName(c, lang)}{c.children?.length > 0 && <ChevronDown className="hidden size-4 opacity-70 lg:block" />}
                </NavLink>
                {c.children?.length > 0 && (
                  <ul className="invisible absolute left-0 top-full z-50 min-w-44 border-t-[3px] border-marigold bg-white py-1 text-ink opacity-0 shadow-xl transition group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 max-lg:hidden">
                    {c.children.map((ch) => <li key={ch._id}><Link to={`/category/${ch.slug}`} className="block px-4 py-2 font-display text-[1.05rem] font-semibold hover:bg-mist hover:text-brand">{catName(ch, lang)}</Link></li>)}
                  </ul>
                )}
              </li>
            ))}
            <li><NavLink to="/districts" className={({ isActive }) => cx('flex h-full items-center whitespace-nowrap px-3 py-2.5 font-display text-[1.12rem] font-semibold hover:bg-brand-700', isActive && 'bg-brand-700 text-marigold')}>{t('ज़िले', 'Districts')}</NavLink></li>
            <li><NavLink to="/rashifal" className={({ isActive }) => cx('flex h-full items-center whitespace-nowrap px-3 py-2.5 font-display text-[1.12rem] font-semibold hover:bg-brand-700', isActive && 'bg-brand-700 text-marigold')}>{t('राशिफल', 'Horoscope')}</NavLink></li>
            <li className="group relative">
              <span tabIndex={0} className="flex h-full cursor-default items-center gap-0.5 whitespace-nowrap px-3 py-2.5 font-display text-[1.12rem] font-semibold hover:bg-brand-700 max-lg:hidden">
                <span className="live-dot mr-1 bg-marigold" />{t('लाइव', 'Live')}<ChevronDown className="size-4 opacity-70" />
              </span>
              <ul className="invisible absolute right-0 top-full z-50 min-w-48 border-t-[3px] border-marigold bg-white py-1 text-ink opacity-0 shadow-xl transition group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 max-lg:hidden">
                {LIVE_LINKS(t).map(([to, l]) => <li key={to}><Link to={to} className="block px-4 py-2 font-display text-[1.05rem] font-semibold hover:bg-mist hover:text-brand">{l}</Link></li>)}
              </ul>
            </li>
            {LIVE_LINKS(t).filter(([to]) => to !== '/rashifal').map(([to, l]) => <li key={to} className="lg:hidden"><NavLink to={to} className={({ isActive }) => cx('flex h-full items-center whitespace-nowrap px-3 py-2.5 font-display text-[1.12rem] font-semibold hover:bg-brand-700', isActive && 'bg-brand-700 text-marigold')}>{l}</NavLink></li>)}
          </ul>
        </div>
      </nav>

      {/* Mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-[70] bg-black/50 lg:hidden" onMouseDown={(e) => e.target === e.currentTarget && setDrawer(false)}>
          <div className="h-full w-[82vw] max-w-sm overflow-y-auto bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b-[3px] border-marigold bg-brand px-4 py-3">
              <img src="/logo.png" alt="" className="h-10 bg-transparent" />
              <button type="button" onClick={() => setDrawer(false)} aria-label="Close menu" className="rounded p-1 text-white hover:bg-white/10"><X className="size-6" /></button>
            </div>
            <div className="border-b border-line px-5 py-3"><LanguageSwitch tone="light" className="w-fit text-[0.95rem]" /></div>
            <ul className="py-2">
              {[['/', t('होम', 'Home')], ['/latest', t('ताज़ा ख़बरें', 'Latest news')], ['/breaking', t('ब्रेकिंग न्यूज़', 'Breaking news')]].map(([to, l]) => <li key={to}><Link to={to} className="block px-5 py-2.5 font-display text-xl font-semibold hover:bg-mist">{l}</Link></li>)}
              {menu.map((c) => (
                <li key={c._id}>
                  <Link to={`/category/${c.slug}`} className="block px-5 py-2.5 font-display text-xl font-semibold hover:bg-mist">{catName(c, lang)}</Link>
                  {c.children?.map((ch) => <Link key={ch._id} to={`/category/${ch.slug}`} className="block py-1.5 pl-9 pr-5 text-[0.98rem] text-ink-2 hover:bg-mist">{catName(ch, lang)}</Link>)}
                </li>
              ))}
              {LIVE_LINKS(t).map(([to, l]) => <li key={to}><Link to={to} className="block px-5 py-2.5 font-display text-xl font-semibold hover:bg-mist">{l}</Link></li>)}
              {[['/districts', t('ज़िलेवार ख़बरें', 'District news')], ['/polls', t('पोल', 'Polls')], ['/events', t('सूचनाएं व कार्यक्रम', 'Notices & events')], ['/reporter-register', t('रिपोर्टर बनें', 'Become a reporter')], ['/about', t('हमारे बारे में', 'About us')], ['/contact', t('संपर्क करें', 'Contact us')]].map(([to, l]) => <li key={to}><Link to={to} className="block px-5 py-2.5 font-display text-xl font-semibold hover:bg-mist">{l}</Link></li>)}
            </ul>
            <div className="border-t border-line px-5 py-4"><SocialLinks itemClass="text-ink hover:bg-mist" iconClass="size-5" /></div>
          </div>
        </div>
      )}
    </header>
  );
}
