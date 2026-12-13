import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const { Schema } = mongoose;

const reporterSchema = new Schema(
  {
    reporterId: String, // e.g. UPJ-2026-0001 (assigned on approval)
    cardNo: String, // I-Card number printed on the ID card (set by admin, or auto-assigned on first issue)
    letterRefNo: String, // Ref. No. printed on the joining letter, e.g. UPJSN/2026/0012 (set by admin, or auto-assigned on first issue)
    fatherName: String,
    address: String,
    district: String,
    area: String, // reporting / coverage area
    designation: String,
    requestedDesignation: String,
    photo: String,
    bio: String,
    documents: [{ name: String, url: String, uploadedAt: { type: Date, default: Date.now } }],
    joiningDate: Date,
    validUpto: Date,
    showMobileOnCard: { type: Boolean, default: true },
    permissions: {
      directPublish: { type: Boolean, default: false },
      canEditPublished: { type: Boolean, default: false },
    },
    approvedAt: Date,
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    statusReason: String,
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, trim: true, lowercase: true },
    mobile: { type: String, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ['user', 'reporter', 'admin'], default: 'user' },
    status: {
      type: String,
      enum: ['pending', 'active', 'rejected', 'inactive', 'suspended', 'blocked'],
      default: 'active',
    },
    avatar: String,
    reporter: reporterSchema,
    notificationPrefs: {
      website: { type: Boolean, default: true },
      email: { type: Boolean, default: false },
    },
    tokenVersion: { type: Number, default: 0, select: false },
    resetTokenHash: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
    emailChange: {
      newEmail: String,
      tokenHash: { type: String, select: false },
      expires: Date,
    },
    lastLoginAt: Date,
    notificationsReadAt: Date, // broadcast notifications older than this count as read
    consentAt: Date,
  },
  { timestamps: true },
);

userSchema.index({ role: 1, status: 1, createdAt: -1 }); // admin user / reporter lists and counts
userSchema.index({ role: 1, createdAt: -1 });
userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: 'string' } } });
userSchema.index({ mobile: 1 }, { unique: true, partialFilterExpression: { mobile: { $type: 'string' } } });
userSchema.index(
  { 'reporter.reporterId': 1 },
  { unique: true, partialFilterExpression: { 'reporter.reporterId': { $type: 'string' } } },
);
userSchema.index(
  { 'reporter.cardNo': 1 },
  { unique: true, partialFilterExpression: { 'reporter.cardNo': { $type: 'string' } } },
);
userSchema.index(
  { 'reporter.letterRefNo': 1 },
  { unique: true, partialFilterExpression: { 'reporter.letterRefNo': { $type: 'string' } } },
);
userSchema.index({ 'reporter.district': 1 });

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = function comparePassword(plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.methods.toSafeJSON = function toSafeJSON() {
  const o = this.toObject({ versionKey: false });
  delete o.password;
  delete o.tokenVersion;
  delete o.resetTokenHash;
  delete o.resetTokenExpires;
  if (o.emailChange) delete o.emailChange.tokenHash;
  return o;
};

export default mongoose.model('User', userSchema);
