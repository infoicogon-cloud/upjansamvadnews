import { useState } from 'react';
import { useParams } from 'react-router';
import { Link, useLang, useLangNavigate } from '../../i18n';
import { toast } from 'sonner';
import { MapPin, Phone, Mail, ShieldCheck, ShieldAlert, Search } from 'lucide-react';
import { api, errMsg, mediaUrl } from '../../lib/api';
import { fmtDate } from '../../lib/format';
import { useFetch } from '../../lib/useFetch';
import { useSite } from '../../context/SiteContext';
import Seo from '../../components/news/Seo';
import SocialLinks from '../../components/layout/SocialLinks';
import { Button, Input, Textarea, Spinner } from '../../components/ui';

function Page({ title, children }) {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-6">
      <Seo title={title} />
      <div className="slant-rule"><h1 className="slant-tab text-[1.7rem]">{title}</h1></div>
      <div className="prose-news mt-6">{children}</div>
    </div>
  );
}

export function AboutPage() {
  const { settings } = useSite();
  const { isEn, t } = useLang();
  const custom = isEn ? settings.aboutTextEn : settings.aboutText;
  return (
    <Page title={t('हमारे बारे में', 'About us')}>
      {custom ? custom.split('\n').filter(Boolean).map((p) => <p key={p}>{p}</p>) : isEn ? (
        <>
          <p><strong>{settings.siteName}</strong> is a 24x7 news service from Uttar Pradesh with its head office in Atrauli, Aligarh district. We report the village, town and district stories that big headlines often miss.</p>
          <p>Our correspondents report from districts across the state. Every story is checked by our editorial team before it is published, so that you get accurate and balanced information.</p>
          <h2>{settings.taglineEn || settings.tagline}</h2>
          <p>If there is news around you, get in touch. If you want to work in journalism, <Link to="/reporter-register">apply to become a reporter</Link>.</p>
        </>
      ) : (
        <>
          <p><strong>{settings.siteNameHi} ({settings.siteName})</strong> उत्तर प्रदेश का एक 24x7 हिंदी समाचार माध्यम है, जिसका मुख्य कार्यालय अतरौली, ज़िला अलीगढ़ में है। हमारा उद्देश्य है गांव, कस्बे और ज़िले की वो ख़बरें आप तक पहुंचाना जो अक्सर बड़ी सुर्ख़ियों में छूट जाती हैं।</p>
          <p>हमारे संवाददाता प्रदेश के अलग-अलग ज़िलों से ज़मीनी रिपोर्टिंग करते हैं। हर ख़बर प्रकाशन से पहले संपादकीय टीम द्वारा जांची जाती है, ताकि आप तक सही और संतुलित जानकारी पहुंचे।</p>
          <h2>{settings.tagline}</h2>
          <p>अगर आपके आसपास कोई ख़बर है, तो हमसे संपर्क करें। अगर आप पत्रकारिता से जुड़ना चाहते हैं, तो <Link to="/reporter-register">रिपोर्टर के रूप में आवेदन करें</Link>।</p>
        </>
      )}
      {settings.regNo && <p className="text-sm text-muted">{t('पंजीकरण संख्या', 'Registration no.')}: {settings.regNo}</p>}
    </Page>
  );
}

export function ContactPage() {
  const { settings } = useSite();
  const { t } = useLang();
  const [form, setForm] = useState({ name: '', email: '', mobile: '', subject: '', message: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post('/public/contact', form);
      toast.success(data.message);
      setForm({ name: '', email: '', mobile: '', subject: '', message: '' });
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mx-auto max-w-5xl px-4 pt-6">
      <Seo title={t('संपर्क करें', 'Contact us')} />
      <div className="slant-rule"><h1 className="slant-tab text-[1.7rem]">{t('संपर्क करें', 'Contact us')}</h1></div>
      <div className="mt-6 grid gap-8 md:grid-cols-[1fr_1.3fr]">
        <div className="space-y-4 rounded-md bg-ink p-6 text-white/85">
          <p className="font-display text-2xl font-semibold text-white">{t(settings.siteNameHi, settings.siteName)}</p>
          {settings.address && <p className="flex gap-2"><MapPin className="mt-1 size-5 shrink-0 text-marigold" />{settings.address}</p>}
          {settings.phone && <p className="flex gap-2"><Phone className="mt-1 size-5 shrink-0 text-marigold" /><a href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`}>{settings.phone}</a></p>}
          {settings.email && <p className="flex gap-2"><Mail className="mt-1 size-5 shrink-0 text-marigold" /><a href={`mailto:${settings.email}`}>{settings.email}</a></p>}
          <SocialLinks className="-ml-1.5 pt-2" itemClass="text-white hover:bg-white/10" iconClass="size-5" />
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t('आपका नाम', 'Your name')} required value={form.name} onChange={set('name')} />
            <Input label={t('मोबाइल नंबर', 'Mobile number')} inputMode="tel" value={form.mobile} onChange={set('mobile')} />
          </div>
          <Input label={t('ईमेल', 'Email')} type="email" value={form.email} onChange={set('email')} />
          <Input label={t('विषय', 'Subject')} value={form.subject} onChange={set('subject')} />
          <Textarea label={t('संदेश', 'Message')} required rows={5} value={form.message} onChange={set('message')} hint={t('ख़बर की जानकारी, सुझाव या शिकायत लिखें', 'Share a news tip, suggestion or complaint')} />
          <Button type="submit" size="lg" loading={busy}>{t('संदेश भेजें', 'Send message')}</Button>
        </form>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  const { settings } = useSite();
  const { isEn } = useLang();
  if (isEn) {
    return (
      <Page title="Privacy policy">
        <p>{settings.siteName} takes the protection of your personal information seriously. This policy explains what we collect and how we use it.</p>
        <h2>What we collect</h2>
        <ul>
          <li>For a reader account: your name, email and/or mobile number.</li>
          <li>For a reporter application: name, father's name, address, district, photo and the required documents.</li>
          <li>An anonymous code in your browser so that a poll counts one vote per person.</li>
        </ul>
        <h2>How we use it</h2>
        <p>We use this information only to run your account, moderate comments, issue reporter ID cards and joining letters, and send you necessary notifications. We do not sell your information to anyone.</p>
        <h2>Security</h2>
        <p>Passwords are stored encrypted. Reporter documents can be seen only by authorised administrators.</p>
        <h2>Contact</h2>
        <p>To have your information changed or removed, <Link to="/contact">contact us</Link>.</p>
      </Page>
    );
  }
  return (
    <Page title="गोपनीयता नीति">
      <p>{settings.siteName} आपकी निजी जानकारी की सुरक्षा को गंभीरता से लेता है। यह नीति बताती है कि हम कौन सी जानकारी लेते हैं और उसका उपयोग कैसे करते हैं।</p>
      <h2>हम कौन सी जानकारी लेते हैं</h2>
      <ul>
        <li>पाठक खाते के लिए: नाम, ईमेल और/या मोबाइल नंबर।</li>
        <li>रिपोर्टर आवेदन के लिए: नाम, पिता का नाम, पता, ज़िला, फ़ोटो और आवश्यक दस्तावेज़।</li>
        <li>पोल में दोबारा वोटिंग रोकने के लिए आपके ब्राउज़र में एक गुमनाम पहचान कोड।</li>
      </ul>
      <h2>जानकारी का उपयोग</h2>
      <p>यह जानकारी केवल खाता चलाने, टिप्पणियों के मॉडरेशन, रिपोर्टर पहचान पत्र व नियुक्ति पत्र बनाने और ज़रूरी सूचनाएं भेजने के लिए उपयोग होती है। हम आपकी जानकारी किसी तीसरे पक्ष को नहीं बेचते।</p>
      <h2>सुरक्षा</h2>
      <p>पासवर्ड एन्क्रिप्टेड रूप में रखे जाते हैं। रिपोर्टर के दस्तावेज़ केवल अधिकृत एडमिन देख सकते हैं।</p>
      <h2>संपर्क</h2>
      <p>अपनी जानकारी हटवाने या बदलवाने के लिए <Link to="/contact">संपर्क करें</Link>।</p>
    </Page>
  );
}

export function TermsPage() {
  const { isEn } = useLang();
  if (isEn) {
    return (
      <Page title="Terms of use">
        <p>By using this website you agree to the rules below.</p>
        <ul>
          <li>Content on this website may not be copied for commercial use without permission.</li>
          <li>Abusive, inflammatory, misleading or illegal comments are not allowed. Such comments may be removed and the account blocked.</li>
          <li>A reader account does not make you a reporter. To submit news you need to apply as a reporter and be approved by an administrator.</li>
          <li>Reporters follow the organisation's editorial policy and code of conduct. The press ID card is for professional work only.</li>
          <li>Poll results show readers' opinions; they are not a scientific survey.</li>
        </ul>
      </Page>
    );
  }
  return (
    <Page title="नियम व शर्तें">
      <p>इस वेबसाइट का उपयोग करके आप नीचे दिए गए नियमों से सहमत होते हैं।</p>
      <ul>
        <li>वेबसाइट की सामग्री बिना अनुमति के व्यावसायिक उपयोग के लिए कॉपी नहीं की जा सकती।</li>
        <li>टिप्पणियों में अभद्र, भड़काऊ, भ्रामक या अवैध सामग्री की अनुमति नहीं है। ऐसी टिप्पणियां हटाई जा सकती हैं और खाता ब्लॉक किया जा सकता है।</li>
        <li>पाठक खाता रिपोर्टर का अधिकार नहीं देता। ख़बर भेजने के लिए अलग से रिपोर्टर आवेदन और एडमिन की मंज़ूरी ज़रूरी है।</li>
        <li>रिपोर्टर संस्था की संपादकीय नीति और आचार संहिता का पालन करेंगे। प्रेस पहचान पत्र का उपयोग केवल पेशेवर काम के लिए होगा।</li>
        <li>पोल के नतीजे पाठकों की राय दर्शाते हैं, यह कोई वैज्ञानिक सर्वेक्षण नहीं है।</li>
      </ul>
    </Page>
  );
}

export function VerifyPage() {
  const { id } = useParams();
  const { t } = useLang();
  const nav = useLangNavigate();
  const [q, setQ] = useState(id || '');
  const { data, loading, error } = useFetch(id ? `/public/verify/${encodeURIComponent(id)}` : null);
  const r = data?.reporter;
  return (
    <div className="mx-auto max-w-xl px-4 pt-6">
      <Seo title={t('रिपोर्टर आईडी सत्यापन', 'Verify a reporter ID')} noindex />
      <div className="slant-rule"><h1 className="slant-tab text-[1.7rem]">{t('रिपोर्टर आईडी सत्यापन', 'Verify a reporter ID')}</h1></div>
      <p className="mt-3 text-ink-2">{t('पहचान पत्र पर लिखी रिपोर्टर आईडी डालें या कार्ड का QR कोड स्कैन करें।', 'Enter the Reporter ID printed on the card, or scan the QR code on it.')}</p>
      <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (q.trim()) nav(`/verify/${encodeURIComponent(q.trim().toUpperCase())}`); }}>
        <label htmlFor="rid" className="sr-only">Reporter ID</label>
        <input id="rid" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('जैसे UPJ-2026-0001', 'e.g. UPJ-2026-0001')} className="input h-11 flex-1 uppercase" />
        <Button type="submit" size="lg" icon={Search}>{t('जांचें', 'Check')}</Button>
      </form>
      {loading && <Spinner />}
      {error && <p className="mt-6 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800"><ShieldAlert className="size-5" />{t('इस आईडी का कोई रिपोर्टर नहीं मिला।', 'No reporter was found with this ID.')}</p>}
      {r && (
        <div className="mt-6 overflow-hidden rounded-md border border-line">
          <div className={r.valid ? 'flex items-center gap-2 bg-emerald-600 px-4 py-2.5 font-semibold text-white' : 'flex items-center gap-2 bg-red-700 px-4 py-2.5 font-semibold text-white'}>
            {r.valid ? <ShieldCheck className="size-5" /> : <ShieldAlert className="size-5" />}
            {r.valid ? t('मान्य रिपोर्टर — यह पहचान पत्र सही है', 'Valid reporter: this ID card is genuine') : t('यह पहचान पत्र अभी मान्य नहीं है', 'This ID card is not valid at the moment')}
          </div>
          <div className="flex gap-4 p-4">
            {r.photo && <img src={mediaUrl(r.photo)} alt={r.name} className="h-28 w-24 rounded object-cover" />}
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[0.95rem]">
              <dt className="text-muted">{t('नाम', 'Name')}</dt><dd className="font-semibold">{r.name}</dd>
              <dt className="text-muted">{t('आईडी', 'ID')}</dt><dd>{r.reporterId}</dd>
              <dt className="text-muted">{t('पद', 'Designation')}</dt><dd>{r.designation}</dd>
              <dt className="text-muted">{t('ज़िला', 'District')}</dt><dd>{r.district}{r.area ? ` (${r.area})` : ''}</dd>
              {r.validUpto && <><dt className="text-muted">{t('वैधता', 'Valid until')}</dt><dd>{t(`${fmtDate(r.validUpto)} तक`, fmtDate(r.validUpto))}</dd></>}
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
