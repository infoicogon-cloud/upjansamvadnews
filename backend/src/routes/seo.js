import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import Article, { PUBLIC_FILTER } from '../models/Article.js';
import Category from '../models/Category.js';
import { getSettings } from '../models/Settings.js';
import { env } from '../config/env.js';
import { articlePath } from '../utils/lang.js';

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const abs = (u) => (!u ? '' : /^https?:\/\//.test(u) ? u : `${env.SITE_URL}${u.startsWith('/') ? '' : '/'}${u}`);

export const seoRouter = Router();

seoRouter.get('/robots.txt', (_req, res) => {
  res.set('Cache-Control', 'public, max-age=3600, s-maxage=86400');
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /reporter\nDisallow: /account\nDisallow: /api/\nSitemap: ${env.SITE_URL}/sitemap.xml\n`);
});

seoRouter.get('/sitemap.xml', async (_req, res, next) => {
  try {
    const s = await getSettings();
    const editions = s.englishEdition === false ? [''] : ['', '/en'];
    const [articles, cats] = await Promise.all([
      Article.find({ ...PUBLIC_FILTER(), ...(s.englishEdition === false ? { language: 'hi' } : {}) }).select('slug language updatedAt').sort({ publishedAt: -1 }).limit(5000).lean(),
      Category.find({ active: true }).select('slug updatedAt').lean(),
    ]);
    const urls = [
      ...editions.flatMap((e) => [
        { loc: `${env.SITE_URL}${e || '/'}`, changefreq: 'always', priority: '1.0' },
        ...['latest', 'breaking', 'polls', 'events', 'districts', 'about', 'contact', ...(s.advertise?.enabled ? ['advertise'] : [])].map((p) => ({ loc: `${env.SITE_URL}${e}/${p}`, changefreq: 'hourly', priority: '0.6' })),
        ...cats.map((c) => ({ loc: `${env.SITE_URL}${e}/category/${c.slug}`, lastmod: c.updatedAt, changefreq: 'hourly', priority: '0.8' })),
      ]),
      ...articles.map((a) => ({ loc: `${env.SITE_URL}${articlePath(a)}`, lastmod: a.updatedAt, priority: '0.7' })),
    ];
    res.set('Cache-Control', 'public, max-age=0, s-maxage=900, stale-while-revalidate=86400');
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
        .map((u) => `<url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${new Date(u.lastmod).toISOString()}</lastmod>` : ''}${u.changefreq ? `<changefreq>${u.changefreq}</changefreq>` : ''}${u.priority ? `<priority>${u.priority}</priority>` : ''}</url>`)
        .join('\n')}\n</urlset>`,
    );
  } catch (e) {
    next(e);
  }
});

/**
 * Serves the built React app and injects per-page meta tags so social networks (WhatsApp, Facebook, X)
 * show the article headline, description and image when a link is shared.
 */
export function frontendHandler() {
  const backendDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
  const dist = path.resolve(backendDir, env.FRONTEND_DIST);
  const indexFile = path.join(dist, 'index.html');
  if (!fs.existsSync(indexFile)) {
    console.warn(`[seo] SERVE_FRONTEND is on but ${indexFile} was not found. Run "npm run build" in /frontend.`);
    return null;
  }
  const template = fs.readFileSync(indexFile, 'utf8');
  const r = Router();
  r.use(express.static(dist, { index: false, maxAge: '7d', setHeaders: (res, p) => { if (p.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache'); } }));
  r.get(/^(?!\/api\/).*/, async (req, res, next) => {
    try {
      const s = await getSettings();
      const en = /^\/en(\/|$)/.test(req.path) && s.englishEdition !== false;
      const base = en ? req.path.replace(/^\/en/, '') || '/' : req.path; // same page in the Hindi edition
      let meta = { title: en ? s.seoTitleEn : s.seoTitle, description: en ? s.seoDescriptionEn : s.seoDescription, image: abs('/og-image.png'), url: `${env.SITE_URL}${req.path}`, type: 'website' };
      let jsonLd = null;
      let lang = en ? 'en' : 'hi';
      // Edition pages exist in both languages; a story exists only in its own.
      let alternates = /^\/(admin|reporter|account)/.test(base) ? [] : [['hi', base], ...(s.englishEdition === false ? [] : [['en', `/en${base === '/' ? '' : base}`]])];
      const m = /^(?:\/en)?\/news\/([^/]+)/.exec(req.path);
      if (m) {
        const a = await Article.findOne({ slug: decodeURIComponent(m[1]), ...PUBLIC_FILTER() }).populate('author', 'name').lean();
        alternates = [];
        if (a) {
          lang = a.language || 'hi';
          meta = { title: `${a.seoTitle || a.title} | ${s.siteName}`, description: a.seoDescription || a.summary || '', image: abs(a.featuredImage) || meta.image, url: `${env.SITE_URL}${articlePath(a)}`, type: 'article' };
          jsonLd = { '@context': 'https://schema.org', '@type': 'NewsArticle', headline: a.title, description: a.summary, inLanguage: lang === 'en' ? 'en-IN' : 'hi-IN', image: [abs(a.featuredImage)].filter(Boolean), datePublished: a.publishedAt, dateModified: a.updatedAt, author: [{ '@type': 'Person', name: a.authorName || a.author?.name }], publisher: { '@type': 'Organization', name: s.siteName, logo: { '@type': 'ImageObject', url: abs('/logo-static.png') } }, mainEntityOfPage: meta.url };
        }
      }
      const tags = [
        `<meta name="description" content="${esc(meta.description)}">`,
        `<link rel="canonical" href="${esc(meta.url)}">`,
        `<meta property="og:site_name" content="${esc(s.siteName)}">`,
        `<meta property="og:type" content="${meta.type}">`,
        `<meta property="og:locale" content="${lang === 'en' ? 'en_IN' : 'hi_IN'}">`,
        ...alternates.map(([l, p]) => `<link rel="alternate" hreflang="${l}" href="${esc(`${env.SITE_URL}${p}`)}">`),
        ...(alternates.length ? [`<link rel="alternate" hreflang="x-default" href="${esc(`${env.SITE_URL}${base}`)}">`] : []),
        `<meta property="og:title" content="${esc(meta.title)}">`,
        `<meta property="og:description" content="${esc(meta.description)}">`,
        `<meta property="og:url" content="${esc(meta.url)}">`,
        `<meta property="og:image" content="${esc(meta.image)}">`,
        '<meta name="twitter:card" content="summary_large_image">',
        `<meta name="twitter:title" content="${esc(meta.title)}">`,
        `<meta name="twitter:description" content="${esc(meta.description)}">`,
        `<meta name="twitter:image" content="${esc(meta.image)}">`,
        jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>` : '',
      ].join('\n    ');
      const html = template
        .replace(/<html lang="[^"]*"/, `<html lang="${lang}"`)
        .replace(/<title>.*?<\/title>/s, `<title>${esc(meta.title)}</title>`)
        .replace(/<meta name="description"[^>]*>/, '')
        .replace('</head>', `    ${tags}\n  </head>`);
      // Browsers always revalidate; the CDN keeps the page (with its share-preview tags) for a few minutes.
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400');
      res.type('html').send(html);
    } catch (e) {
      next(e);
    }
  });
  return r;
}
