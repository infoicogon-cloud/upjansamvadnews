import mongoose from 'mongoose';

const popupSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['image', 'text'], default: 'image' },
    language: { type: String, enum: ['all', 'hi', 'en'], default: 'all' },
    title: { type: String, required: true },
    description: String,
    image: String,
    link: String,
    linkText: String,
    startAt: Date,
    endAt: Date,
    active: { type: Boolean, default: false },
    frequency: { type: String, enum: ['every', 'session', 'daily', 'once'], default: 'session' },
  },
  { timestamps: true },
);

export default mongoose.model('Popup', popupSchema);
