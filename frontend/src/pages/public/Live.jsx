import { Droplets, Wind, Sunrise, Sunset, Thermometer, CloudRain } from 'lucide-react';
import { useLang } from '../../i18n';
import { useSite } from '../../context/SiteContext';
import Seo from '../../components/news/Seo';
import { Spinner } from '../../components/ui';
import {
  useWeather, weatherInfo, CitySelect, useMarket, Change, Sparkline, fmtIndex, fmtRupee, timeIST,
  useCricket, MatchCard, useRashifal, rashifalDate,
} from '../../components/live/LiveWidgets';

function PageTitle({ title }) {
  return <div className="slant-rule"><h1 className="slant-tab text-[1.7rem]">{title}</h1></div>;
}
function Unavailable() {
  const { t } = useLang();
  return <p className="mt-6 rounded-md bg-mist px-4 py-3">{t('यह जानकारी अभी उपलब्ध नहीं है। थोड़ी देर बाद फिर देखें।', 'This information is not available right now. Please check again shortly.')}</p>;
}

// =============================================================== WEATHER
export function WeatherPage() {
  const { t, lang } = useLang();
  const { data, error, city, setCity } = useWeather();
  const cityHi = data?.cities?.find((c) => c.name === data?.city?.name);
  const title = t('मौसम', 'Weather');
  const day = (d) => new Intl.DateTimeFormat(lang === 'en' ? 'en-IN' : 'hi-IN', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(`${d}T12:00:00+05:30`));
  const c = data?.current;
  const w = c && weatherInfo(c.code, c.isDay);
  return (
    <div className="mx-auto max-w-4xl px-4 pt-6">
      <Seo title={cityHi ? `${title} - ${t(cityHi.hi, cityHi.name)}` : title} />
      <PageTitle title={title} />
      {!data && !error && <Spinner />}
      {error && !data && <Unavailable />}
      {c && (
        <>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <CitySelect cities={data.cities} value={city} onChange={setCity} className="text-base" />
            <span className="text-sm text-muted">{t('अपडेट', 'Updated')} {timeIST(data.fetchedAt)}</span>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-6 rounded-md bg-gradient-to-br from-brand to-brand-900 p-6 text-white">
            <w.icon className="size-24 text-marigold" aria-hidden="true" />
            <div>
              <p className="text-lg font-semibold text-white/80">{cityHi ? t(cityHi.hi, cityHi.name) : data.city.name}</p>
              <p className="font-display text-[4rem] font-bold leading-none tabular-nums">{Math.round(c.temp)}°C</p>
              <p className="text-xl font-semibold">{t(w.hi, w.en)}</p>
            </div>
            <dl className="ml-auto grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              <dt className="flex items-center gap-1.5 text-white/70"><Thermometer className="size-4" />{t('महसूस', 'Feels like')}</dt><dd className="font-semibold">{Math.round(c.feels)}°C</dd>
              <dt className="flex items-center gap-1.5 text-white/70"><Droplets className="size-4" />{t('नमी', 'Humidity')}</dt><dd className="font-semibold">{c.humidity}%</dd>
              <dt className="flex items-center gap-1.5 text-white/70"><Wind className="size-4" />{t('हवा', 'Wind')}</dt><dd className="font-semibold">{Math.round(c.wind)} km/h</dd>
              {data.daily[0]?.sunrise && <><dt className="flex items-center gap-1.5 text-white/70"><Sunrise className="size-4" />{t('सूर्योदय', 'Sunrise')}</dt><dd className="font-semibold">{data.daily[0].sunrise.slice(11, 16)}</dd></>}
              {data.daily[0]?.sunset && <><dt className="flex items-center gap-1.5 text-white/70"><Sunset className="size-4" />{t('सूर्यास्त', 'Sunset')}</dt><dd className="font-semibold">{data.daily[0].sunset.slice(11, 16)}</dd></>}
            </dl>
          </div>
          <h2 className="mt-8 font-display text-2xl font-bold">{t('अगले 5 दिन', 'Next 5 days')}</h2>
          <ul className="mt-3 divide-y divide-line rounded-md border border-line bg-white">
            {data.daily.map((d) => {
              const dw = weatherInfo(d.code);
              return (
                <li key={d.date} className="grid grid-cols-[1fr_auto_auto] items-center gap-4 px-4 py-3 sm:grid-cols-[1fr_12rem_auto_auto]">
                  <span className="font-semibold">{day(d.date)}</span>
                  <span className="hidden items-center gap-2 text-ink-2 sm:flex"><dw.icon className="size-5 text-brand" />{t(dw.hi, dw.en)}</span>
                  <span className="flex items-center gap-1 text-sm text-sky-700"><CloudRain className="size-4" />{d.rain ?? 0}%</span>
                  <span className="tabular-nums"><b>{Math.round(d.max)}°</b> / <span className="text-muted">{Math.round(d.min)}°</span></span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-muted">{t('स्रोत: Open-Meteo', 'Source: Open-Meteo')}</p>
        </>
      )}
    </div>
  );
}

// =============================================================== MARKET (Sensex, Nifty, gold, silver)
function IndexBox({ name, q }) {
  const { t } = useLang();
  if (!q) return null;
  const up = (q.changePct ?? 0) >= 0;
  return (
    <div className="rounded-md border border-line bg-white p-5">
      <p className="font-semibold text-muted">{name}</p>
      <p className="mt-1 font-display text-[2.4rem] font-bold leading-none tabular-nums">{fmtIndex(q.price)}</p>
      <Change pct={q.changePct} abs={q.change} className="mt-1 text-base" />
      <Sparkline points={q.points} up={up} className="mt-3 h-24 w-full" />
      <p className="mt-2 text-xs text-muted">{t('पिछला बंद', 'Previous close')} {fmtIndex(q.prevClose)} · {t('अपडेट', 'Updated')} {timeIST(q.time)}</p>
    </div>
  );
}

export function MarketPage() {
  const { t } = useLang();
  const { data, error } = useMarket();
  const m = data?.metals;
  const title = t('शेयर बाज़ार और सोना-चांदी', 'Stock market, gold & silver');
  return (
    <div className="mx-auto max-w-5xl px-4 pt-6">
      <Seo title={title} />
      <PageTitle title={title} />
      {!data && !error && <Spinner />}
      {error && !data && <Unavailable />}
      {data && (
        <>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <IndexBox name={t('बीएसई सेंसेक्स', 'BSE Sensex')} q={data.sensex} />
            <IndexBox name={t('एनएसई निफ़्टी 50', 'NSE Nifty 50')} q={data.nifty} />
          </div>
          {(m?.gold24 || m?.silverKg) && (
            <section className="mt-8" aria-labelledby="metals-h">
              <h2 id="metals-h" className="font-display text-2xl font-bold">{t('आज का सोना-चांदी भाव', "Today's gold & silver rates")}</h2>
              <div className="mt-3 overflow-x-auto rounded-md border border-line bg-white">
                <table className="w-full text-left">
                  <thead className="bg-mist text-sm text-muted"><tr><th className="px-4 py-2">{t('धातु', 'Metal')}</th><th className="px-4 py-2">{t('1 ग्राम', '1 g')}</th><th className="px-4 py-2">{t('10 ग्राम', '10 g')}</th><th className="px-4 py-2">{t('बदलाव', 'Change')}</th></tr></thead>
                  <tbody className="divide-y divide-line tabular-nums">
                    {m.gold24 && <tr><td className="px-4 py-3 font-semibold">{t('सोना 24 कैरेट', 'Gold 24K')}</td><td className="px-4 py-3">{fmtRupee(m.gold24 / 10)}</td><td className="px-4 py-3 font-bold">{fmtRupee(m.gold24)}</td><td className="px-4 py-3"><Change pct={m.goldChangePct} /></td></tr>}
                    {m.gold22 && <tr><td className="px-4 py-3 font-semibold">{t('सोना 22 कैरेट', 'Gold 22K')}</td><td className="px-4 py-3">{fmtRupee(m.gold22 / 10)}</td><td className="px-4 py-3 font-bold">{fmtRupee(m.gold22)}</td><td className="px-4 py-3"><Change pct={m.goldChangePct} /></td></tr>}
                    {m.silverKg && <tr><td className="px-4 py-3 font-semibold">{t('चांदी', 'Silver')}</td><td className="px-4 py-3">{fmtRupee(m.silverKg / 1000)}</td><td className="px-4 py-3">{fmtRupee(m.silverKg / 100)}</td><td className="px-4 py-3"><Change pct={m.silverChangePct} /></td></tr>}
                  </tbody>
                </table>
                {m.silverKg && <p className="border-t border-line px-4 py-2 text-sm">{t('चांदी प्रति किलो', 'Silver per kg')}: <b className="tabular-nums">{fmtRupee(m.silverKg)}</b></p>}
              </div>
              <p className="mt-2 text-xs text-muted">
                {m.manual
                  ? t('भाव कार्यालय द्वारा अपडेट किए गए हैं।', 'Rates updated by our office.')
                  : t(`अंतरराष्ट्रीय भाव और डॉलर-रुपया दर पर आधारित अनुमानित दर (आयात शुल्क व GST लगभग ${m.premiumPct}% सहित)। स्थानीय सर्राफ़ा भाव अलग हो सकता है।`, `Indicative rate from the international price and USD-INR rate (including about ${m.premiumPct}% import duty & GST). Local market rates may differ.`)}
              </p>
            </section>
          )}
          <p className="mt-6 text-xs text-muted">{t('बाज़ार के आंकड़े कुछ मिनट की देरी से हो सकते हैं। निवेश से पहले आधिकारिक स्रोत से पुष्टि करें।', 'Market data may be delayed by a few minutes. Confirm with an official source before investing.')} {data.stale && t('(पिछला उपलब्ध डेटा)', '(last available data)')}</p>
        </>
      )}
    </div>
  );
}

// =============================================================== CRICKET
export function CricketPage() {
  const { t } = useLang();
  const { settings } = useSite();
  const { data, error } = useCricket(settings.live?.cricket !== false);
  const title = t('लाइव क्रिकेट स्कोर', 'Live cricket score');
  const groups = data?.matches ? [
    [t('लाइव मैच', 'Live matches'), data.matches.filter((m) => m.started && !m.ended)],
    [t('आगामी मैच', 'Upcoming'), data.matches.filter((m) => !m.started)],
    [t('हाल के नतीजे', 'Recent results'), data.matches.filter((m) => m.ended)],
  ].filter(([, list]) => list.length) : [];
  return (
    <div className="mx-auto max-w-5xl px-4 pt-6">
      <Seo title={title} />
      <PageTitle title={title} />
      {!data && !error && <Spinner />}
      {(error && !data) || (data && !data.enabled) ? <Unavailable /> : null}
      {data?.enabled && !data.matches.length && <p className="mt-6 rounded-md bg-mist px-4 py-3">{t('अभी कोई मैच नहीं चल रहा।', 'No matches right now.')}</p>}
      {groups.map(([name, list]) => (
        <section key={name} className="mt-6">
          <h2 className="font-display text-2xl font-bold">{name}</h2>
          <div className="mt-3 grid gap-4 md:grid-cols-2">{list.map((m) => <MatchCard key={m.id} m={m} />)}</div>
        </section>
      ))}
      {data?.fetchedAt && <p className="mt-6 text-xs text-muted">{t('अपडेट', 'Updated')} {timeIST(data.fetchedAt)} · {t('स्कोर हर कुछ मिनट में अपडेट होता है', 'Scores refresh every few minutes')}</p>}
    </div>
  );
}

// =============================================================== RASHIFAL
export function RashifalPage() {
  const { t, lang } = useLang();
  const { data, error } = useRashifal();
  const title = t('आज का राशिफल', "Today's horoscope");
  const items = Object.fromEntries((data?.items || []).map((i) => [i.sign, i]));
  return (
    <div className="mx-auto max-w-6xl px-4 pt-6">
      <Seo title={title} />
      <PageTitle title={title} />
      {!data && !error && <Spinner />}
      {data && !data.items.length && <p className="mt-6 rounded-md bg-mist px-4 py-3">{t('आज का राशिफल जल्द प्रकाशित होगा।', "Today's horoscope will be published soon.")}</p>}
      {data?.items?.length > 0 && (
        <>
          <p className="mt-3 text-ink-2">{rashifalDate(data.date, lang)}{data.date !== data.today && <span className="ml-2 text-sm text-muted">({t('आज का राशिफल अभी प्रकाशित नहीं हुआ, पिछला दिखाया जा रहा है', "today's is not out yet, showing the latest")})</span>}</p>
          <nav className="mt-3 flex flex-wrap gap-1.5" aria-label={t('राशि', 'Signs')}>
            {data.signs.filter((s) => items[s.key]).map((s) => <a key={s.key} href={`#${s.key}`} className="rounded-full bg-mist px-3 py-1 text-sm font-semibold hover:bg-brand hover:text-white">{s.symbol} {t(s.hi, s.en)}</a>)}
          </nav>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.signs.filter((s) => items[s.key]).map((s) => {
              const it = items[s.key];
              return (
                <article key={s.key} id={s.key} className="scroll-mt-20 rounded-md border border-line bg-white p-5">
                  <div className="flex items-center gap-3">
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand text-2xl text-white" aria-hidden="true">{s.symbol}</span>
                    <h2 className="font-display text-2xl font-bold">{t(s.hi, s.en)} <span className="text-base font-semibold text-muted">{t(s.en, s.hi)}</span></h2>
                  </div>
                  <p className="mt-3 whitespace-pre-line leading-relaxed text-ink-2">{t(it.text || it.textEn, it.textEn || it.text)}</p>
                  {it.lucky && <p className="mt-2 rounded bg-marigold/15 px-2 py-1 text-sm"><b>{t('शुभ', 'Lucky')}:</b> {it.lucky}</p>}
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
