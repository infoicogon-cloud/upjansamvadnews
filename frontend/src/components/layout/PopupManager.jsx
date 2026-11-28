import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { api, mediaUrl } from '../../lib/api';
import { useLang } from '../../i18n';

function shouldShow(p) {
  const key = `upj_popup_${p._id}_${new Date(p.updatedAt).getTime()}`;
  if (p.frequency === 'every') return true;
  if (p.frequency === 'session') return !sessionStorage.getItem(key);
  if (p.frequency === 'daily') return localStorage.getItem(key) !== new Date().toDateString();
  return !localStorage.getItem(key);
}
function remember(p) {
  const key = `upj_popup_${p._id}_${new Date(p.updatedAt).getTime()}`;
  if (p.frequency === 'session') sessionStorage.setItem(key, '1');
  else if (p.frequency === 'daily') localStorage.setItem(key, new Date().toDateString());
  else if (p.frequency === 'once') localStorage.setItem(key, '1');
}

export function PopupView({ popup, onClose }) {
  const { t } = useLang();
  const isLink = popup.link && /^(https?:)?\//.test(popup.link);
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={popup.title} className="relative w-full max-w-lg overflow-hidden rounded-lg bg-white shadow-2xl">
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-2 top-2 z-10 rounded-full bg-black/60 p-1.5 text-white hover:bg-black"><X className="size-5" /></button>
        {popup.kind === 'image' && popup.image ? (
          isLink ? <a href={popup.link} target={popup.link.startsWith('/') ? undefined : '_blank'} rel="noopener"><img src={mediaUrl(popup.image)} alt={popup.title} className="max-h-[80vh] w-full object-contain" /></a>
            : <img src={mediaUrl(popup.image)} alt={popup.title} className="max-h-[80vh] w-full object-contain" />
        ) : (
          <div>
            <div className="h-2 bg-brand" /><div className="h-1 bg-marigold" />
            <div className="px-6 pb-6 pt-5">
              <h2 className="font-display text-3xl font-bold leading-tight">{popup.title}</h2>
              {popup.description && <p className="mt-3 whitespace-pre-line text-ink-2">{popup.description}</p>}
              {isLink && <a href={popup.link} className="mt-5 inline-flex h-11 items-center rounded-md bg-brand px-5 font-semibold text-white hover:bg-brand-700">{popup.linkText || t('और जानें', 'Learn more')}</a>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function PopupManager() {
  const [popup, setPopup] = useState(null);
  useEffect(() => {
    let t;
    api.get('/public/popups').then(({ data }) => {
      const p = data.items?.[0];
      if (p && shouldShow(p)) t = setTimeout(() => setPopup(p), 1500);
    }).catch(() => {});
    return () => clearTimeout(t);
  }, []);
  if (!popup) return null;
  return <PopupView popup={popup} onClose={() => { remember(popup); setPopup(null); }} />;
}
