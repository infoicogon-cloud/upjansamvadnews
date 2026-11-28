import { useEffect, useMemo, useRef, useState } from 'react';
import { useSite } from '../../context/SiteContext';
import { api, apiUrl, mediaUrl } from '../../lib/api';
import { cx } from '../ui';
import { useLang } from '../../i18n';

const seen = new Set();

function useIsMobile() {
  const [m, setM] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  useEffect(() => {
    const q = window.matchMedia('(max-width: 767px)');
    const fn = () => setM(q.matches);
    q.addEventListener('change', fn);
    return () => q.removeEventListener('change', fn);
  }, []);
  return m;
}

/** Shows admin-managed banners for a position. `index` rotates through banners for repeated "between" slots. */
export default function AdSlot({ position, index, all = false, className }) {
  const { ads } = useSite();
  const { t } = useLang();
  const mobile = useIsMobile();
  const list = useMemo(() => ads.filter((a) => a.position === position && (a.device === 'all' || a.device === (mobile ? 'mobile' : 'desktop'))), [ads, position, mobile]);
  const shown = all ? list : list.length ? [list[(index || 0) % list.length]] : [];
  const ref = useRef(null);

  useEffect(() => {
    const ids = shown.map((a) => a._id).filter((id) => !seen.has(id));
    if (!ids.length) return;
    ids.forEach((id) => seen.add(id));
    api.post('/public/ads/impressions', { ids }).catch(() => {});
  }, [shown]);

  if (!shown.length) return null;
  return (
    <div ref={ref} className={cx('space-y-3', className)}>
      {shown.map((ad) => {
        const img = <img src={mediaUrl(ad.image)} alt={ad.title} loading="lazy" className="mx-auto h-auto w-full bg-transparent" />;
        return (
          <aside key={ad._id} aria-label={t('विज्ञापन', 'Advertisement')} className="text-center">
            <span className="mb-1 block text-[0.68rem] tracking-wide text-zinc-400">{t('विज्ञापन', 'Advertisement')}</span>
            {ad.link ? <a href={apiUrl(`/public/ads/${ad._id}/click`)} target="_blank" rel="noopener sponsored">{img}</a> : img}
          </aside>
        );
      })}
    </div>
  );
}
