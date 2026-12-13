import { Link, useLang, catName } from '../../i18n';
import { MapPin, Phone, Mail } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import SocialLinks from './SocialLinks';
import TotalViews from './TotalViews';
import AdSlot from '../news/AdSlot';

export default function Footer() {
  const { settings, categories } = useSite();
  const year = new Date().getFullYear();
  const { lang, t } = useLang();
  return (
    <footer className="mt-12">
      <div className="mx-auto max-w-7xl px-4"><AdSlot position="footer" className="mb-8" /></div>
      <div className="h-1.5 bg-marigold" />
      <div className="bg-ink text-white/80">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.1fr]">
          <div>
            <img src="/logo.png" alt={settings.siteName} className="h-16 w-auto bg-transparent" />
            <p className="mt-4 font-display text-2xl font-semibold text-white">{t(settings.tagline, settings.taglineEn || settings.tagline)}</p>
            <p className="mt-2 max-w-sm text-[0.95rem]">{t(`${settings.siteNameHi} — उत्तर प्रदेश और अलीगढ़ की ज़मीनी ख़बरें, सबसे पहले और सबसे सटीक।`, `${settings.siteName} brings you ground reports from Aligarh and across Uttar Pradesh, first and accurately.`)}</p>
            {settings.regNo && <p className="mt-3 text-sm text-white/60">Reg. No. {settings.regNo}</p>}
          </div>
          <div>
            <h2 className="mb-3 font-display text-xl font-semibold text-white">{t('श्रेणियां', 'Sections')}</h2>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[0.95rem]">
              {categories.map((c) => <li key={c._id}><Link to={`/category/${c.slug}`} className="hover:text-marigold">{catName(c, lang)}</Link></li>)}
            </ul>
          </div>
          <div>
            <h2 className="mb-3 font-display text-xl font-semibold text-white">{t('उपयोगी लिंक', 'Useful links')}</h2>
            <ul className="space-y-1.5 text-[0.95rem]">
              {[['/latest', t('ताज़ा ख़बरें', 'Latest news')], ['/breaking', t('ब्रेकिंग न्यूज़', 'Breaking news')], ['/districts', t('ज़िलेवार ख़बरें', 'District news')], ['/polls', t('पोल', 'Polls')], ['/events', t('सूचनाएं व कार्यक्रम', 'Notices & events')], ['/rashifal', t('राशिफल', 'Horoscope')], ['/market', t('बाज़ार व सोना-चांदी', 'Market & gold')], ['/weather', t('मौसम', 'Weather')], ['/cricket', t('क्रिकेट स्कोर', 'Cricket score')], ...(settings.advertiseEnabled ? [['/advertise', t('अपना विज्ञापन प्रकाशित करें', 'Advertise with us')]] : []), ['/reporter-register', t('रिपोर्टर बनें', 'Become a reporter')], ['/verify', t('रिपोर्टर आईडी सत्यापन', 'Verify a reporter ID')], ['/login', t('लॉग इन', 'Log in')]].map(([to, l]) => (
                <li key={to}><Link to={to} className="hover:text-marigold">{l}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="mb-3 font-display text-xl font-semibold text-white">{t('संपर्क', 'Contact')}</h2>
            <ul className="space-y-2.5 text-[0.95rem]">
              {settings.address && <li className="flex gap-2"><MapPin className="mt-1 size-4 shrink-0 text-marigold" />{settings.address}</li>}
              {settings.phone && <li className="flex gap-2"><Phone className="mt-1 size-4 shrink-0 text-marigold" /><a href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`} className="hover:text-white">{settings.phone}</a></li>}
              {settings.email && <li className="flex gap-2"><Mail className="mt-1 size-4 shrink-0 text-marigold" /><a href={`mailto:${settings.email}`} className="hover:text-white">{settings.email}</a></li>}
            </ul>
            <SocialLinks className="mt-4 -ml-1.5" itemClass="text-white/80 hover:bg-white/10 hover:text-white" iconClass="size-5" />
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-sm text-white/55 sm:flex-row">
            <div className="flex flex-col items-center gap-x-4 gap-y-1 sm:flex-row">
              <p>© {year} {settings.siteName}. {t('सर्वाधिकार सुरक्षित।', 'All rights reserved.')}</p>
              <TotalViews className="text-white/75" />
            </div>
            <ul className="flex flex-wrap gap-x-4 gap-y-1">
              {[['/about', t('हमारे बारे में', 'About us')], ['/contact', t('संपर्क', 'Contact')], ['/privacy', t('गोपनीयता नीति', 'Privacy policy')], ['/terms', t('नियम व शर्तें', 'Terms of use')]].map(([to, l]) => <li key={to}><Link to={to} className="hover:text-white">{l}</Link></li>)}
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
