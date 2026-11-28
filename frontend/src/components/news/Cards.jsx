import { Link as RouterLink } from 'react-router';
import { Link, useLang, articlePath, catName as catLabel } from '../../i18n';
import { districtName } from '../../lib/constants';
import { PlayCircle } from 'lucide-react';
import { mediaUrl } from '../../lib/api';
import { timeAgo } from '../../lib/format';
import { cx } from '../ui';

// Stories link to their own edition's address, so the URL always matches the story's language.
const href = articlePath;
const useCat = () => {
  const { lang } = useLang();
  return (a) => catLabel(a.subcategory || a.category, lang);
};
function Place({ a }) {
  const { lang } = useLang();
  return a.district ? districtName(a.district, lang) : null;
}

function Img({ a, className, sizes }) {
  return a.featuredImage ? (
    <img src={mediaUrl(a.featuredImage)} alt={a.title} loading="lazy" sizes={sizes} className={cx('size-full object-cover', className)} />
  ) : (
    <div className={cx('flex size-full items-center justify-center bg-gradient-to-br from-brand to-brand-900', className)}>
      <img src="/icon-512.png" alt="" className="size-1/3 bg-transparent opacity-90" />
    </div>
  );
}

export function Meta({ a, className }) {
  const { t } = useLang();
  return (
    <p className={cx('mt-1.5 flex flex-wrap items-center gap-x-2 text-[0.82rem] text-muted', className)}>
      {a.isBreaking && <span className="font-semibold text-brand">{t('ब्रेकिंग', 'Breaking')}</span>}
      <time dateTime={a.publishedAt}>{timeAgo(a.publishedAt)}</time>
      {a.district && <span><Place a={a} /></span>}
    </p>
  );
}

/** Hero story: large image with headline over a dark fade */
export function LeadStory({ a }) {
  const catName = useCat();
  return (
    <RouterLink to={href(a)} className="group relative block overflow-hidden rounded-sm bg-ink">
      <div className="aspect-[16/10] sm:aspect-[16/9]">
        <Img a={a} className="transition-transform duration-500 group-hover:scale-[1.02]" />
      </div>
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/75 to-transparent px-4 pb-4 pt-20 sm:px-6 sm:pb-6">
        {catName(a) && <span className="kicker mb-2">{catName(a)}</span>}
        <h2 className="font-display text-[1.75rem] font-bold leading-[1.1] text-white sm:text-[2.4rem]"><span className="hl">{a.title}</span></h2>
        {a.summary && <p className="mt-2 hidden text-[0.98rem] leading-snug text-white/80 sm:line-clamp-2">{a.summary}</p>}
        <p className="mt-2 text-sm text-white/70">{timeAgo(a.publishedAt)}{a.district && <> · <Place a={a} /></>}</p>
      </div>
      {a.videoUrl && <PlayCircle className="absolute right-4 top-4 size-10 text-white drop-shadow" />}
    </RouterLink>
  );
}

/** Image-on-top card */
export function StoryCard({ a, size = 'md', showSummary }) {
  return (
    <RouterLink to={href(a)} className="group block">
      <div className="relative aspect-video overflow-hidden rounded-sm">
        <Img a={a} />
        {a.videoUrl && <PlayCircle className="absolute bottom-2 left-2 size-8 text-white drop-shadow" />}
      </div>
      <h3 className={cx('mt-2 font-display font-semibold leading-[1.18] text-ink', size === 'lg' ? 'text-[1.6rem]' : 'text-[1.2rem]')}><span className="hl">{a.title}</span></h3>
      {showSummary && a.summary && <p className="mt-1 line-clamp-2 text-[0.95rem] text-ink-2">{a.summary}</p>}
      <Meta a={a} />
    </RouterLink>
  );
}

/** Thumbnail-left row */
export function StoryRow({ a, thumb = 'w-28 sm:w-32' }) {
  return (
    <RouterLink to={href(a)} className="group flex gap-3">
      <div className={cx('relative aspect-[4/3] shrink-0 overflow-hidden rounded-sm', thumb)}>
        <Img a={a} />
        {a.videoUrl && <PlayCircle className="absolute bottom-1 left-1 size-6 text-white drop-shadow" />}
      </div>
      <div className="min-w-0">
        <h3 className="line-clamp-3 font-display text-[1.08rem] font-semibold leading-[1.2]"><span className="hl">{a.title}</span></h3>
        <Meta a={a} className="mt-1" />
      </div>
    </RouterLink>
  );
}

/** Text-only list item with the UP diamond bullet */
export function TextItem({ a, showTime = true }) {
  return (
    <RouterLink to={href(a)} className="group flex gap-3 py-2.5">
      <span className="diamond mt-2" />
      <span className="min-w-0">
        <span className="font-display text-[1.06rem] font-semibold leading-[1.22]"><span className="hl">{a.title}</span></span>
        {showTime && <span className="mt-0.5 block text-[0.8rem] text-muted">{timeAgo(a.publishedAt)}</span>}
      </span>
    </RouterLink>
  );
}

export function SectionHeading({ title, to, linkText, as: H = 'h2', className }) {
  const { t } = useLang();
  return (
    <div className={cx('slant-rule mb-4', className)}>
      <H className="slant-tab">{title}</H>
      {to && <Link to={to} className="mb-1 text-sm font-semibold text-brand hover:underline">{linkText || t('और देखें', 'See more')}</Link>}
    </div>
  );
}
