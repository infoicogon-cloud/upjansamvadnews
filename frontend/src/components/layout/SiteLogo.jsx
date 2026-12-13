import { useSite } from '../../context/SiteContext';

/**
 * The site logo (animated). Animated WebP (small) with the original GIF as a fallback for old browsers; visitors who
 * ask their device for reduced motion get the still image. If the admin has set a different logo in settings, that
 * one is used instead.
 */
export default function SiteLogo({ className = '', alt }) {
  const { settings } = useSite();
  const label = alt ?? settings.siteName;
  const custom = settings.logo && !['/logo.png', '/logo-animated.gif'].includes(settings.logo) ? settings.logo : null;
  if (custom) return <img src={custom} alt={label} className={className} />;
  return (
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcSet="/logo-static.png" />
      <source type="image/webp" srcSet="/logo-animated.webp" />
      <img src="/logo-animated.gif" alt={label} width="508" height="337" className={className} />
    </picture>
  );
}
