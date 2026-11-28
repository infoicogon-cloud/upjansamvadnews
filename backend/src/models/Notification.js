import mongoose from 'mongoose';

const { Schema } = mongoose;

const notificationSchema = new Schema(
  {
    title: { type: String, required: true },
    message: String,
    link: String,
    type: { type: String, enum: ['general', 'article', 'poll', 'notice', 'status', 'comment'], default: 'general' },
    // all = everyone incl. visitors, users/reporters/admins = role based, user = a single recipient
    audience: { type: String, enum: ['all', 'users', 'reporters', 'admins', 'user'], default: 'all' },
    recipient: { type: Schema.Types.ObjectId, ref: 'User' },
    readBy: [{ type: Schema.Types.ObjectId, ref: 'User' }], // only used for personal (audience 'user') notifications
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    expiresAt: Date,
  },
  { timestamps: true },
);
notificationSchema.index({ audience: 1, createdAt: -1 }); // broadcast lists
notificationSchema.index({ recipient: 1, createdAt: -1 }, { partialFilterExpression: { audience: 'user' } }); // personal lists
notificationSchema.index({ createdAt: -1 });
notificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // expired notifications are deleted automatically

export default mongoose.model('Notification', notificationSchema);

/**
 * Which broadcast notifications a person has opened: one tiny document per (person, notification) instead of
 * a readBy array on the notification that would grow with every reader. Kept 120 days.
 */
const readSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  notification: { type: Schema.Types.ObjectId, ref: 'Notification', required: true },
  createdAt: { type: Date, default: Date.now },
});
readSchema.index({ user: 1, notification: 1 }, { unique: true });
readSchema.index({ createdAt: 1 }, { expireAfterSeconds: 120 * 86400 });
export const NotificationRead = mongoose.model('NotificationRead', readSchema);
