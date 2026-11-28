import mongoose from 'mongoose';

const commentSchema = new mongoose.Schema(
  {
    article: { type: mongoose.Schema.Types.ObjectId, ref: 'Article', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true, maxlength: 2000 },
    status: { type: String, enum: ['pending', 'approved', 'rejected', 'hidden'], default: 'pending' },
    editedAt: Date,
    ip: String,
  },
  { timestamps: true },
);

commentSchema.index({ article: 1, status: 1, createdAt: -1 }); // comments under a story
commentSchema.index({ status: 1, createdAt: -1 }); // moderation queue
commentSchema.index({ user: 1, createdAt: -1 }); // "my comments"

export default mongoose.model('Comment', commentSchema);
