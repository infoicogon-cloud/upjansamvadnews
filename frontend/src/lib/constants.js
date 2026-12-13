export const UP_DISTRICTS = [
  ['Agra', 'आगरा'], ['Aligarh', 'अलीगढ़'], ['Ambedkar Nagar', 'अंबेडकर नगर'], ['Amethi', 'अमेठी'], ['Amroha', 'अमरोहा'],
  ['Auraiya', 'औरैया'], ['Ayodhya', 'अयोध्या'], ['Azamgarh', 'आजमगढ़'], ['Baghpat', 'बागपत'], ['Bahraich', 'बहराइच'],
  ['Ballia', 'बलिया'], ['Balrampur', 'बलरामपुर'], ['Banda', 'बांदा'], ['Barabanki', 'बाराबंकी'], ['Bareilly', 'बरेली'],
  ['Basti', 'बस्ती'], ['Bhadohi', 'भदोही'], ['Bijnor', 'बिजनौर'], ['Budaun', 'बदायूं'], ['Bulandshahr', 'बुलंदशहर'],
  ['Chandauli', 'चंदौली'], ['Chitrakoot', 'चित्रकूट'], ['Deoria', 'देवरिया'], ['Etah', 'एटा'], ['Etawah', 'इटावा'],
  ['Farrukhabad', 'फर्रुखाबाद'], ['Fatehpur', 'फतेहपुर'], ['Firozabad', 'फिरोजाबाद'], ['Gautam Buddh Nagar', 'गौतम बुद्ध नगर'], ['Ghaziabad', 'गाजियाबाद'],
  ['Ghazipur', 'गाजीपुर'], ['Gonda', 'गोंडा'], ['Gorakhpur', 'गोरखपुर'], ['Hamirpur', 'हमीरपुर'], ['Hapur', 'हापुड़'],
  ['Hardoi', 'हरदोई'], ['Hathras', 'हाथरस'], ['Jalaun', 'जालौन'], ['Jaunpur', 'जौनपुर'], ['Jhansi', 'झांसी'],
  ['Kannauj', 'कन्नौज'], ['Kanpur Dehat', 'कानपुर देहात'], ['Kanpur Nagar', 'कानपुर नगर'], ['Kasganj', 'कासगंज'], ['Kaushambi', 'कौशांबी'],
  ['Kushinagar', 'कुशीनगर'], ['Lakhimpur Kheri', 'लखीमपुर खीरी'], ['Lalitpur', 'ललितपुर'], ['Lucknow', 'लखनऊ'], ['Maharajganj', 'महराजगंज'],
  ['Mahoba', 'महोबा'], ['Mainpuri', 'मैनपुरी'], ['Mathura', 'मथुरा'], ['Mau', 'मऊ'], ['Meerut', 'मेरठ'],
  ['Mirzapur', 'मिर्जापुर'], ['Moradabad', 'मुरादाबाद'], ['Muzaffarnagar', 'मुजफ्फरनगर'], ['Pilibhit', 'पीलीभीत'], ['Pratapgarh', 'प्रतापगढ़'],
  ['Prayagraj', 'प्रयागराज'], ['Raebareli', 'रायबरेली'], ['Rampur', 'रामपुर'], ['Saharanpur', 'सहारनपुर'], ['Sambhal', 'संभल'],
  ['Sant Kabir Nagar', 'संत कबीर नगर'], ['Shahjahanpur', 'शाहजहांपुर'], ['Shamli', 'शामली'], ['Shravasti', 'श्रावस्ती'], ['Siddharthnagar', 'सिद्धार्थनगर'],
  ['Sitapur', 'सीतापुर'], ['Sonbhadra', 'सोनभद्र'], ['Sultanpur', 'सुल्तानपुर'], ['Unnao', 'उन्नाव'], ['Varanasi', 'वाराणसी'],
].map(([en, hi]) => ({ en, hi }));

export const districtHi = (en) => UP_DISTRICTS.find((d) => d.en === en)?.hi || en;
/** District name in the edition's language (stored in English). */
export const districtName = (en, lang) => (lang === 'en' ? en : districtHi(en));

export const ARTICLE_STATUS = {
  draft: { label: 'Draft', tone: 'zinc' },
  pending: { label: 'Pending review', tone: 'amber' },
  correction: { label: 'Correction required', tone: 'orange' },
  published: { label: 'Published', tone: 'green' },
  rejected: { label: 'Rejected', tone: 'red' },
  scheduled: { label: 'Scheduled', tone: 'blue' },
  unpublished: { label: 'Unpublished', tone: 'zinc' },
  archived: { label: 'Archived', tone: 'zinc' },
};

export const ACCOUNT_STATUS = {
  pending: { label: 'Pending', tone: 'amber' },
  active: { label: 'Active', tone: 'green' },
  rejected: { label: 'Rejected', tone: 'red' },
  inactive: { label: 'Inactive', tone: 'zinc' },
  suspended: { label: 'Suspended', tone: 'orange' },
  blocked: { label: 'Blocked', tone: 'red' },
};

export const AD_POSITIONS = {
  home_top: 'Homepage top',
  home_middle: 'Homepage middle',
  sidebar: 'Sidebar',
  article: 'Article page',
  between: 'Between content',
  footer: 'Footer',
};

export const DESIGNATIONS = ['Reporter', 'District Reporter', 'Tehsil Reporter', 'Block Reporter', 'Bureau Chief', 'Crime Reporter', 'Photo Journalist', 'Camera Person', 'Sub Editor', 'Editor', 'Chief Editor'];
