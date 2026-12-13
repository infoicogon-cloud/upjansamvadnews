import { useEffect, useRef } from 'react';
import { Navigate, useParams } from 'react-router';
import { Link, useLang, catName, articlePath } from '../../i18n';
import { districtName } from '../../lib/constants';
import { MapPin, Clock, Eye } from 'lucide-react';
import { useFetch } from '../../lib/useFetch';
import { api, mediaUrl } from '../../lib/api';
import { fmtDateTime, youtubeEmbed, num } from '../../lib/format';
import { StoryCard, SectionHeading } from '../../components/news/Cards';
import ShareBar from '../../components/news/ShareBar';
import Comments from '../../components/news/Comments';
import AdSlot from '../../components/news/AdSlot';
import Seo from '../../components/news/Seo';
import { Spinner, Avatar } from '../../components/ui';
import { useSite } from '../../context/SiteContext';
import { Sidebar } from './Home';
import NotFound from './NotFound';

export default function ArticlePage() {
  const { slug } = useParams();
  const { settings } = useSite();
  const { lang, t } = useLang();
  const { data, loading, error } = useFetch(`/public/articles/${encodeURIComponent(slug)}`);
  const home = useFetch('/public/sidebar');
  // Count one view per story per page visit (the story itself is served from cache).
  const counted = useRef('');
  useEffect(() => {
    if (!data?.article || counted.current === slug) return;
    counted.current = slug;
    api.post(`/public/articles/${encodeURIComponent(slug)}/view`).catch(() => {});
  }, [data, slug]);
  if (loading && !data) return <Spinner className="min-h-[60vh]" />;
  if (error?.status === 404) return <NotFound message={t('यह ख़बर उपलब्ध नहीं है या हटा दी गई है।', 'This story is not available or has been removed.')} />;
  if (error) return <div className="mx-auto max-w-3xl px-4 py-16 text-center text-muted">{error.message}</div>;
  const { article: a, related } = data;
  // A story lives in its own edition: /news/x for Hindi, /en/news/x for English.
  if ((a.language || 'hi') !== lang) return <Navigate to={articlePath(a)} replace />;
  const url = `${window.location.origin}${articlePath(a)}`;
  const video = youtubeEmbed(a.videoUrl);
  const byline = a.authorName || a.author?.name;
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'NewsArticle', headline: a.title, description: a.summary, inLanguage: lang === 'en' ? 'en-IN' : 'hi-IN',
    image: a.featuredImage ? [new URL(mediaUrl(a.featuredImage), window.location.origin).href] : undefined,
    datePublished: a.publishedAt, dateModified: a.updatedAt, author: byline ? [{ '@type': 'Person', name: byline }] : undefined,
    publisher: { '@type': 'Organization', name: settings.siteName, logo: { '@type': 'ImageObject', url: `${window.location.origin}/logo-static.png` } },
    mainEntityOfPage: url,
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pt-6">
      <Seo title={a.seoTitle || a.title} description={a.seoDescription || a.summary} image={a.featuredImage ? mediaUrl(a.featuredImage) : undefined} type="article" jsonLd={jsonLd} single />
      <div className="grid gap-10 lg:grid-cols-12">
        <article className="min-w-0 lg:col-span-8">
          <nav className="mb-3 flex flex-wrap items-center gap-1.5 text-sm text-muted" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-brand">{t('होम', 'Home')}</Link><span>/</span>
            {a.category && <Link to={`/category/${a.category.slug}`} className="hover:text-brand">{catName(a.category, lang)}</Link>}
            {a.subcategory && <><span>/</span><Link to={`/category/${a.subcategory.slug}`} className="hover:text-brand">{catName(a.subcategory, lang)}</Link></>}
          </nav>
          <div className="flex flex-wrap gap-2">
            {a.isBreaking && <span className="inline-flex items-center gap-1.5 bg-brand px-2 py-0.5 font-display text-[0.95rem] font-semibold text-white"><span className="live-dot bg-marigold" />{t('ब्रेकिंग', 'Breaking')}</span>}
            {(a.subcategory || a.category) && <span className="kicker">{catName(a.subcategory || a.category, lang)}</span>}
          </div>
          <h1 className="mt-3 font-display text-[2rem] font-bold leading-[1.1] sm:text-[2.75rem]">{a.title}</h1>
          {a.summary && <p className="mt-3 text-[1.2rem] leading-relaxed text-ink-2">{a.summary}</p>}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-y border-line py-3">
            <div className="flex items-center gap-3">
              <Avatar src={a.author?.photo} name={byline} size="size-11" />
              <div className="text-sm">
                {a.author?._id ? <Link to={`/author/${a.author._id}`} className="font-semibold hover:text-brand">{byline}</Link> : <span className="font-semibold">{byline}</span>}
                {a.author?.designation && <span className="text-muted">, {a.author.designation}</span>}
                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-muted">
                  <span className="flex items-center gap-1"><Clock className="size-3.5" /><time dateTime={a.publishedAt}>{fmtDateTime(a.publishedAt)}</time></span>
                  {(a.location || a.district) && <span className="flex items-center gap-1"><MapPin className="size-3.5" />{a.location || districtName(a.district, lang)}</span>}
                  <span className="flex items-center gap-1"><Eye className="size-3.5" />{num(a.views)}</span>
                </p>
              </div>
            </div>
            <ShareBar url={url} title={a.title} />
          </div>

          {a.featuredImage && (
            <figure className="mt-5">
              <img src={mediaUrl(a.featuredImage)} alt={a.featuredImageCaption || a.title} className="w-full rounded-sm" />
              {a.featuredImageCaption && <figcaption className="mt-2 text-sm text-muted">{a.featuredImageCaption}</figcaption>}
            </figure>
          )}

          {video && (
            <div className="mt-5 aspect-video overflow-hidden rounded-sm bg-ink">
              <iframe src={video} title={a.title} className="size-full" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen loading="lazy" />
            </div>
          )}

          <AdSlot position="article" className="my-6" />
          <div className="prose-news mt-6 max-w-[42rem]" dangerouslySetInnerHTML={{ __html: a.content }} />

          {a.images?.length > 0 && (
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {a.images.map((src) => <img key={src} src={mediaUrl(src)} alt="" loading="lazy" className="w-full rounded-sm" />)}
            </div>
          )}

          {a.tags?.filter((t) => t !== 'demo').length > 0 && (
            <div className="mt-8 flex flex-wrap gap-2">
              {a.tags.filter((t) => t !== 'demo').map((t) => <Link key={t} to={`/tag/${encodeURIComponent(t)}`} className="rounded-full bg-mist px-3 py-1 text-sm font-semibold hover:bg-brand hover:text-white">#{t}</Link>)}
            </div>
          )}

          {/* Reporter box at the end of the article */}
          {byline && (
            <section aria-label={t('रिपोर्टर', 'Reporter')} className="mt-8 flex items-center gap-4 rounded-md border border-line border-l-4 border-l-brand bg-white p-4">
              <Avatar src={a.author?.photo} name={byline} size="size-20" className="ring-2 ring-marigold/70" fallbackClass="bg-brand text-white text-2xl" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t('रिपोर्ट', 'Reported by')}</p>
                {a.author?._id
                  ? <Link to={`/author/${a.author._id}`} className="font-display text-[1.35rem] font-bold leading-tight hover:text-brand">{byline}</Link>
                  : <p className="font-display text-[1.35rem] font-bold leading-tight">{byline}</p>}
                {(a.author?.designation || a.author?.district) && (
                  <p className="text-sm text-ink-2">{[a.author.designation, a.author.district && districtName(a.author.district, lang)].filter(Boolean).join(' · ')}</p>
                )}
                {a.author?._id && <Link to={`/author/${a.author._id}`} className="mt-1 inline-block text-sm font-semibold text-brand hover:underline">{t('इस रिपोर्टर की सभी ख़बरें →', 'More stories by this reporter →')}</Link>}
              </div>
            </section>
          )}

          <div className="mt-8 rounded-md bg-mist p-4"><ShareBar url={url} title={a.title} /></div>

          <Comments article={a} />

          {related?.length > 0 && (
            <section className="mt-12" aria-labelledby="related-h">
              <SectionHeading title={<span id="related-h">{t('ये ख़बरें भी पढ़ें', 'Also read')}</span>} />
              <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3">{related.map((r) => <StoryCard key={r._id} a={r} />)}</div>
            </section>
          )}
        </article>
        <aside className="lg:col-span-4"><div className="lg:sticky lg:top-16"><Sidebar poll={home.data?.poll} trending={home.data?.trending} /></div></aside>
      </div>
    </div>
  );
}
