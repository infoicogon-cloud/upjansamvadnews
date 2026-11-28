import mongoose from 'mongoose';

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'site', unique: true },
    dbVersion: { type: Number, default: 0 }, // see scripts/bootstrap.js
    // Branding & contact
    siteName: { type: String, default: 'UP Jansamvad News' },
    siteNameHi: { type: String, default: 'यूपी जनसंवाद न्यूज़' },
    tagline: { type: String, default: 'ख़बर आपकी, आवाज़ हमारी' },
    taglineEn: { type: String, default: 'Your news, our voice' },
    englishEdition: { type: Boolean, default: true }, // shows the English edition at /en and the language switch
    logo: { type: String, default: '/logo.png' },
    regNo: { type: String, default: 'UP-02-0020799' },
    address: { type: String, default: 'Head Office - Near Fire Station, Atrauli, Distt. Aligarh, UP - 202280' },
    phone: { type: String, default: '+91-7668417918' },
    email: { type: String, default: '' },
    whatsapp: { type: String, default: '' },
    social: {
      facebook: { type: String, default: 'https://www.facebook.com/upjansamvad.news' },
      x: { type: String, default: 'https://x.com/UpJansamvadnews' },
      instagram: { type: String, default: 'https://www.instagram.com/upjansamvadnews' },
      youtube: { type: String, default: 'https://www.youtube.com/@upjansamvadnews' },
    },
    aboutText: { type: String, default: '' },
    aboutTextEn: { type: String, default: '' },
    // SEO
    seoTitle: { type: String, default: 'UP Jansamvad News | यूपी जनसंवाद न्यूज़ - उत्तर प्रदेश की ताज़ा ख़बरें' },
    seoDescription: {
      type: String,
      default: 'उत्तर प्रदेश, अलीगढ़ और देश-दुनिया की ताज़ा हिंदी ख़बरें। राजनीति, अपराध, शिक्षा, खेल, मनोरंजन और ज़िलेवार समाचार - UP Jansamvad News पर।',
    },
    seoTitleEn: { type: String, default: 'UP Jansamvad News | Latest Uttar Pradesh and Aligarh News in English' },
    seoDescriptionEn: { type: String, default: 'Latest news from Uttar Pradesh, Aligarh and across India: politics, crime, education, sports and district news from UP Jansamvad News.' },
    seoKeywords: { type: String, default: 'UP news, Aligarh news, Hindi news, यूपी समाचार, अलीगढ़ समाचार' },
    // Features
    breakingTickerEnabled: { type: Boolean, default: true },
    commentsEnabled: { type: Boolean, default: true },
    commentAutoApprove: { type: Boolean, default: false },
    commentEditMinutes: { type: Number, default: 15 },
    pollRequireLogin: { type: Boolean, default: false },
    reporterSelfRegistration: { type: Boolean, default: true },
    userRegistration: { type: Boolean, default: true },
    editPublishedNeedsApproval: { type: Boolean, default: true },
    reporterEditableFields: { type: [String], default: ['mobile', 'address', 'bio', 'photo'] },
    notifyOnBreaking: { type: Boolean, default: true },
    // ID card
    idCard: {
      validityMonths: { type: Number, default: 12 },
      signatoryName: { type: String, default: 'Veeresh Kumar' },
      signatoryDesignation: { type: String, default: 'Chief Editor' },
      signatureImage: { type: String, default: '' },
      stampImage: { type: String, default: '' },
      footerLine: { type: String, default: '24x7 Hindi News Channel' },
      cardPrefix: { type: String, default: 'UPJ' },
    },
    // Joining letter
    letter: {
      refPrefix: { type: String, default: 'UPJSN' },
      subject: { type: String, default: 'Appointment / Joining Letter' },
      body: {
        type: String,
        default:
          'We are pleased to inform you that you have been appointed as {{designation}} of UP Jansamvad News for {{district}} district ({{area}}) with effect from {{joiningDate}}. Your Reporter ID is {{reporterId}}.\n\nYou are authorised to collect and report news for UP Jansamvad News within your assigned area. Your appointment is valid up to {{validUpto}} and may be renewed by the management.',
      },
      terms: {
        type: String,
        default:
          'You will follow the editorial guidelines and code of conduct of the organisation.\nNews must be factual, verified and free from personal bias.\nThe press identity card must be used only for professional news-gathering work.\nThe organisation may cancel this appointment at any time in case of misconduct.\nThe ID card and this letter must be returned on cessation of association.',
      },
      signatoryName: { type: String, default: 'Veeresh Kumar' },
      signatoryDesignation: { type: String, default: 'Chief Editor' },
    },
  },
  { timestamps: true },
);

const Settings = mongoose.model('Settings', settingsSchema);

let cache = null;
let cacheAt = 0;
export async function getSettings({ fresh = false } = {}) {
  if (!fresh && cache && Date.now() - cacheAt < 30_000) return cache;
  let s = await Settings.findOne({ key: 'site' });
  if (!s) s = await Settings.create({ key: 'site' });
  cache = s;
  cacheAt = Date.now();
  return s;
}
export function clearSettingsCache() {
  cache = null;
}

export default Settings;
