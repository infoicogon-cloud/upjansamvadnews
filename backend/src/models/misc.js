import mongoose from 'mongoose';

const { Schema } = mongoose;

// ---- Sequence counters (reporter IDs, card numbers, letter numbers)
const counterSchema = new Schema({ _id: String, seq: { type: Number, default: 0 } });
export const Counter = mongoose.model('Counter', counterSchema);
export async function nextSeq(name) {
  const c = await Counter.findByIdAndUpdate(name, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return c.seq;
}

// ---- Article views per day (IST calendar day), for the admin "views" chart
// No default on `views`: with a default, Mongoose adds it on upsert alongside $inc and MongoDB rejects the update as a conflict.
const dailyViewSchema = new Schema({ _id: String /* YYYY-MM-DD */, views: Number }, { versionKey: false });
export const DailyView = mongoose.model('DailyView', dailyViewSchema);
export const istDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);

// ---- Cached data from outside services (weather, market, cricket), shared by every server instance
const liveCacheSchema = new Schema({ _id: String, data: Schema.Types.Mixed, fetchedAt: Date }, { versionKey: false });
export const LiveCache = mongoose.model('LiveCache', liveCacheSchema);

// ---- Audit log
const auditSchema = new Schema(
  {
    actor: { type: Schema.Types.ObjectId, ref: 'User' },
    actorName: String,
    actorRole: String,
    action: String,
    entity: String,
    entityId: String,
    summary: String,
    details: Schema.Types.Mixed,
    ip: String,
  },
  { timestamps: true },
);
auditSchema.index({ createdAt: -1 });
auditSchema.index({ action: 1, createdAt: -1 });
auditSchema.index({ actor: 1, createdAt: -1 });
export const AuditLog = mongoose.model('AuditLog', auditSchema);

// ---- Reporter correction requests (official details: name, designation, district ...)
const correctionSchema = new Schema(
  {
    reporter: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    changes: Schema.Types.Mixed,
    reason: String,
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    adminNote: String,
    resolvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: Date,
  },
  { timestamps: true },
);
correctionSchema.index({ status: 1, createdAt: -1 });
correctionSchema.index({ reporter: 1, status: 1 });
export const CorrectionRequest = mongoose.model('CorrectionRequest', correctionSchema);

// ---- Contact form messages
const contactSchema = new Schema(
  {
    name: { type: String, required: true },
    email: String,
    mobile: String,
    subject: String,
    message: { type: String, required: true },
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
);
contactSchema.index({ read: 1, createdAt: -1 });
contactSchema.index({ createdAt: -1 });
export const ContactMessage = mongoose.model('ContactMessage', contactSchema);
