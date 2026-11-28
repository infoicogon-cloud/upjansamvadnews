import mongoose from 'mongoose';

const { Schema } = mongoose;

// Every generated ID card / joining letter is kept as a versioned snapshot so old versions remain available.
const issuedDocumentSchema = new Schema(
  {
    type: { type: String, enum: ['idcard', 'letter'], required: true },
    reporter: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    version: { type: Number, default: 1 },
    number: String, // card number or letter reference number
    data: Schema.Types.Mixed, // snapshot used to render the PDF
    isCurrent: { type: Boolean, default: true },
    issuedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

issuedDocumentSchema.index({ reporter: 1, type: 1, version: -1 });

export default mongoose.model('IssuedDocument', issuedDocumentSchema);
