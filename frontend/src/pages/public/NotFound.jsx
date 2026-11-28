import { Link, useLang } from '../../i18n';
import Seo from '../../components/news/Seo';

export default function NotFound({ message }) {
  const { t } = useLang();
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <Seo title={t('पेज नहीं मिला', 'Page not found')} noindex />
      <p className="font-display text-[6rem] font-bold leading-none text-brand">404</p>
      <h1 className="mt-2 font-display text-3xl font-semibold">{t('पेज नहीं मिला', 'Page not found')}</h1>
      <p className="mt-2 text-muted">{message || t('आप जो पेज ढूंढ रहे हैं वह मौजूद नहीं है।', 'The page you are looking for does not exist.')}</p>
      <div className="mt-6 flex justify-center gap-3">
        <Link to="/" className="inline-flex h-11 items-center rounded-md bg-brand px-5 font-semibold text-white">{t('होम पेज पर जाएं', 'Go to the home page')}</Link>
        <Link to="/latest" className="inline-flex h-11 items-center rounded-md border border-line px-5 font-semibold">{t('ताज़ा ख़बरें', 'Latest news')}</Link>
      </div>
    </div>
  );
}
