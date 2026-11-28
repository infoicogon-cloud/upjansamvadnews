import mongoose from 'mongoose';

const { Schema } = mongoose;

export const ARTICLE_STATUSES = ['draft', 'pending', 'correction', 'published', 'rejected', 'scheduled', 'unpublished'];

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
    featuredImageCaption: String,
    images: [String],
    videoUrl: String,
    location: String,
    district: { type: String, index: true },
    tags: [{ type: String, trim: true }],
    seoTitle: String,
    seoDescription: String,
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    authorName: String, // optional byline override
    status: { type: String, enum: ARTICLE_STATUSES, default: 'draft', index: true },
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

articleSchema.index({ status: 1, publishedAt: -1 });
articleSchema.index({ language: 1, status: 1, publishedAt: -1 });
articleSchema.index({ category: 1, status: 1, publishedAt: -1 });
articleSchema.index({ subcategory: 1, status: 1, publishedAt: -1 });
articleSchema.index({ author: 1, status: 1, updatedAt: -1 });
articleSchema.index({ tags: 1 });

articleSchema.methods.log = function log(action, user, note) {
  this.history.push({ action, status: this.status, by: user?._id, byName: user?.name, note });
  if (this.history.length > 100) this.history = this.history.slice(-100);
};

/** Published and live. Pass a language to limit to one edition. */
export const PUBLIC_FILTER = (lang) => ({ status: 'published', publishedAt: { $lte: new Date() }, ...(lang ? { language: lang } : {}) });

export default mongoose.model('Article', articleSchema);
