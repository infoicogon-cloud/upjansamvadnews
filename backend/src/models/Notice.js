import mongoose from 'mongoose';

const { Schema } = mongoose;

const noticeSchema = new Schema(
  {
    title: { type: String, required: true },
    description: String,
    kind: { type: String, enum: ['notice', 'event'], default: 'notice' },
    language: { type: String, enum: ['all', 'hi', 'en'], default: 'all' }, // edition for the public events page
    eventDate: Date,
    eventTime: String,
    venue: String,
    image: String,
    attachment: { name: String, url: String },
    priority: { type: String, enum: ['low', 'normal', 'high', 'urgent'], default: 'normal' },
    publishAt: { type: Date, default: Date.now },
    expiresAt: Date,
    audience: { type: String, enum: ['all', 'districts', 'reporters'], default: 'all' },
    districts: [String],
    reporters: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    showOnWebsite: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'inactive', 'archived'], default: 'active' },
    readBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

noticeSchema.index({ status: 1, publishAt: -1 });
noticeSchema.index({ status: 1, showOnWebsite: 1, eventDate: -1 });

export default mongoose.model('Notice', noticeSchema);
