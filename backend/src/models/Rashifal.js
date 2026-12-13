import mongoose from 'mongoose';

const { Schema } = mongoose;

// The 12 rashis in order (key, Hindi, English, symbol)
export const RASHIS = [
  ['mesh', 'मेष', 'Aries', '♈'], ['vrishabh', 'वृषभ', 'Taurus', '♉'], ['mithun', 'मिथुन', 'Gemini', '♊'], ['kark', 'कर्क', 'Cancer', '♋'],
  ['singh', 'सिंह', 'Leo', '♌'], ['kanya', 'कन्या', 'Virgo', '♍'], ['tula', 'तुला', 'Libra', '♎'], ['vrishchik', 'वृश्चिक', 'Scorpio', '♏'],
  ['dhanu', 'धनु', 'Sagittarius', '♐'], ['makar', 'मकर', 'Capricorn', '♑'], ['kumbh', 'कुंभ', 'Aquarius', '♒'], ['meen', 'मीन', 'Pisces', '♓'],
].map(([key, hi, en, symbol]) => ({ key, hi, en, symbol }));
export const RASHI_KEYS = RASHIS.map((r) => r.key);

// Daily rashifal written by the admin: one document per IST date (YYYY-MM-DD)
const rashifalSchema = new Schema(
  {
    date: { type: String, required: true, unique: true },
    items: [{ _id: false, sign: { type: String, enum: RASHI_KEYS }, text: String, textEn: String, lucky: String }],
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export default mongoose.model('Rashifal', rashifalSchema);
