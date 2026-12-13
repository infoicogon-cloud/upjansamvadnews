import { z } from 'zod';
import mongoose from 'mongoose';
import Article, { cleanVideoUrl, youtubeId } from '../models/Article.js';
import Category from '../models/Category.js';
import { ApiError } from '../utils/ApiError.js';
import { cleanHtml, cleanText, stripHtml } from '../utils/html.js';
import { uniqueSlug } from '../utils/slug.js';

export const LIST_FIELDS = 'language title slug summary featuredImage category subcategory author authorName district location publishedAt isBreaking isFeatured videoUrl views status tags';

export const POPULATE = [
  { path: 'category', select: 'name nameEn slug' },
  { path: 'subcategory', select: 'name nameEn slug' },
  { path: 'author', select: 'name avatar reporter.photo reporter.designation reporter.district' },
];

const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid id');
const optStr = (max) => z.string().trim().max(max).optional().or(z.null().transform(() => undefined));

export const articleInput = z.object({
  language: z.enum(['hi', 'en'], { error: 'Choose Hindi or English' }).optional(),
  title: z.string().trim().min(5, 'Headline must be at least 5 characters').max(250),
  summary: optStr(600),
  content: z.string().max(300000).optional().default(''),
  category: objectId,
  subcategory: objectId.optional().or(z.literal('').transform(() => null)).nullable(),
  featuredImage: optStr(500),
  featuredImageCaption: optStr(300),
  images: z.array(z.string().max(500)).max(20).optional(),
  videoUrl: z.string().max(500).optional().or(z.null().transform(() => undefined))
    .transform((v) => (v == null ? v : cleanVideoUrl(v)))
    .refine((v) => !v || youtubeId(v), 'Enter a YouTube video link (youtube.com/watch?v=…, youtu.be/…, or a Shorts/Live link)'),
  location: optStr(150),
  district: optStr(80),
  tags: z.union([z.array(z.string()), z.string()]).optional()
    .transform((t) => (Array.isArray(t) ? t : (t || '').split(',')).map((s) => s.trim()).filter(Boolean).slice(0, 20)),
  seoTitle: optStr(200),
  seoDescription: optStr(400),
  // admin-only fields (ignored for reporters)
  slug: optStr(120),
  authorName: optStr(120),
  author: objectId.optional(),
  publishedAt: z.coerce.date().optional(),
  isBreaking: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  commentsEnabled: z.boolean().optional(),
  action: z.enum(['draft', 'submit', 'publish', 'save']).optional().default('draft'),
});

const ADMIN_ONLY = ['authorName', 'author', 'publishedAt', 'isBreaking', 'isFeatured', 'commentsEnabled', 'slug'];

/** Copies validated input onto an article document. */
export async function applyArticleInput(article, data, { isAdmin }) {
  const cat = await Category.findById(data.category);
  if (!cat) throw ApiError.badRequest('Select a valid category');
  // If a subcategory was picked as the main category, store its parent as the category.
  if (cat.parent) {
    article.category = cat.parent;
    article.subcategory = cat._id;
  } else {
    article.category = cat._id;
    article.subcategory = null;
    if (data.subcategory) {
      const sub = await Category.findById(data.subcategory);
      if (!sub || String(sub.parent) !== String(cat._id)) throw ApiError.badRequest('Subcategory does not belong to this category');
      article.subcategory = sub._id;
    }
  }
  const textFields = ['title', 'summary', 'featuredImage', 'featuredImageCaption', 'videoUrl', 'location', 'district', 'seoTitle', 'seoDescription'];
  for (const f of textFields) if (data[f] !== undefined) article[f] = f === 'featuredImage' || f === 'videoUrl' ? data[f] : cleanText(data[f]);
  if (data.language) article.language = data.language;
  article.content = cleanHtml(data.content || '');
  if (data.images) article.images = data.images;
  if (data.tags) article.tags = data.tags.map(cleanText);
  if (!article.summary) article.summary = stripHtml(article.content).slice(0, 220);

  if (isAdmin) {
    for (const f of ADMIN_ONLY) if (data[f] !== undefined && f !== 'slug') article[f] = typeof data[f] === 'string' ? cleanText(data[f]) : data[f];
    if (data.slug && data.slug !== article.slug) article.slug = await uniqueSlug(Article, data.slug, article._id);
  }
  if (!article.slug) article.slug = await uniqueSlug(Article, article.title, article._id);
}

export function assertSubmittable(article) {
  if (stripHtml(article.content).length < 30) throw ApiError.badRequest('Write the full news content (at least 30 characters) before submitting');
}
