import { useSite } from '../../context/SiteContext';
import { FacebookIcon, XIcon, InstagramIcon, YoutubeIcon } from '../ui/SocialIcons';
import { cx } from '../ui';

export default function SocialLinks({ className, iconClass = 'size-4', itemClass }) {
  const { settings } = useSite();
  const s = settings.social || {};
  const items = [
    ['facebook', 'Facebook', FacebookIcon], ['x', 'X (Twitter)', XIcon], ['instagram', 'Instagram', InstagramIcon], ['youtube', 'YouTube', YoutubeIcon],
  ].filter(([k]) => s[k]);
  return (
    <div className={cx('flex items-center gap-1', className)}>
      {items.map(([k, label, Icon]) => (
        <a key={k} href={s[k]} target="_blank" rel="noopener noreferrer" aria-label={label} className={cx('rounded-full p-1.5 transition-colors', itemClass)}>
          <Icon className={iconClass} />
        </a>
      ))}
    </div>
  );
}
