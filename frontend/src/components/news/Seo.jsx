import { useLocation } from 'react-router';
import { useSite } from '../../context/SiteContext';
import { useLang, stripLang, localize } from '../../i18n';

/** React 19 hoists these tags into <head>. */
export default function Seo({ title, description, image, type = 'website', jsonLd, noindex, single }) {
  const { settings } = useSite();
  const { lang, t } = useLang();
  const { pathname } = useLocation();
  const full = title ? `${title} | ${settings.siteName}` : t(settings.seoTitle, settings.seoTitleEn || settings.seoTitle) || settings.siteName;
  const desc = description || t(settings.seoDescription, settings.seoDescriptionEn || settings.seoDescription);
  const origin = window.location.origin;
  const url = window.location.href.split('#')[0];
  const img = image ? new URL(image, origin).href : `${origin}/og-image.png`;
  // Edition pages (home, sections, polls…) exist in both languages; a story (single) exists in one.
  const base = stripLang(pathname);
  const alternates = single || settings.englishEdition === false ? [] : [['hi', base], ['en', localize(base, 'en')]];
  return (
    <>
      <title>{full}</title>
      {desc && <meta name="description" content={desc} />}
      {settings.seoKeywords && <meta name="keywords" content={settings.seoKeywords} />}
      <link rel="canonical" href={url} />
      {alternates.map(([l, p]) => <link key={l} rel="alternate" hrefLang={l} href={`${origin}${p}`} />)}
      {alternates.length > 0 && <link rel="alternate" hrefLang="x-default" href={`${origin}${base}`} />}
      <meta property="og:type" content={type} />
      <meta property="og:locale" content={lang === 'en' ? 'en_IN' : 'hi_IN'} />
      <meta property="og:title" content={full} />
      {desc && <meta property="og:description" content={desc} />}
      <meta property="og:url" content={url} />
      <meta property="og:image" content={img} />
      <meta name="twitter:card" content="summary_large_image" />
      {noindex && <meta name="robots" content="noindex" />}
      {jsonLd && <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>}
    </>
  );
}
