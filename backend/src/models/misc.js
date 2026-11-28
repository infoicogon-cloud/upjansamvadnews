import mongoose from 'mongoose';

const { Schema } = mongoose;

// ---- Sequence counters (reporter IDs, card numbers, letter numbers)
const counterSchema = new Schema({ _id: String, seq: { type: Number, default: 0 } });
export const Counter = mongoose.model('Counter', counterSchema);
export async function nextSeq(name) {
  const c = await Counter.findByIdAndUpdate(name, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return c.seq;
}

// ---- Audit log
const auditSchema = new Schema(
  {
    actor: { type: Schema.Types.ObjectId, ref: 'User' },
    actorName: String,
    actorRole: String,
    action: { type: String, index: true },
    entity: String,
    entityId: String,
    summary: String,
    details: Schema.Types.Mixed,
    ip: String,
  },
  { timestamps: true },
);
auditSchema.index({ createdAt: -1 });
export const AuditLog = mongoose.model('AuditLog', auditSchema);

// ---- Reporter correction requests (official details: name, designation, district ...)
const correctionSchema = new Schema(
  {
    reporter: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    changes: Schema.Types.Mixed,
    reason: String,
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    adminNote: String,
    resolvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: Date,
  },
  { timestamps: true },
);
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
export const ContactMessage = mongoose.model('ContactMessage', contactSchema);
