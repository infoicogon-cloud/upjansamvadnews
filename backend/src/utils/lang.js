export const LANGUAGES = ['hi', 'en'];

/** Edition requested by the website: ?lang=en for the English edition, Hindi otherwise. */
export const langOf = (req) => (req.query.lang === 'en' ? 'en' : 'hi');

/** Polls, popups and notices can target one edition or both ('all'). */
export const forLang = (lang) => ({ language: { $in: ['all', lang, null] } });

/** Public URL of an article in its own edition. */
export const articlePath = (a) => `${a.language === 'en' ? '/en' : ''}/news/${a.slug}`;
