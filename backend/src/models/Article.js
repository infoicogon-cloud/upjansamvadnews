import mongoose from 'mongoose';

const { Schema } = mongoose;

export const ARTICLE_STATUSES = ['draft', 'pending', 'correction', 'published', 'rejected', 'scheduled', 'unpublished', 'archived'];

const historySchema = new Schema(
  {
    action: String,
    status: String,
    by: { type: Schema.Types.ObjectId, ref: 'User' },
    byName: String,
    note: String,
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const articleSchema = new Schema(
  {
    language: { type: String, enum: ['hi', 'en'], default: 'hi' }, // edition the story belongs to
    title: { type: String, required: true, trim: true, maxlength: 250 },
    slug: { type: String, required: true, unique: true },
    summary: { type: String, maxlength: 600 },
    content: { type: String, default: '' },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    subcategory: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
    featuredImage: String,
    archivedAt: Date, // set by the automatic archive (services/archive.js); archived articles are hidden from the website
    featuredImageCaption: String,
    images: [String],
    videoUrl: String,
    hasVideo: { type: Boolean, default: false }, // set on save; lets the video section use an index
    location: String,
    district: String,
    tags: [{ type: String, trim: true }],
    seoTitle: String,
    seoDescription: String,
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    authorName: String, // optional byline override
    status: { type: String, enum: ARTICLE_STATUSES, default: 'draft' },
    reviewNote: String, // admin feedback / rejection reason
    publishedAt: { type: Date, default: Date.now }, // shown publication date (admin may change); future + scheduled = scheduled
    submittedAt: Date,
    isBreaking: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false },
    commentsEnabled: { type: Boolean, default: true },
    views: { type: Number, default: 0 },
    history: [historySchema],
  },
  { timestamps: true },
);

/*
 * Indexes follow the "equality → sort → range" order of the real queries, so each public page reads
 * only the stories it shows, however large the collection grows.
 * Public pages always filter by language + status 'published' and sort by publishedAt (newest first).
 */
const live = { partialFilterExpression: { status: 'published' } };
articleSchema.index({ language: 1, status: 1, publishedAt: -1 }); // home, latest, listings, sitemap
articleSchema.index({ language: 1, category: 1, publishedAt: -1 }, live); // category pages + home sections
articleSchema.index({ language: 1, subcategory: 1, publishedAt: -1 }, live); // sub-category pages
articleSchema.index({ language: 1, district: 1, publishedAt: -1 }, live); // district pages + district counts
articleSchema.index({ language: 1, tags: 1, publishedAt: -1 }, live); // tag pages
articleSchema.index({ language: 1, author: 1, publishedAt: -1 }, live); // author pages
articleSchema.index({ language: 1, publishedAt: -1 }, { partialFilterExpression: { status: 'published', isBreaking: true } }); // breaking ticker
articleSchema.index({ language: 1, publishedAt: -1 }, { name: 'featured_live', partialFilterExpression: { status: 'published', isFeatured: true } });
articleSchema.index({ language: 1, publishedAt: -1 }, { name: 'video_live', partialFilterExpression: { status: 'published', hasVideo: true } });
articleSchema.index({ status: 1, publishedAt: -1 }); // admin lists, scheduler (status 'scheduled' + due time)
articleSchema.index({ status: 1, views: -1 }); // admin "most read"
articleSchema.index({ status: 1, updatedAt: -1 }); // admin article list / approval queue
articleSchema.index({ author: 1, updatedAt: -1 }); // reporter "my articles"
articleSchema.index({ category: 1 }); // admin category filter / safe category delete
articleSchema.index({ subcategory: 1 });
// Full-text search (title weighted highest). 'none' = no stemming, so Hindi and English words both match exactly.
articleSchema.index(
  { language: 1, title: 'text', summary: 'text', tags: 'text', location: 'text', district: 'text' },
  { name: 'search_text', default_language: 'none', language_override: 'textLang', weights: { title: 10, tags: 6, location: 3, district: 3, summary: 2 } },
);

// Video links: strip invisible characters that come with copy-paste (zero-width spaces/joiners, BOM) and spaces.
// Only a recognisable YouTube link counts as a video (that is what the article page and video section can play).
export const cleanVideoUrl = (u) => String(u || '').replace(/[\u200B-\u200F\u2060\uFEFF\s]/g, '');
export const youtubeId = (u) => /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(cleanVideoUrl(u))?.[1] || null;

articleSchema.pre('save', function setFlags(next) {
  const url = cleanVideoUrl(this.videoUrl);
  this.videoUrl = url || undefined;
  this.hasVideo = Boolean(youtubeId(url));
  next();
});

articleSchema.methods.log = function log(action, user, note) {
  this.history.push({ action, status: this.status, by: user?._id, byName: user?.name, note });
  if (this.history.length > 100) this.history = this.history.slice(-100);
};

/** Published and live. Pass a language to limit to one edition. */
export const PUBLIC_FILTER = (lang) => ({ status: 'published', publishedAt: { $lte: new Date() }, ...(lang ? { language: lang } : {}) });

export default mongoose.model('Article', articleSchema);
