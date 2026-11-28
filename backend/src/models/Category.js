import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true }, // display name (Hindi)
    nameEn: { type: String, trim: true }, // English name
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: String,
    descriptionEn: String,
    parent: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
    order: { type: Number, default: 0 },
    image: String,
    active: { type: Boolean, default: true },
    showInMenu: { type: Boolean, default: true },
    showOnHome: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export default mongoose.model('Category', categorySchema);
