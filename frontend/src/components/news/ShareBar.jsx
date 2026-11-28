import { Link2, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { FacebookIcon, XIcon, WhatsappIcon, TelegramIcon } from '../ui/SocialIcons';
import { cx } from '../ui';
import { useLang } from '../../i18n';

/** Share links for the canonical article URL (opens each platform's own share screen). */
export default function ShareBar({ url, title, className }) {
  const { t } = useLang();
  const u = encodeURIComponent(url);
  const tt = encodeURIComponent(title);
  const links = [
    ['WhatsApp', WhatsappIcon, `https://api.whatsapp.com/send?text=${tt}%20${u}`, 'bg-[#25D366]'],
    ['Facebook', FacebookIcon, `https://www.facebook.com/sharer/sharer.php?u=${u}`, 'bg-[#1877F2]'],
    ['X', XIcon, `https://twitter.com/intent/tweet?url=${u}&text=${tt}`, 'bg-black'],
    ['Telegram', TelegramIcon, `https://t.me/share/url?url=${u}&text=${tt}`, 'bg-[#229ED9]'],
  ];
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); toast.success(t('लिंक कॉपी हो गया', 'Link copied')); } catch { toast.error(t('लिंक कॉपी नहीं हो सका', 'Could not copy the link')); }
  };
  const native = async () => {
    try { await navigator.share({ title, url }); } catch { /* cancelled */ }
  };
  return (
    <div className={cx('flex flex-wrap items-center gap-2', className)}>
      <span className="mr-1 text-sm font-semibold text-muted">{t('शेयर करें', 'Share')}</span>
      {links.map(([name, Icon, href, bg]) => (
        <a key={name} href={href} target="_blank" rel="noopener noreferrer" aria-label={`Share on ${name}`} className={cx('flex size-9 items-center justify-center rounded-full text-white transition-transform hover:scale-105', bg)}>
          <Icon className="size-[18px]" />
        </a>
      ))}
      <button type="button" onClick={copy} aria-label="Copy link" className="flex size-9 items-center justify-center rounded-full bg-mist text-ink hover:bg-line"><Link2 className="size-[18px]" /></button>
      {typeof navigator !== 'undefined' && navigator.share && (
        <button type="button" onClick={native} aria-label="More sharing options (Instagram etc.)" className="flex size-9 items-center justify-center rounded-full bg-mist text-ink hover:bg-line"><Share2 className="size-[18px]" /></button>
      )}
    </div>
  );
}
