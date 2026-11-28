import mongoose from 'mongoose';

const { Schema } = mongoose;

const notificationSchema = new Schema(
  {
    title: { type: String, required: true },
    message: String,
    link: String,
    type: { type: String, enum: ['general', 'article', 'poll', 'notice', 'status', 'comment'], default: 'general' },
    // all = everyone incl. visitors, users/reporters/admins = role based, user = a single recipient
    audience: { type: String, enum: ['all', 'users', 'reporters', 'admins', 'user'], default: 'all', index: true },
    recipient: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    readBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    expiresAt: Date,
  },
  { timestamps: true },
);
notificationSchema.index({ createdAt: -1 });

export default mongoose.model('Notification', notificationSchema);
