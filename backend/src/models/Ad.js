import mongoose from 'mongoose';

export const AD_POSITIONS = ['home_top', 'home_middle', 'sidebar', 'article', 'between', 'footer'];

const adSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: String,
    image: { type: String, required: true },
    link: String,
    position: { type: String, enum: AD_POSITIONS, required: true, index: true },
    device: { type: String, enum: ['all', 'desktop', 'mobile'], default: 'all' },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
    startAt: Date,
    endAt: Date,
    impressions: { type: Number, default: 0 },
    clicks: { type: Number, default: 0 },
  },
  { timestamps: true },
);

adSchema.index({ active: 1, order: 1 });

export default mongoose.model('Ad', adSchema);
