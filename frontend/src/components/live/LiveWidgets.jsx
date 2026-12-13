import { useState } from 'react';
import {
  Sun, Moon, CloudSun, Cloud, CloudFog, CloudDrizzle, CloudRain, CloudSnow, CloudLightning, Droplets, Wind,
  TrendingUp, TrendingDown, Coins, Trophy, Sparkles, ChevronRight, Thermometer,
} from 'lucide-react';
import { Link, useLang } from '../../i18n';
import { useSite } from '../../context/SiteContext';
import { useLive, useWeatherCity } from '../../lib/useLive';
import { cx } from '../ui';

// ------------------------------------------------------------------ helpers
const inr = (n, d = 0) => (n == null ? '—' : new Intl.NumberFormat('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d }).format(n));
export const fmtIndex = (n) => inr(n, 2);
export const fmtRupee = (n) => (n == null ? '—' : `₹${inr(n)}`);
// "3:42 pm" for today; "11 Dec, 3:42 pm" for an earlier day (e.g. market closed for the weekend)
const istDayKey = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
export const timeIST = (d) => {
  if (!d) return '';
  const dt = new Date(d);
  const opts = { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' };
  if (istDayKey(dt) !== istDayKey(new Date())) Object.assign(opts, { day: 'numeric', month: 'short' });
  return new Intl.DateTimeFormat('en-IN', opts).format(dt);
};

// WMO weather codes (Open-Meteo)
export function weatherInfo(code, isDay = true) {
  if (code === 0) return { icon: isDay ? Sun : Moon, hi: 'साफ़ आसमान', en: 'Clear sky' };
  if (code === 1 || code === 2) return { icon: isDay ? CloudSun : Cloud, hi: code === 1 ? 'अधिकतर साफ़' : 'आंशिक बादल', en: code === 1 ? 'Mainly clear' : 'Partly cloudy' };
  if (code === 3) return { icon: Cloud, hi: 'बादल छाए', en: 'Overcast' };
  if (code === 45 || code === 48) return { icon: CloudFog, hi: 'कोहरा', en: 'Fog' };
  if (code >= 51 && code <= 57) return { icon: CloudDrizzle, hi: 'बूंदाबांदी', en: 'Drizzle' };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { icon: CloudRain, hi: 'बारिश', en: 'Rain' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { icon: CloudSnow, hi: 'बर्फ़बारी', en: 'Snow' };
  if (code >= 95) return { icon: CloudLightning, hi: 'आंधी-तूफ़ान', en: 'Thunderstorm' };
  return { icon: Thermometer, hi: 'मौसम', en: 'Weather' };
}

export function Change({ pct, abs, className }) {
  if (pct == null) return null;
  const up = pct >= 0;
  const I = up ? TrendingUp : TrendingDown;
  return (
    <span className={cx('inline-flex items-center gap-1 whitespace-nowrap font-semibold tabular-nums', up ? 'text-emerald-600' : 'text-red-600', className)}>
      <I className="size-3.5" aria-hidden="true" />
      {abs != null && <>{up ? '+' : ''}{inr(abs, 2)} </>}({up ? '+' : ''}{pct.toFixed(2)}%)
      <span className="sr-only">{up ? 'up' : 'down'}</span>
    </span>
  );
}

/** Tiny line chart of the day's prices */
export function Sparkline({ points, up, className = 'h-10 w-full' }) {
  if (!points?.length || points.length < 2) return null;
  const vals = points.map((p) => p[1]);
  const min = Math.min(...vals); const max = Math.max(...vals); const span = max - min || 1;
  const d = vals.map((v, i) => `${(i / (vals.length - 1)) * 100},${30 - ((v - min) / span) * 28 - 1}`).join(' ');
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className={className} aria-hidden="true">
      <polyline points={d} fill="none" strokeWidth="1.5" vectorEffect="non-scaling-stroke" className={up ? 'stroke-emerald-600' : 'stroke-red-600'} />
    </svg>
  );
}

function WidgetCard({ title, icon: I, to, children, className }) {
  const { t } = useLang();
  return (
    <section className={cx('overflow-hidden rounded-md border border-line bg-white', className)} aria-label={title}>
      <div className="flex items-center justify-between gap-2 border-b-[3px] border-brand px-4 py-2">
        <h2 className="flex items-center gap-2 font-display text-[1.25rem] font-bold"><I className="size-5 text-brand" aria-hidden="true" />{title}</h2>
        {to && <Link to={to} className="flex items-center text-sm font-semibold text-brand hover:underline">{t('पूरा देखें', 'More')}<ChevronRight className="size-4" /></Link>}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

// ------------------------------------------------------------------ weather
export function CitySelect({ cities, value, onChange, className, dark }) {
  const { t } = useLang();
  if (!cities?.length) return null;
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={t('शहर चुनें', 'Choose city')}
      className={cx('rounded border px-1.5 py-0.5 text-sm font-semibold', dark ? 'border-white/30 bg-transparent text-white [&>option]:text-ink' : 'border-line bg-white', className)}>
      {cities.map((c) => <option key={c.name} value={c.name}>{t(c.hi, c.name)}</option>)}
    </select>
  );
}

export function useWeather() {
  const { settings } = useSite();
  const [city, setCity] = useWeatherCity(settings.live?.weatherCity);
  const live = useLive(`/public/live/weather?city=${encodeURIComponent(city || '')}`, 15 * 60 * 1000);
  return { ...live, city: live.data?.city?.name || city, setCity };
}

export function WeatherCard() {
  const { t, lang } = useLang();
  const { data, city, setCity } = useWeather();
  if (!data?.current) return null;
  const c = data.current;
  const w = weatherInfo(c.code, c.isDay);
  const dayName = (d) => new Intl.DateTimeFormat(lang === 'en' ? 'en-IN' : 'hi-IN', { weekday: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(`${d}T12:00:00+05:30`));
  return (
    <WidgetCard title={t('मौसम', 'Weather')} icon={CloudSun} to="/weather">
      <div className="flex items-center justify-between gap-2">
        <CitySelect cities={data.cities} value={city} onChange={setCity} />
        <span className="text-xs text-muted">{t('अपडेट', 'Updated')} {timeIST(data.fetchedAt)}</span>
      </div>
      <div className="mt-3 flex items-center gap-4">
        <w.icon className="size-14 text-marigold" aria-hidden="true" />
        <div>
          <p className="font-display text-[2.6rem] font-bold leading-none tabular-nums">{Math.round(c.temp)}°C</p>
          <p className="font-semibold text-ink-2">{t(w.hi, w.en)}</p>
        </div>
      </div>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
        <span>{t('महसूस', 'Feels')} {Math.round(c.feels)}°</span>
        <span className="flex items-center gap-1"><Droplets className="size-3.5" />{c.humidity}%</span>
        <span className="flex items-center gap-1"><Wind className="size-3.5" />{Math.round(c.wind)} km/h</span>
      </p>
      <ul className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
        {data.daily.slice(1, 4).map((d) => {
          const dw = weatherInfo(d.code);
          return (
            <li key={d.date} className="rounded bg-mist px-1 py-2">
              <p className="font-semibold">{dayName(d.date)}</p>
              <dw.icon className="mx-auto my-1 size-5 text-brand" aria-label={t(dw.hi, dw.en)} />
              <p className="tabular-nums"><b>{Math.round(d.max)}°</b> <span className="text-muted">{Math.round(d.min)}°</span></p>
            </li>
          );
        })}
      </ul>
    </WidgetCard>
  );
}

// ------------------------------------------------------------------ market
export const useMarket = () => useLive('/public/live/market', 2 * 60 * 1000);

function IndexRow({ label, q }) {
  if (!q) return null;
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 border-b border-line py-2 last:border-0">
      <div>
        <p className="text-sm font-semibold text-muted">{label}</p>
        <p className="font-display text-[1.5rem] font-bold leading-tight tabular-nums">{fmtIndex(q.price)}</p>
        <Change pct={q.changePct} abs={q.change} className="text-sm" />
      </div>
      <Sparkline points={q.points} up={(q.changePct ?? 0) >= 0} className="h-10 w-24" />
    </div>
  );
}

export function MarketCard() {
  const { t } = useLang();
  const { data } = useMarket();
  if (!data?.sensex) return null;
  return (
    <WidgetCard title={t('शेयर बाज़ार', 'Stock market')} icon={TrendingUp} to="/market">
      <IndexRow label={t('सेंसेक्स', 'Sensex')} q={data.sensex} />
      <IndexRow label={t('निफ़्टी 50', 'Nifty 50')} q={data.nifty} />
      <p className="mt-2 text-xs text-muted">{t('अपडेट', 'Updated')} {timeIST(data.sensex.time)} · {t('कुछ मिनट की देरी संभव', 'May be delayed a few minutes')}</p>
    </WidgetCard>
  );
}

export function MetalsCard() {
  const { t } = useLang();
  const { data } = useMarket();
  const m = data?.metals;
  if (!m?.gold24 && !m?.silverKg) return null;
  const rows = [
    [t('सोना 24 कैरेट', 'Gold 24K'), t('/10 ग्राम', '/10 g'), m.gold24, m.goldChangePct],
    [t('सोना 22 कैरेट', 'Gold 22K'), t('/10 ग्राम', '/10 g'), m.gold22, m.goldChangePct],
    [t('चांदी', 'Silver'), t('/किलो', '/kg'), m.silverKg, m.silverChangePct],
  ].filter((r) => r[2]);
  return (
    <WidgetCard title={t('सोना-चांदी भाव', 'Gold & silver')} icon={Coins} to="/market">
      <ul>
        {rows.map(([name, unit, price, pct]) => (
          <li key={name} className="flex items-center justify-between gap-3 border-b border-line py-2 last:border-0">
            <span className="font-semibold">{name}</span>
            <span className="text-right">
              <b className="font-display text-[1.2rem] tabular-nums">{fmtRupee(price)}</b><span className="text-xs text-muted">{unit}</span>
              {pct != null && <Change pct={pct} className="block text-xs" />}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted">{m.manual ? t('कार्यालय द्वारा अपडेट', 'Updated by our office') : t('अंतरराष्ट्रीय भाव पर आधारित अनुमानित दर; स्थानीय सर्राफ़ा भाव अलग हो सकता है', 'Indicative rate from the international price; local market rates may differ')}</p>
    </WidgetCard>
  );
}

// ------------------------------------------------------------------ cricket
export const useCricket = (enabled = true) => useLive(enabled ? '/public/live/cricket' : null, 2 * 60 * 1000);

export function MatchCard({ m, compact }) {
  const { t } = useLang();
  const live = m.started && !m.ended;
  return (
    <div className={cx('rounded-md border border-line', compact ? 'p-3' : 'bg-white p-4')}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="truncate font-semibold uppercase text-muted">{m.type} · {m.name?.split(',').slice(1).join(',').trim() || m.venue}</span>
        {live ? <span className="flex shrink-0 items-center gap-1 font-bold text-brand"><span className="live-dot" />{t('लाइव', 'LIVE')}</span>
          : <span className="shrink-0 font-semibold text-muted">{m.ended ? t('समाप्त', 'Result') : t('आगामी', 'Upcoming')}</span>}
      </div>
      <ul className="mt-2 space-y-1.5">
        {m.teams.map((tm) => {
          const sc = m.score.filter((s) => s.inning?.toLowerCase().startsWith(tm.name?.toLowerCase()));
          return (
            <li key={tm.name} className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2">
                {tm.img && <img src={tm.img} alt="" className="size-6 shrink-0 rounded-full object-cover" loading="lazy" />}
                <span className="truncate font-semibold">{compact ? tm.short || tm.name : tm.name}</span>
              </span>
              <span className="shrink-0 text-right font-display text-[1.1rem] font-bold tabular-nums">
                {sc.map((s) => `${s.r}/${s.w}`).join(' & ')}
                {sc.length > 0 && <span className="ml-1 font-sans text-xs font-normal text-muted">({sc.at(-1).o} ov)</span>}
              </span>
            </li>
          );
        })}
      </ul>
      {m.status && <p className={cx('mt-2 text-sm', live ? 'font-semibold text-brand' : 'text-ink-2')}>{m.status}</p>}
    </div>
  );
}

export function CricketCard() {
  const { t } = useLang();
  const { settings } = useSite();
  const { data } = useCricket(settings.live?.cricket);
  const m = data?.matches?.[0];
  if (!data?.enabled || !m) return null;
  return (
    <WidgetCard title={t('लाइव क्रिकेट स्कोर', 'Live cricket score')} icon={Trophy} to="/cricket">
      <MatchCard m={m} compact />
      {data.matches.length > 1 && <Link to="/cricket" className="mt-2 block text-sm font-semibold text-brand hover:underline">{t(`${data.matches.length - 1} और मैच`, `${data.matches.length - 1} more matches`)} →</Link>}
    </WidgetCard>
  );
}

// ------------------------------------------------------------------ rashifal
export const useRashifal = () => useLive('/public/live/rashifal', 30 * 60 * 1000);
export const rashifalDate = (d, lang) => (d ? new Intl.DateTimeFormat(lang === 'en' ? 'en-IN' : 'hi-IN', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${d}T12:00:00+05:30`)) : '');

export function RashifalCard() {
  const { t, lang } = useLang();
  const { data } = useRashifal();
  const [sel, setSel] = useState(null);
  if (!data?.items?.length) return null;
  const items = Object.fromEntries(data.items.map((i) => [i.sign, i]));
  const signs = data.signs.filter((s) => items[s.key]);
  const cur = sel && items[sel] ? sel : signs[0]?.key;
  const sign = data.signs.find((s) => s.key === cur);
  const item = items[cur];
  return (
    <WidgetCard title={t('आज का राशिफल', "Today's horoscope")} icon={Sparkles} to="/rashifal">
      <p className="-mt-1 mb-2 text-xs text-muted">{rashifalDate(data.date, lang)}</p>
      <div className="grid grid-cols-6 gap-1" role="tablist" aria-label={t('राशि चुनें', 'Choose a sign')}>
        {data.signs.map((s) => (
          <button key={s.key} type="button" role="tab" aria-selected={cur === s.key} disabled={!items[s.key]} onClick={() => setSel(s.key)} title={t(s.hi, s.en)}
            className={cx('flex flex-col items-center rounded py-1 text-[0.7rem] font-semibold leading-tight disabled:opacity-30', cur === s.key ? 'bg-brand text-white' : 'bg-mist hover:bg-brand-50')}>
            <span className="text-lg leading-none">{s.symbol}</span>{t(s.hi, s.en.slice(0, 3))}
          </button>
        ))}
      </div>
      {item && (
        <div className="mt-3" role="tabpanel">
          <p className="font-display text-lg font-bold">{sign.symbol} {t(sign.hi, sign.en)}</p>
          <p className="mt-1 line-clamp-5 text-[0.95rem] leading-relaxed text-ink-2">{t(item.text || item.textEn, item.textEn || item.text)}</p>
          {item.lucky && <p className="mt-1 text-sm"><b>{t('शुभ', 'Lucky')}:</b> {item.lucky}</p>}
        </div>
      )}
    </WidgetCard>
  );
}

/** All home-page sidebar widgets, in order */
export function LiveSidebar() {
  const { settings } = useSite();
  if (settings.live && settings.live.sidebar === false) return null;
  return (
    <>
      <CricketCard />
      <WeatherCard />
      <MarketCard />
      <MetalsCard />
      <RashifalCard />
    </>
  );
}

// ------------------------------------------------------------------ strip under the header (every page)
function StripItem({ to, children }) {
  return <Link to={to} className="flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 hover:text-white">{children}</Link>;
}

export function LiveStrip() {
  const { t } = useLang();
  const { settings } = useSite();
  const show = !settings.live || settings.live.ticker !== false;
  const weather = useWeather();
  const market = useMarket();
  const cricket = useCricket(show && settings.live?.cricket);
  if (!show) return null;
  const w = weather.data?.current;
  const wi = w && weatherInfo(w.code, w.isDay);
  const mk = market.data;
  const match = cricket.data?.matches?.find((m) => m.started && !m.ended);
  const city = weather.data?.cities?.find((c) => c.name === weather.data?.city?.name);
  if (!w && !mk?.sensex && !match) return null;
  return (
    <div className="border-b border-white/10 bg-ink-2 text-[0.85rem] text-white/85">
      <div className="no-scrollbar mx-auto flex max-w-7xl items-center divide-x divide-white/15 overflow-x-auto py-1.5">
        {match && (
          <StripItem to="/cricket">
            <span className="live-dot" /><Trophy className="size-3.5 text-marigold" />
            <b className="text-white">{match.teams.map((tm) => tm.short || tm.name).join(' v ')}</b>
            {match.score.length > 0 && <span className="tabular-nums">{match.score.at(-1).r}/{match.score.at(-1).w} ({match.score.at(-1).o})</span>}
          </StripItem>
        )}
        {w && (
          <StripItem to="/weather">
            <wi.icon className="size-4 text-marigold" /><span>{city ? t(city.hi, city.name) : weather.data.city.name}</span>
            <b className="tabular-nums text-white">{Math.round(w.temp)}°C</b>
          </StripItem>
        )}
        {mk?.sensex && (
          <StripItem to="/market">
            <span>{t('सेंसेक्स', 'Sensex')}</span><b className="tabular-nums text-white">{fmtIndex(mk.sensex.price)}</b>
            <Change pct={mk.sensex.changePct} className={mk.sensex.changePct >= 0 ? '!text-emerald-400' : '!text-red-400'} />
          </StripItem>
        )}
        {mk?.nifty && (
          <StripItem to="/market">
            <span>{t('निफ़्टी', 'Nifty')}</span><b className="tabular-nums text-white">{fmtIndex(mk.nifty.price)}</b>
            <Change pct={mk.nifty.changePct} className={mk.nifty.changePct >= 0 ? '!text-emerald-400' : '!text-red-400'} />
          </StripItem>
        )}
        {mk?.metals?.gold24 && <StripItem to="/market"><span>{t('सोना', 'Gold')}</span><b className="tabular-nums text-white">{fmtRupee(mk.metals.gold24)}</b><span className="text-white/60">{t('/10ग्रा', '/10g')}</span></StripItem>}
        {mk?.metals?.silverKg && <StripItem to="/market"><span>{t('चांदी', 'Silver')}</span><b className="tabular-nums text-white">{fmtRupee(mk.metals.silverKg)}</b><span className="text-white/60">{t('/किलो', '/kg')}</span></StripItem>}
        <StripItem to="/rashifal"><Sparkles className="size-3.5 text-marigold" /><span className="font-semibold text-marigold">{t('आज का राशिफल', "Today's horoscope")}</span></StripItem>
      </div>
    </div>
  );
}

