import { Link, useLang } from '../../i18n';
import { useSite } from '../../context/SiteContext';
import { useFetch } from '../../lib/useFetch';

/** Breaking-news strip: slanted red label + scrolling headlines separated by the UP diamond. */
export default function BreakingTicker() {
  const { settings } = useSite();
  const { t } = useLang();
  const { data } = useFetch('/public/articles', { params: { breaking: 'true', limit: 10 } });
  const items = data?.items || [];
  if (!settings.breakingTickerEnabled || !items.length) return null;
  const list = [...items, ...items];
  return (
    <div className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-7xl items-stretch">
        <Link to="/breaking" className="relative z-10 flex shrink-0 items-center gap-2 bg-brand py-2 pl-4 pr-8 font-display text-lg font-bold text-white [clip-path:polygon(0_0,100%_0,calc(100%-16px)_100%,0_100%)]">
          <span className="live-dot bg-marigold" /> {t('ब्रेकिंग', 'Breaking')}
        </Link>
        <div className="relative flex-1 overflow-hidden" aria-label={t('ब्रेकिंग न्यूज़', 'Breaking news')}>
          <div className="ticker-track flex w-max items-center py-2" style={{ '--ticker-duration': `${Math.max(30, items.length * 9)}s` }}>
            {list.map((a, i) => (
              <Link key={`${a._id}-${i}`} to={`/news/${a.slug}`} className="flex items-center gap-4 px-4 text-[1.02rem] font-semibold hover:text-brand" aria-hidden={i >= items.length}>
                <span className="diamond" />{a.title}
              </Link>
            ))}
          </div>
          <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-white" />
        </div>
      </div>
    </div>
  );
}
