import { useEffect, useState } from 'react';
import { Eye } from 'lucide-react';
import { api } from '../../lib/api';
import { useLang } from '../../i18n';
import { num } from '../../lib/format';

// One request per page load, shared by the header and the footer
let pending = null;
const loadTotal = () => {
  pending = pending || api.get('/public/stats').then((r) => r.data.totalViews).catch(() => { pending = null; return null; });
  return pending;
};

/** The shown total, or null while loading / when the admin has hidden the counter. */
export function useTotalViews() {
  const [total, setTotal] = useState(null);
  useEffect(() => { let live = true; loadTotal().then((n) => live && setTotal(n)); return () => { live = false; }; }, []);
  return total;
}

/** Large counter card for the home page */
export function TotalViewsCard({ className = '' }) {
  const { t } = useLang();
  const total = useTotalViews();
  if (total == null) return null;
  return (
    <section aria-label={t('कुल व्यूज़', 'Total views')} className={`relative overflow-hidden rounded-md bg-brand px-5 py-4 text-white ${className}`}>
      <span className="absolute inset-x-0 top-0 h-1 bg-marigold" />
      <div className="flex items-center gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white/15"><Eye className="size-6" aria-hidden="true" /></span>
        <div className="min-w-0">
          <p className="text-sm font-semibold uppercase tracking-wide text-white/80">{t('कुल व्यूज़', 'Total views')}</p>
          <p className="font-display text-[2.1rem] font-bold leading-none tabular-nums">{num(total)}</p>
          <p className="mt-1 text-xs text-white/75">{t('हमारे पाठकों का धन्यवाद', 'Thank you to our readers')}</p>
        </div>
      </div>
    </section>
  );
}

/** Site-wide "Total views" counter (header / footer). Hidden when the admin turns it off. */
export default function TotalViews({ className = '' }) {
  const { t } = useLang();
  const total = useTotalViews();
  if (total == null) return null;
  return (
    <p className={`inline-flex items-center gap-1.5 whitespace-nowrap ${className}`}>
      <Eye className="size-[15px] shrink-0" aria-hidden="true" />
      <span>{t('कुल व्यूज़', 'Total views')}: <b className="font-semibold tabular-nums">{num(total)}</b></span>
    </p>
  );
}
