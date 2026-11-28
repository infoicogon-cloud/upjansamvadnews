/**
 * Demo content for trying the site locally. Every demo item is tagged "demo".
 *   npm run seed:demo          -> add demo reporter, articles, poll, notice
 *   npm run seed:demo:clear    -> remove all demo content
 * Remove demo content before going live.
 */
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { ensureBaseData } from './bootstrap.js';
import Article from '../models/Article.js';
import Category from '../models/Category.js';
import User from '../models/User.js';
import Poll, { Vote } from '../models/Poll.js';
import Notice from '../models/Notice.js';
import Comment from '../models/Comment.js';
import { generateReporterId } from '../utils/people.js';

const DEMO_EMAIL = 'demo.reporter@example.com';

await connectDB();
await ensureBaseData();

if (process.argv.includes('--clear')) {
  const arts = await Article.find({ tags: 'demo' }).select('_id');
  await Comment.deleteMany({ article: { $in: arts.map((a) => a._id) } });
  await Article.deleteMany({ tags: 'demo' });
  const polls = await Poll.find({ description: /\[demo\]/ }).select('_id');
  await Vote.deleteMany({ poll: { $in: polls.map((p) => p._id) } });
  await Poll.deleteMany({ description: /\[demo\]/ });
  await Notice.deleteMany({ description: /\[demo\]/ });
  await User.deleteMany({ email: { $in: [DEMO_EMAIL, 'demo.user@example.com'] } });
  console.log('[demo] Demo content removed.');
  await mongoose.disconnect();
  process.exit(0);
}

const cat = async (slug) => Category.findOne({ slug });
let reporter = await User.findOne({ email: DEMO_EMAIL });
if (!reporter) {
  reporter = await User.create({
    name: 'Demo Reporter', email: DEMO_EMAIL, mobile: '9000000001', password: 'Reporter@123', role: 'reporter', status: 'active',
    reporter: { reporterId: await generateReporterId(), fatherName: 'Demo Father', address: 'Atrauli, Aligarh', district: 'Aligarh', area: 'Atrauli', designation: 'District Reporter', joiningDate: new Date(), validUpto: new Date(Date.now() + 365 * 864e5), approvedAt: new Date(), permissions: { directPublish: false } },
  });
}
if (!(await User.exists({ email: 'demo.user@example.com' }))) {
  await User.create({ name: 'Demo User', email: 'demo.user@example.com', password: 'User@1234', role: 'user', status: 'active' });
}

const P = (t) => `<p>${t}</p>`;
const body = (lead) => [
  P(lead),
  P('स्थानीय प्रशासन के अनुसार इस विषय पर संबंधित विभागों के साथ बैठक की गई और आगे की रूपरेखा तय की गई। अधिकारियों ने कहा कि आम लोगों की सुविधा को ध्यान में रखते हुए काम समयबद्ध तरीके से पूरा किया जाएगा।'),
  '<h3>लोगों ने क्या कहा</h3>',
  P('क्षेत्र के लोगों ने इस पहल का स्वागत किया। उनका कहना है कि लंबे समय से इसकी ज़रूरत महसूस की जा रही थी और अब उम्मीद है कि हालात बेहतर होंगे।'),
  '<blockquote>“हम चाहते हैं कि यह काम ज़मीनी स्तर पर दिखे और हर गांव तक पहुंचे।”</blockquote>',
  P('(यह एक नमूना ख़बर है, जिसे वेबसाइट का डिज़ाइन और फ़ीचर दिखाने के लिए जोड़ा गया है।)'),
].join('');

const items = [
  ['uttar-pradesh', 'प्रदेश में नई सड़क परियोजनाओं को मंज़ूरी, ग्रामीण इलाकों को मिलेगा सीधा फ़ायदा', 'Lucknow', true, true],
  ['district-news', 'अतरौली में स्वच्छता अभियान शुरू, नगर पालिका ने घर-घर कूड़ा उठाने की व्यवस्था की', 'Aligarh', true, false, 'atrauli'],
  ['politics', 'पंचायत चुनाव की तैयारियां तेज़, मतदाता सूची के पुनरीक्षण का काम शुरू', 'Aligarh', false, true],
  ['crime', 'बाइक चोरी गिरोह का पर्दाफ़ाश, पुलिस ने पांच वाहन बरामद किए', 'Aligarh', true, false, 'aligarh'],
  ['education', 'बोर्ड परीक्षा की समय-सारिणी जारी, छात्रों को मिलेगा पर्याप्त तैयारी का समय', 'Prayagraj', false, true],
  ['health', 'ज़िला अस्पताल में नई डायलिसिस यूनिट शुरू, मरीज़ों को अब बाहर नहीं जाना पड़ेगा', 'Aligarh', false, false, 'aligarh'],
  ['sports', 'ज़िला स्तरीय कबड्डी प्रतियोगिता में अतरौली की टीम ने जीता ख़िताब', 'Aligarh', false, true],
  ['entertainment', 'लोक संगीत महोत्सव में कलाकारों ने बांधा समां, देर रात तक जमे रहे दर्शक', 'Agra', false, false],
  ['business-technology', 'किसानों के लिए नया मोबाइल ऐप, मंडी भाव और मौसम की जानकारी एक जगह', 'Lucknow', false, false],
  ['national', 'देशभर में डिजिटल भुगतान का नया रिकॉर्ड, छोटे शहरों में तेज़ी से बढ़ा चलन', 'New Delhi', false, false],
  ['international', 'जलवायु सम्मेलन में विकासशील देशों ने रखी वित्तीय सहायता की मांग', 'Geneva', false, false],
  ['uttar-pradesh', 'गन्ना किसानों के बकाया भुगतान के लिए मिलों को सख़्त निर्देश', 'Meerut', false, false],
  ['district-news', 'अलीगढ़ में जल निकासी के लिए नया नाला निर्माण, बरसात में जलभराव से मिलेगी राहत', 'Aligarh', false, false, 'aligarh'],
  ['crime', 'साइबर ठगी से बचने के लिए पुलिस ने चलाया जागरूकता अभियान', 'Hathras', false, false],
  ['education', 'सरकारी स्कूलों में स्मार्ट क्लास, बच्चों की पढ़ाई में दिख रहा बदलाव', 'Aligarh', false, false],
  ['health', 'मौसम बदलते ही बढ़े वायरल बुख़ार के मामले, डॉक्टरों ने दी सावधानी की सलाह', 'Mathura', false, false],
  ['politics', 'विकास कार्यों की समीक्षा बैठक, अधूरे प्रोजेक्ट जल्द पूरे करने के निर्देश', 'Lucknow', false, false],
  ['sports', 'युवा क्रिकेट लीग का आगाज़, बारह टीमें ले रहीं हिस्सा', 'Kanpur Nagar', false, false],
  ['uttar-pradesh', 'एक्सप्रेसवे पर सफ़र होगा और सुरक्षित, लगाए जाएंगे नए कैमरे', 'Agra', false, false],
  ['business-technology', 'स्थानीय ताला उद्योग को मिला बड़ा निर्यात ऑर्डर, कारीगरों में ख़ुशी', 'Aligarh', false, true],
  ['entertainment', 'क्षेत्रीय फ़िल्म की शूटिंग ब्रज क्षेत्र में, स्थानीय कलाकारों को मिला मौका', 'Mathura', false, false],
  ['district-news', 'अतरौली तहसील दिवस में 40 शिकायतें आईं, 12 का मौके पर निस्तारण', 'Aligarh', true, false, 'atrauli'],
];

const existing = await Article.countDocuments({ tags: 'demo', language: { $ne: 'en' } });
if (existing) {
  console.log(`[demo] ${existing} demo articles already exist. Run "npm run seed:demo:clear" first to recreate.`);
} else {
  let i = 0;
  for (const [catSlug, title, district, breaking, featured, subSlug] of items) {
    // eslint-disable-next-line no-await-in-loop
    const c = await cat(catSlug);
    // eslint-disable-next-line no-await-in-loop
    const sub = subSlug ? await cat(subSlug) : null;
    if (!c) continue;
    const publishedAt = new Date(Date.now() - i * 47 * 60 * 1000);
    // eslint-disable-next-line no-await-in-loop
    await Article.create({
      language: 'hi',
      title,
      slug: `demo-news-${i + 1}`,
      summary: `${title.split(',')[0]} — पूरी जानकारी के लिए पढ़ें यह रिपोर्ट।`,
      content: body(`${district} से मिली जानकारी के अनुसार ${title}।`),
      category: c._id,
      subcategory: sub?._id || null,
      featuredImage: `https://picsum.photos/seed/upj${i + 7}/1200/675`,
      district,
      location: district,
      tags: ['demo', c.nameEn],
      author: reporter._id,
      status: 'published',
      publishedAt,
      isBreaking: Boolean(breaking),
      isFeatured: Boolean(featured),
      views: Math.floor(Math.random() * 900),
      videoUrl: i % 7 === 3 ? 'https://www.youtube.com/watch?v=ysz5S6PUM-U' : undefined,
      history: [{ action: 'published (demo seed)', status: 'published', at: new Date() }],
    });
    i += 1;
  }
  console.log(`[demo] ${i} demo articles created.`);
}

// English edition demo stories (shown at /en)
const enBody = (lead) => [
  P(lead),
  P('Officials said a meeting was held with the departments concerned and a timeline was agreed. The work will be completed in phases so that residents face as little inconvenience as possible.'),
  '<h3>What residents said</h3>',
  P('People in the area welcomed the move, saying it had been needed for a long time and that they hope to see a visible difference on the ground.'),
  '<blockquote>“We want this work to reach every village, not just the main roads.”</blockquote>',
  P('(This is a sample story added to show the design and features of the website.)'),
].join('');
const enItems = [
  ['uttar-pradesh', 'State approves new rural road projects, villages to get all-weather connectivity', 'Lucknow', true, true],
  ['district-news', 'Atrauli launches door-to-door waste collection under cleanliness drive', 'Aligarh', true, false, 'atrauli'],
  ['crime', 'Police bust bike theft gang in Aligarh, five vehicles recovered', 'Aligarh', true, true, 'aligarh'],
  ['education', 'Board exam timetable released, students get extra preparation time', 'Prayagraj', false, true],
  ['health', 'District hospital opens new dialysis unit for kidney patients', 'Aligarh', false, false, 'aligarh'],
  ['sports', 'Atrauli team wins district-level kabaddi championship', 'Aligarh', false, false],
  ['politics', 'Panchayat poll preparations begin with revision of voter lists', 'Aligarh', false, false],
  ['business-technology', 'Aligarh lock makers win large export order, artisans celebrate', 'Aligarh', false, false],
  ['national', 'Digital payments hit a new record as small towns join the trend', 'New Delhi', false, false],
  ['entertainment', 'Folk music festival in Agra draws crowds late into the night', 'Agra', false, false],
];
if (await Article.exists({ tags: 'demo', language: 'en' })) {
  console.log('[demo] English demo articles already exist.');
} else {
  let j = 0;
  for (const [catSlug, title, district, breaking, featured, subSlug] of enItems) {
    // eslint-disable-next-line no-await-in-loop
    const c = await cat(catSlug);
    // eslint-disable-next-line no-await-in-loop
    const sub = subSlug ? await cat(subSlug) : null;
    if (!c) continue;
    // eslint-disable-next-line no-await-in-loop
    await Article.create({
      language: 'en',
      title,
      slug: `demo-english-news-${j + 1}`,
      summary: `${title.split(',')[0]}. Read the full report.`,
      content: enBody(`According to information received from ${district}, ${title.charAt(0).toLowerCase()}${title.slice(1)}.`),
      category: c._id,
      subcategory: sub?._id || null,
      featuredImage: `https://picsum.photos/seed/upjen${j + 3}/1200/675`,
      district,
      location: district,
      tags: ['demo', c.nameEn],
      author: reporter._id,
      status: 'published',
      publishedAt: new Date(Date.now() - j * 53 * 60 * 1000),
      isBreaking: Boolean(breaking),
      isFeatured: Boolean(featured),
      views: Math.floor(Math.random() * 600),
      history: [{ action: 'published (demo seed)', status: 'published', at: new Date() }],
    });
    j += 1;
  }
  console.log(`[demo] ${j} English demo articles created.`);
}

if (!(await Poll.exists({ description: /\[demo\]/ }))) {
  await Poll.create({ question: 'क्या आपके इलाके में सड़कों की हालत पिछले साल से बेहतर हुई है?', description: '[demo]', language: 'hi', options: [{ text: 'हां, काफ़ी बेहतर' }, { text: 'थोड़ा सुधार हुआ' }, { text: 'कोई बदलाव नहीं' }, { text: 'और ख़राब हुई' }], status: 'active', resultVisibility: 'after_vote' });
  await Poll.create({ question: 'क्या स्कूलों में स्मार्ट क्लास से पढ़ाई बेहतर हुई है?', description: '[demo]', language: 'hi', options: [{ text: 'हां', votes: 132 }, { text: 'नहीं', votes: 41 }, { text: 'कह नहीं सकते', votes: 27 }], totalVotes: 200, status: 'closed', closedAt: new Date(), endAt: new Date() });
}
if (!(await Poll.exists({ description: /\[demo\]/, language: 'en' }))) {
  await Poll.create({ question: 'Have roads in your area improved since last year?', description: '[demo]', language: 'en', options: [{ text: 'Yes, a lot better' }, { text: 'A little better' }, { text: 'No change' }, { text: 'Worse' }], status: 'active', resultVisibility: 'after_vote' });
}
if (!(await Notice.exists({ description: /\[demo\]/ }))) {
  await Notice.create({ title: 'ज़िला संवाददाताओं की मासिक बैठक', description: 'सभी संवाददाता समय पर पहुंचें और अपनी मासिक रिपोर्ट साथ लाएं। [demo]', kind: 'event', eventDate: new Date(Date.now() + 5 * 864e5), eventTime: '11:00 AM', venue: 'मुख्य कार्यालय, अतरौली', priority: 'high', audience: 'all', showOnWebsite: true, language: 'hi' });
}

console.log('\n[demo] Demo logins:\n  Reporter: demo.reporter@example.com / Reporter@123\n  User:     demo.user@example.com / User@1234\n');
await mongoose.disconnect();
