import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { Link, useLang, catName, catDesc } from '../../i18n';
import { useFetch } from '../../lib/useFetch';
import { districtName, UP_DISTRICTS } from '../../lib/constants';
import { StoryCard, StoryRow, SectionHeading } from '../../components/news/Cards';
import AdSlot from '../../components/news/AdSlot';
import Seo from '../../components/news/Seo';
import { Spinner, ErrorBox, Empty, Button, cx } from '../../components/ui';
import { Sidebar } from './Home';

/** Shared listing page with "load more": category, district, latest, breaking, search and tags. */
function Listing({ title, description, params, header, emptyText }) {
  const { t } = useLang();
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const key = JSON.stringify(params);
  useEffect(() => { setPage(1); setItems([]); }, [key]);
  const { data, loading, error, reload } = useFetch('/public/articles', { params: { ...params, page, limit: 13 } });
  const home = useFetch('/public/sidebar');
  useEffect(() => {
    if (data) setItems((prev) => (page === 1 ? data.items : [...prev, ...data.items.filter((x) => !prev.some((p) => p._id === x._id))]));
  }, [data, page]);

  const heading = typeof title === 'function' ? title(data) : title;
  const [first, ...rest] = items;
  return (
    <div className="mx-auto max-w-7xl px-4 pt-6">
      <Seo title={typeof heading === 'string' ? heading : undefined} description={description} />
      {header?.(data)}
      {!header && <SectionHeading title={heading} as="h1" className="[&_h1]:text-[1.7rem]" />}
      <div className="mt-2 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {error && <ErrorBox error={error} onRetry={reload} />}
          {loading && !items.length && <Spinner />}
          {!loading && !error && !items.length && <Empty title={t('कोई ख़बर नहीं मिली', 'No stories found')}>{emptyText || t('इस श्रेणी में अभी कोई ख़बर नहीं है।', 'There are no stories in this section yet.')}</Empty>}
          {first && (
            <>
              <StoryCard a={first} size="lg" showSummary />
              <div className="mt-8 grid gap-x-6 gap-y-6 sm:grid-cols-2">
                {rest.map((a, i) => (
                  <div key={a._id} className="contents">
                    <StoryRow a={a} />
                    {i === 5 && <AdSlot position="between" className="sm:col-span-2" />}
                  </div>
                ))}
              </div>
              {data && page < data.pages && (
                <div className="mt-8 text-center"><Button variant="outline" size="lg" loading={loading} onClick={() => setPage((p) => p + 1)}>{t('और ख़बरें लोड करें', 'Load more stories')}</Button></div>
              )}
            </>
          )}
        </div>
        <aside className="lg:col-span-4"><div className="lg:sticky lg:top-16"><Sidebar poll={home.data?.poll} trending={home.data?.trending} /></div></aside>
      </div>
    </div>
  );
}

export function CategoryPage() {
  const { slug } = useParams();
  const { lang, t } = useLang();
  return (
    <Listing
      params={{ category: slug }}
      header={(d) => (
        <div className="mb-6">
          <nav className="mb-2 text-sm text-muted" aria-label="Breadcrumb"><Link to="/" className="hover:text-brand">{t('होम', 'Home')}</Link> / {catName(d?.category, lang) || '…'}</nav>
          <div className="slant-rule"><h1 className="slant-tab text-[1.7rem]">{catName(d?.category, lang) || '…'}</h1></div>
          {catDesc(d?.category, lang) && <p className="mt-3 text-ink-2">{catDesc(d.category, lang)}</p>}
          {d?.children?.length > 0 && (
            <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto">
              {d.children.map((c) => <Link key={c._id} to={`/category/${c.slug}`} className="whitespace-nowrap rounded-full border border-line px-3.5 py-1 font-display text-[1.02rem] font-semibold hover:border-brand hover:text-brand">{catName(c, lang)}</Link>)}
            </div>
          )}
          {d?.category && <Seo title={catName(d.category, lang)} description={catDesc(d.category, lang)} />}
        </div>
      )}
    />
  );
}

export function LatestPage() {
  const { t } = useLang();
  return <Listing title={t('ताज़ा ख़बरें', 'Latest news')} params={{}} />;
}
export function BreakingPage() {
  const { t } = useLang();
  return <Listing title={t('ब्रेकिंग न्यूज़', 'Breaking news')} params={{ breaking: 'true' }} emptyText={t('अभी कोई ब्रेकिंग ख़बर नहीं है।', 'There is no breaking news right now.')} />;
}

export function DistrictPage() {
  const { name } = useParams();
  const { lang, t } = useLang();
  const en = decodeURIComponent(name);
  return <Listing title={t(`${districtName(en, lang)} की ख़बरें`, `${en} news`)} params={{ district: en }} emptyText={t('इस ज़िले से अभी कोई ख़बर नहीं है।', 'There are no stories from this district yet.')} />;
}

export function TagPage() {
  const { tag } = useParams();
  return <Listing title={`#${decodeURIComponent(tag)}`} params={{ tag: decodeURIComponent(tag) }} />;
}

export function AuthorPage() {
  const { id } = useParams();
  const { t } = useLang();
  const { data } = useFetch(`/public/authors/${id}`);
  return <Listing title={data?.author ? t(`${data.author.name} की ख़बरें`, `Stories by ${data.author.name}`) : t('लेखक', 'Author')} params={{ author: id }} />;
}

export function SearchPage() {
  const { t } = useLang();
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') || '';
  const date = sp.get('date') || '';
  const category = sp.get('category') || '';
  const video = sp.get('video') || '';
  const [text, setText] = useState(q);
  useEffect(() => setText(q), [q]);
  const params = { ...(q ? { q } : {}), ...(date ? { date } : {}), ...(category ? { category } : {}), ...(video ? { video } : {}) };
  return (
    <Listing
      params={params}
      emptyText={t('कोई और शब्द या तारीख़ आज़माएं।', 'Try another word or date.')}
      header={(d) => (
        <div className="mb-6">
          <Seo title={q ? t(`"${q}" के नतीजे`, `Results for "${q}"`) : t('खोजें', 'Search')} noindex />
          <div className="slant-rule"><h1 className="slant-tab text-[1.7rem]">{video ? t('वीडियो', 'Videos') : t('ख़बर खोजें', 'Search news')}</h1></div>
          <form className="mt-4 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); const n = new URLSearchParams(sp); if (text.trim()) n.set('q', text.trim()); else n.delete('q'); setSp(n); }}>
            <label htmlFor="q" className="sr-only">{t('खोज शब्द', 'Search words')}</label>
            <input id="q" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('हेडलाइन, कीवर्ड या श्रेणी', 'Headline, keyword or section')} className="input h-11 min-w-0 flex-1" />
            <label htmlFor="date" className="sr-only">{t('तारीख़', 'Date')}</label>
            <input id="date" type="date" value={date} onChange={(e) => { const n = new URLSearchParams(sp); if (e.target.value) n.set('date', e.target.value); else n.delete('date'); setSp(n); }} className="input h-11 w-auto" />
            <Button type="submit" size="lg">{t('खोजें', 'Search')}</Button>
          </form>
          {d && (q || date) && <p className="mt-3 text-sm text-muted">{t(`${d.total} ख़बरें मिलीं`, `${d.total} ${d.total === 1 ? 'story' : 'stories'} found`)}</p>}
        </div>
      )}
    />
  );
}

export function DistrictsPage() {
  const { lang, t } = useLang();
  const { data, loading } = useFetch('/public/districts');
  const [filter, setFilter] = useState('');
  const list = (data?.items || UP_DISTRICTS).filter((d) => !filter || d.hi.includes(filter) || d.en.toLowerCase().includes(filter.toLowerCase()));
  return (
    <div className="mx-auto max-w-7xl px-4 pt-6">
      <Seo title={t('ज़िलेवार ख़बरें', 'District news')} description={t('उत्तर प्रदेश के सभी 75 ज़िलों की ख़बरें', 'News from all 75 districts of Uttar Pradesh')} />
      <div className="slant-rule"><h1 className="slant-tab text-[1.7rem]">{t('ज़िलेवार ख़बरें', 'District news')}</h1></div>
      <p className="mt-3 text-ink-2">{t('उत्तर प्रदेश के अपने ज़िले को चुनें।', 'Choose your district in Uttar Pradesh.')}</p>
      <label htmlFor="dfilter" className="sr-only">{t('ज़िला खोजें', 'Find a district')}</label>
      <input id="dfilter" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t('ज़िले का नाम लिखें', 'Type a district name')} className="input mt-4 h-11 max-w-sm" />
      {loading && <Spinner />}
      <ul className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {list.map((d) => (
          <li key={d.en}>
            <Link to={`/district/${encodeURIComponent(d.en)}`} className={cx('flex items-center justify-between rounded-md border px-3 py-2.5 hover:border-brand hover:text-brand', d.count ? 'border-line bg-white' : 'border-line/70 bg-mist/60')}>
              <span className="font-display text-[1.12rem] font-semibold">{districtName(d.en, lang)}</span>
              {d.count > 0 && <span className="rounded bg-brand px-1.5 text-xs font-bold text-white">{d.count}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
