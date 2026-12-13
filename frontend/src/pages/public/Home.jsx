import { Link as RouterLink } from 'react-router';
import { Link, useLang, catName, articlePath } from '../../i18n';
import { useFetch } from '../../lib/useFetch';
import { fmtTime } from '../../lib/format';
import { useSite } from '../../context/SiteContext';
import { LeadStory, StoryCard, StoryRow, TextItem, SectionHeading, VideoCard } from '../../components/news/Cards';
import AdSlot from '../../components/news/AdSlot';
import PollCard from '../../components/news/PollCard';
import Seo from '../../components/news/Seo';
import { TotalViewsCard } from '../../components/layout/TotalViews';
import { LiveSidebar } from '../../components/live/LiveWidgets';
import { Spinner, ErrorBox } from '../../components/ui';
import { YoutubeIcon, FacebookIcon, InstagramIcon } from '../../components/ui/SocialIcons';

function CategoryBlock({ section }) {
  const { lang } = useLang();
  const [first, ...rest] = section.items;
  return (
    <section aria-labelledby={`sec-${section.category._id}`}>
      <SectionHeading title={<span id={`sec-${section.category._id}`}>{catName(section.category, lang)}</span>} to={`/category/${section.category.slug}`} />
      <div className="grid gap-6 md:grid-cols-2">
        <StoryCard a={first} size="lg" showSummary />
        <div className="space-y-4">{rest.map((a) => <StoryRow key={a._id} a={a} />)}</div>
      </div>
    </section>
  );
}

export function Sidebar({ poll, trending, showViews = false }) {
  const { settings } = useSite();
  const { t } = useLang();
  return (
    <div className="space-y-8">
      {showViews && <TotalViewsCard />}
      {showViews && <LiveSidebar />}
      {poll && <PollCard poll={poll} compact />}
      {trending?.length > 0 && (
        <section aria-labelledby="trending-h">
          <SectionHeading title={<span id="trending-h">{t('सबसे ज़्यादा पढ़ी गईं', 'Most read')}</span>} />
          <ol className="space-y-1">
            {trending.slice(0, 6).map((a, i) => (
              <li key={a._id}>
                <RouterLink to={articlePath(a)} className="group flex gap-3 border-b border-line py-2.5 last:border-0">
                  <span className="w-7 shrink-0 font-display text-[2rem] font-bold leading-none text-brand/85">{i + 1}</span>
                  <span className="font-display text-[1.06rem] font-semibold leading-[1.22]"><span className="hl">{a.title}</span></span>
                </RouterLink>
              </li>
            ))}
          </ol>
        </section>
      )}
      <AdSlot position="sidebar" all />
      {settings.social?.youtube && (
        <a href={settings.social.youtube} target="_blank" rel="noopener noreferrer" className="group block overflow-hidden rounded-md bg-ink p-5 text-white">
          <YoutubeIcon className="size-10 text-[#FF0000]" />
          <p className="mt-3 font-display text-2xl font-semibold leading-tight">{t('ख़बरें देखिए वीडियो में', 'Watch the news on video')}</p>
          <p className="mt-1 text-sm text-white/70">{t('यूपी जनसंवाद न्यूज़ के YouTube चैनल पर ग्राउंड रिपोर्ट और लाइव कवरेज।', 'Ground reports and live coverage on the UP Jansamvad News YouTube channel.')}</p>
          <span className="mt-4 inline-flex h-10 items-center rounded-md bg-[#FF0000] px-4 text-sm font-semibold group-hover:bg-[#d90000]">{t('चैनल सब्सक्राइब करें', 'Subscribe to the channel')}</span>
        </a>
      )}
      {settings.social?.facebook && (
        <a href={settings.social.facebook} target="_blank" rel="noopener noreferrer" className="group block overflow-hidden rounded-md bg-ink p-5 text-white">
          <span className="flex size-10 items-center justify-center rounded-full bg-[#1877F2]"><FacebookIcon className="size-6 text-white" /></span>
          <p className="mt-3 font-display text-2xl font-semibold leading-tight">{t('फ़ेसबुक पर जुड़िए', 'Join us on Facebook')}</p>
          <p className="mt-1 text-sm text-white/70">{t('हर ताज़ा ख़बर, वीडियो और लाइव अपडेट सबसे पहले अपनी फ़ीड में पाएं।', 'Get every update, video and live report first in your feed.')}</p>
          <span className="mt-4 inline-flex h-10 items-center gap-2 rounded-md bg-[#1877F2] px-4 text-sm font-semibold group-hover:bg-[#0f65d6]"><FacebookIcon className="size-4" />{t('पेज फ़ॉलो करें', 'Follow the page')}</span>
        </a>
      )}
      {settings.social?.instagram && (
        <a href={settings.social.instagram} target="_blank" rel="noopener noreferrer" className="group block overflow-hidden rounded-md bg-ink p-5 text-white">
          <span className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af]"><InstagramIcon className="size-6 text-white" /></span>
          <p className="mt-3 font-display text-2xl font-semibold leading-tight">{t('इंस्टाग्राम पर देखिए', 'See us on Instagram')}</p>
          <p className="mt-1 text-sm text-white/70">{t('ख़बरों की तस्वीरें, रील्स और ख़ास पल रोज़ाना।', 'News photos, reels and special moments every day.')}</p>
          <span className="mt-4 inline-flex h-10 items-center gap-2 rounded-md bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] px-4 text-sm font-semibold group-hover:brightness-110"><InstagramIcon className="size-4" />{t('फ़ॉलो करें', 'Follow')}</span>
        </a>
      )}
    </div>
  );
}

export default function Home() {
  const { t } = useLang();
  const { data, loading, error, reload } = useFetch('/public/home');
  if (loading && !data) return <Spinner className="min-h-[60vh]" />;
  if (error) return <div className="mx-auto max-w-7xl px-4 py-10"><ErrorBox error={error} onRetry={reload} /></div>;
  const { latest = [], featured = [], sections = [], trending = [], videos = [], poll } = data;
  const lead = featured[0] || latest[0];
  if (!lead) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <Seo />
        <h1 className="font-display text-4xl font-bold">{t('ख़बरें जल्द आ रही हैं', 'News is on its way')}</h1>
        <p className="mt-3 text-muted">{t('अभी कोई ख़बर प्रकाशित नहीं हुई है। एडमिन पैनल से पहली ख़बर प्रकाशित करें।', 'No English story has been published yet. Publish one from the admin panel and choose English as its language.')}</p>
      </div>
    );
  }
  const used = new Set([lead._id]);
  const take = (list, n) => {
    const out = [];
    for (const a of list) {
      if (out.length >= n) break;
      if (!used.has(a._id)) { used.add(a._id); out.push(a); }
    }
    return out;
  };
  const top = take([...featured.slice(1), ...latest], 2);
  const rail = latest.filter((a) => a._id !== lead._id).slice(0, 9);
  const more = take([...featured, ...latest.filter((a) => !rail.slice(0, 5).includes(a))], 4);

  return (
    <div className="mx-auto max-w-7xl px-4">
      <Seo />
      <h1 className="sr-only">{t('यूपी जनसंवाद न्यूज़ - ताज़ा हिंदी ख़बरें', 'UP Jansamvad News - latest news from Uttar Pradesh')}</h1>
      <AdSlot position="home_top" className="mt-4" />

      {/* Top of the front page */}
      <section className="mt-5 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6"><LeadStory a={lead} /></div>
        <div className="grid gap-5 sm:grid-cols-2 lg:col-span-3 lg:grid-cols-1">
          {top.map((a) => <StoryCard key={a._id} a={a} />)}
        </div>
        <aside className="lg:col-span-3" aria-labelledby="latest-h">
          <div className="flex items-center justify-between border-b-[3px] border-brand pb-1.5">
            <h2 id="latest-h" className="flex items-center gap-2 font-display text-[1.45rem] font-bold"><span className="live-dot" />{t('ताज़ा ख़बरें', 'Latest news')}</h2>
            <Link to="/latest" className="text-sm font-semibold text-brand hover:underline">{t('सभी', 'All')}</Link>
          </div>
          <ul className="divide-y divide-line">
            {rail.map((a) => (
              <li key={a._id}>
                <RouterLink to={articlePath(a)} className="group grid grid-cols-[4.2rem_1fr] gap-2 py-2.5">
                  <time dateTime={a.publishedAt} className="pt-0.5 font-display text-[0.95rem] font-semibold text-brand">{fmtTime(a.publishedAt)}</time>
                  <span className="font-display text-[1.04rem] font-semibold leading-[1.22]"><span className="hl">{a.title}</span></span>
                </RouterLink>
              </li>
            ))}
          </ul>
        </aside>
      </section>

      {more.length > 0 && (
        <section className="mt-10" aria-labelledby="top-h">
          <SectionHeading title={<span id="top-h">{t('मुख्य ख़बरें', 'Top stories')}</span>} to="/latest" />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{more.map((a) => <StoryCard key={a._id} a={a} />)}</div>
        </section>
      )}

      <AdSlot position="home_middle" className="mt-10" />

      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        <div className="space-y-12 lg:col-span-8">
          {sections.map((s, i) => (
            <div key={s.category._id}>
              <CategoryBlock section={s} />
              {i % 2 === 1 && <AdSlot position="between" index={Math.floor(i / 2)} className="mt-10" />}
            </div>
          ))}
        </div>
        <aside className="lg:col-span-4"><div className="lg:sticky lg:top-16"><Sidebar poll={poll} trending={trending} showViews /></div></aside>
      </div>

      {videos.length > 0 && (
        <section className="-mx-4 mt-14 bg-ink px-4 py-10 text-white" aria-labelledby="video-h">
          <div className="mx-auto max-w-7xl">
            <div className="mb-5 flex items-end justify-between border-b-[3px] border-marigold pb-0">
              <h2 id="video-h" className="slant-tab">{t('वीडियो', 'Videos')}</h2>
              <Link to="/search?video=true" className="mb-1 text-sm font-semibold text-marigold hover:underline">{t('और वीडियो', 'More videos')}</Link>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 [&_h3]:text-white [&_p]:text-white/60">
              {videos.map((a) => <VideoCard key={a._id} a={a} />)}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

export { TextItem };
