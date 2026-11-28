import mongoose from 'mongoose';

const { Schema } = mongoose;

const pollSchema = new Schema(
  {
    question: { type: String, required: true, trim: true },
    language: { type: String, enum: ['all', 'hi', 'en'], default: 'all' },
    description: String,
    options: [{ text: { type: String, required: true }, votes: { type: Number, default: 0 } }],
    startAt: { type: Date, default: Date.now },
    endAt: Date,
    status: { type: String, enum: ['draft', 'active', 'paused', 'closed', 'archived'], default: 'draft' },
    resultVisibility: { type: String, enum: ['always', 'after_vote', 'after_close'], default: 'after_vote' },
    requireLogin: { type: Boolean, default: false },
    totalVotes: { type: Number, default: 0 },
    showOnHome: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    closedAt: Date,
  },
  { timestamps: true },
);

pollSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model('Poll', pollSchema);

const voteSchema = new Schema(
  {
    poll: { type: Schema.Types.ObjectId, ref: 'Poll', required: true },
    option: { type: Schema.Types.ObjectId, required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User' },
    voterKey: { type: String, required: true },
    ip: String,
  },
  { timestamps: true },
);
voteSchema.index({ poll: 1, voterKey: 1 }, { unique: true });
voteSchema.index({ poll: 1, user: 1 }, { unique: true, partialFilterExpression: { user: { $type: 'objectId' } } });

export const Vote = mongoose.model('Vote', voteSchema);
