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
    // "Total views" counter on the website. Shown value = real article views + offset (the admin edits the shown value).
    viewCounter: {
      show: { type: Boolean, default: true },
      offset: { type: Number, default: 0 },
    },
    // Google Analytics 4: the website loads gtag.js only when a Measurement ID is set
    analytics: {
      gaId: { type: String, default: '', trim: true, uppercase: true, match: [/^(G-[A-Z0-9]{4,20})?$/, 'Google Analytics ID must look like G-XXXXXXXXXX'] },
      skipStaff: { type: Boolean, default: true }, // don't count visits by logged-in admins and reporters
    },
    // Live widgets: weather, Sensex/Nifty, gold/silver, cricket, rashifal
    live: {
      tickerEnabled: { type: Boolean, default: true }, // strip under the header on every page
      sidebarEnabled: { type: Boolean, default: true }, // cards in the home page sidebar
      weatherCity: { type: String, default: 'Aligarh' },
      cricketApiKey: { type: String, default: '' }, // CricketData.org key (private: never sent to the website)
      cricketRefreshMinutes: { type: Number, default: 15, min: 5, max: 240 },
      metalPremiumPct: { type: Number, default: 9, min: 0, max: 30 }, // import duty + GST on top of the international price
      goldManual: { type: Number, default: null }, // ₹ per 10 g, 24K; replaces the automatic rate when set
      silverManual: { type: Number, default: null }, // ₹ per kg
      metalManualUpdatedAt: Date,
    },
    // "अपना विज्ञापन प्रकाशित करें" (Advertise with us) page: payment details managed by the admin
    advertise: {
      enabled: { type: Boolean, default: false },
      intro: { type: String, default: 'यूपी जनसंवाद न्यूज़ पर अपना विज्ञापन प्रकाशित करें और पूरे उत्तर प्रदेश के पाठकों तक पहुंचें। नीचे दिए खाते में भुगतान करें और भुगतान का स्क्रीनशॉट व विज्ञापन सामग्री व्हाट्सऐप पर भेजें।' },
      introEn: { type: String, default: 'Publish your advertisement on UP Jansamvad News and reach readers across Uttar Pradesh. Pay to the account below, then send the payment screenshot and your ad material on WhatsApp.' },
      rates: { type: String, default: '' }, // one per line, e.g. "Home page banner (7 days) - ₹1,000"
      bankName: { type: String, default: '' },
      accountName: { type: String, default: '' },
      accountNumber: { type: String, default: '' },
      ifsc: { type: String, default: '' },
      branch: { type: String, default: '' },
      accountType: { type: String, default: '' },
      upiId: { type: String, default: '' },
      qrImage: { type: String, default: '' },
      whatsapp: { type: String, default: '' },
      phone: { type: String, default: '' },
      note: { type: String, default: '' },
    },
    // Automatic archive: published articles older than afterMonths are hidden from the website and their images deleted
    archive: {
      enabled: { type: Boolean, default: false },
      afterMonths: { type: Number, default: 12, min: 1, max: 120 },
    },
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
      // Own signature / stamp for the joining letter; empty = use the ID card's
      signatureImage: { type: String, default: '' },
      stampImage: { type: String, default: '' },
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
