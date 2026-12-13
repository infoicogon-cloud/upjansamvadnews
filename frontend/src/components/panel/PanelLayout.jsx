import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { Menu, X, LogOut, ExternalLink } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import NotificationBell from '../layout/NotificationBell';
import SiteLogo from '../layout/SiteLogo';
import { Avatar, cx } from '../ui';

/** Shared dashboard shell for the admin, reporter and user panels. `menu` = [{ section?, to, label, icon, end, badge }] */
export default function PanelLayout({ menu, title, accent = 'brand' }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const nav = useNavigate();
  useEffect(() => setOpen(false), [loc.pathname]);

  // NavLink ignores the query string, so "/admin/reporters" and "/admin/reporters?status=pending" would both light up.
  // An item is active when its path matches and, if it has a query, every query value matches too.
  // A plain item yields to a sibling whose query matches the current page.
  const current = new URLSearchParams(loc.search);
  const queryMatches = (q) => [...new URLSearchParams(q)].every(([k, v]) => current.get(k) === v);
  const isActive = (m) => {
    const [path, query] = m.to.split('?');
    const pathOk = m.end || query ? loc.pathname === path : loc.pathname === path || loc.pathname.startsWith(`${path}/`);
    if (!pathOk) return false;
    if (query) return queryMatches(query);
    return !menu.some((o) => o !== m && o.to?.startsWith(`${path}?`) && queryMatches(o.to.split('?')[1]));
  };

  const profilePath = { admin: '/admin/profile', reporter: '/reporter/profile' }[user?.role] || '/account/profile';
  const roleLabel = user?.role === 'admin' ? 'Administrator' : user?.role === 'reporter' ? (user?.reporter?.designation || 'Reporter') : 'Reader';
  const Side = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
        <Link to="/" className="block"><SiteLogo alt="Home" className="h-14 w-auto rounded" /></Link>
      </div>
      {/* Signed-in user: photo + name, opens their profile */}
      <Link to={profilePath} aria-current={loc.pathname === profilePath ? 'page' : undefined} title="My profile & password"
        className={cx('mx-3 mt-3 flex items-center gap-3 rounded-lg p-2.5 transition-colors', loc.pathname === profilePath ? 'bg-brand' : 'bg-white/5 hover:bg-white/10')}>
        <Avatar src={user?.reporter?.photo || user?.avatar} name={user?.name} size="size-12" className="ring-2 ring-marigold/80" fallbackClass="bg-marigold text-ink text-lg" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-white">{user?.name}</span>
          <span className="block truncate text-xs text-white/60">{roleLabel}</span>
          <span className="block truncate text-[0.7rem] text-white/45">{user?.reporter?.reporterId || user?.email}</span>
        </span>
      </Link>
      <p className="px-4 pt-4 text-xs font-semibold text-white/50">{title}</p>
      <nav className="flex-1 overflow-y-auto px-2 py-2" aria-label={title}>
        {menu.map((m, i) =>
          m.section ? (
            <p key={`s-${i}`} className="mt-4 px-3 pb-1 text-[0.7rem] font-semibold text-white/40">{m.section}</p>
          ) : (
            <Link key={m.to} to={m.to} aria-current={isActive(m) ? 'page' : undefined}
              className={cx('mb-0.5 flex items-center gap-3 rounded-md px-3 py-2 text-[0.93rem] font-medium transition-colors', isActive(m) ? 'bg-brand text-white' : 'text-white/75 hover:bg-white/8 hover:text-white')}>
              {m.icon && <m.icon className="size-[18px] shrink-0" />}
              <span className="flex-1 truncate">{m.label}</span>
              {m.badge > 0 && <span className="rounded-full bg-marigold px-1.5 text-xs font-bold text-ink">{m.badge}</span>}
            </Link>
          ),
        )}
      </nav>
      <div className="border-t border-white/10 p-2">
        <button type="button" onClick={async () => { await logout(); nav('/login'); }} className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-[0.93rem] font-medium text-white/75 hover:bg-white/10 hover:text-white">
          <LogOut className="size-[18px]" />{user?.role === 'reporter' ? 'लॉग आउट / Log out' : 'Log out'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-mist">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 bg-ink lg:block">{Side}</aside>
      {open && (
        <div className="fixed inset-0 z-50 bg-black/50 lg:hidden" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <aside className="h-full w-64 bg-ink">{Side}</aside>
        </div>
      )}
      <div className="lg:pl-64">
        <header className={cx('sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-white px-4', accent === 'brand' && 'border-t-[3px] border-t-brand')}>
          <div className="flex items-center gap-2">
            <button type="button" className="rounded p-1.5 hover:bg-mist lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="size-6" /></button>
            <span className="font-display text-lg font-semibold">{title}</span>
          </div>
          <div className="flex items-center gap-1">
            <a href="/" target="_blank" rel="noopener" className="hidden items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold hover:bg-mist sm:flex"><ExternalLink className="size-4" />View website</a>
            <NotificationBell />
          </div>
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6"><Outlet /></main>
      </div>
      {open && <button type="button" className="sr-only" onClick={() => setOpen(false)}><X /></button>}
    </div>
  );
}

export function PageHeader({ title, description, actions, back }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        {back && <Link to={back.to} className="mb-1 inline-block text-sm font-semibold text-muted hover:text-brand">← {back.label}</Link>}
        <h1 className="font-display text-[1.9rem] font-bold leading-tight">{title}</h1>
        {description && <p className="mt-0.5 text-[0.95rem] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, actions, children, className, pad = true }) {
  return (
    <section className={cx('rounded-lg border border-line bg-white', className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
          {title && <h2 className="font-display text-xl font-semibold">{title}</h2>}
          {actions}
        </div>
      )}
      <div className={pad ? 'p-5' : ''}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, to, tone = 'ink', hint }) {
  const bar = { ink: 'bg-ink', brand: 'bg-brand', gold: 'bg-marigold', green: 'bg-emerald-600', amber: 'bg-amber', red: 'bg-red-700', blue: 'bg-sky-700' }[tone];
  const body = (
    <div className="relative h-full overflow-hidden rounded-lg border border-line bg-white px-4 pb-3 pt-4">
      <span className={cx('absolute inset-x-0 top-0 h-1', bar)} />
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className="mt-1 font-display text-[2.1rem] font-bold leading-none">{value ?? '—'}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
  return to ? <Link to={to} className="block transition-transform hover:-translate-y-0.5">{body}</Link> : body;
}

export function Table({ children }) {
  return <div className="overflow-x-auto rounded-lg border border-line bg-white"><table className="w-full min-w-[720px] text-left text-[0.92rem] [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-2.5 [&_th]:text-xs [&_th]:font-semibold [&_th]:text-muted [&_thead]:bg-mist/70 [&_tbody_tr]:border-t [&_tbody_tr]:border-line [&_tbody_tr:hover]:bg-mist/40">{children}</table></div>;
}

export function FilterBar({ children }) {
  return <div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-line bg-white p-3 [&_.input]:h-9 [&_.input]:py-1">{children}</div>;
}
