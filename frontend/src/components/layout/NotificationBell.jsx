import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Bell, CheckCheck } from 'lucide-react';
import { api } from '../../lib/api';
import { timeAgo } from '../../lib/format';
import { store } from '../../lib/device';
import { useAuth } from '../../context/AuthContext';
import { cx } from '../ui';
import { useLang } from '../../i18n';

/** Header bell: unread count, recent list, read/unread tracking (server-side for logged-in users, browser storage for visitors). */
export default function NotificationBell({ tone = 'dark' }) {
  const { user } = useAuth();
  const { t } = useLang();
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [localRead, setLocalRead] = useState(() => store.get('upj_read', []));
  const ref = useRef(null);
  const nav = useNavigate();

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications', { params: { limit: 12 } });
      setItems(data.items);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 120000);
    return () => clearInterval(t);
  }, [load, user?._id]);

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const isRead = (n) => (user ? n.read : localRead.includes(n._id));
  const unread = items.filter((n) => !isRead(n)).length;

  const markRead = async (n) => {
    if (user) {
      setItems((xs) => xs.map((x) => (x._id === n._id ? { ...x, read: true } : x)));
      api.post(`/notifications/${n._id}/read`).catch(() => {});
    } else {
      const next = [...new Set([...localRead, n._id])].slice(-200);
      setLocalRead(next);
      store.set('upj_read', next);
    }
  };
  const markAll = async () => {
    if (user) {
      setItems((xs) => xs.map((x) => ({ ...x, read: true })));
      api.post('/notifications/read-all').catch(() => {});
    } else {
      const next = [...new Set([...localRead, ...items.map((n) => n._id)])].slice(-200);
      setLocalRead(next);
      store.set('upj_read', next);
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={open}
        className={cx('relative rounded-full p-2', tone === 'dark' ? 'text-ink hover:bg-mist' : 'text-white hover:bg-white/10')}>
        <Bell className="size-[22px]" />
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[0.7rem] font-bold leading-5 text-white ring-2 ring-white">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-[60] mt-2 w-[min(92vw,380px)] overflow-hidden rounded-lg border border-line bg-white text-ink shadow-xl">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <p className="font-display text-lg font-semibold">{t('सूचनाएं', 'Notifications')}</p>
            {unread > 0 && <button type="button" onClick={markAll} className="flex items-center gap-1 text-sm font-semibold text-brand"><CheckCheck className="size-4" /> {t('सब पढ़ लिया', 'Mark all read')}</button>}
          </div>
          <ul className="max-h-[60vh] overflow-y-auto">
            {items.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted">{t('अभी कोई सूचना नहीं है', 'No notifications yet')}</li>}
            {items.map((n) => (
              <li key={n._id}>
                <button type="button" className={cx('flex w-full gap-3 border-b border-line/70 px-4 py-3 text-left hover:bg-mist', !isRead(n) && 'bg-brand-50/60')}
                  onClick={() => { markRead(n); setOpen(false); if (n.link) { if (/^https?:/.test(n.link)) window.open(n.link, '_blank', 'noopener'); else nav(n.link); } }}>
                  <span className={cx('mt-2 size-2 shrink-0 rounded-full', isRead(n) ? 'bg-transparent' : 'bg-brand')} />
                  <span className="min-w-0">
                    <span className="block text-[0.95rem] font-semibold leading-snug">{n.title}</span>
                    {n.message && <span className="mt-0.5 line-clamp-2 block text-sm text-ink-2">{n.message}</span>}
                    <span className="mt-0.5 block text-xs text-muted">{timeAgo(n.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
