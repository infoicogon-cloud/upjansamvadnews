import { useState } from 'react';
import { CalendarDays, MapPin, Paperclip, Clock } from 'lucide-react';
import { useFetch } from '../../lib/useFetch';
import { mediaUrl } from '../../lib/api';
import { fmtDate } from '../../lib/format';
import Seo from '../../components/news/Seo';
import { useLang } from '../../i18n';
import { Spinner, Empty, Pagination, Badge } from '../../components/ui';

export default function EventsPage() {
  const { t, locale } = useLang();
  const [page, setPage] = useState(1);
  const { data, loading } = useFetch('/public/events', { params: { page } });
  return (
    <div className="mx-auto max-w-4xl px-4 pt-6">
      <Seo title={t('सूचनाएं व कार्यक्रम', 'Notices & events')} />
      <div className="slant-rule"><h1 className="slant-tab text-[1.7rem]">{t('सूचनाएं व कार्यक्रम', 'Notices & events')}</h1></div>
      <div className="mt-6 space-y-5">
        {loading && !data && <Spinner />}
        {data?.items?.length === 0 && <Empty title={t('अभी कोई सूचना नहीं है', 'There are no notices right now')} />}
        {data?.items?.map((n) => (
          <article key={n._id} className="grid gap-4 rounded-md border border-line p-4 sm:grid-cols-[9rem_1fr]">
            <div className="flex flex-row items-center gap-3 sm:flex-col sm:items-stretch">
              <div className="flex size-24 shrink-0 flex-col items-center justify-center rounded-md bg-brand text-white sm:size-auto sm:py-4">
                {n.eventDate ? (<><span className="font-display text-4xl font-bold leading-none">{new Date(n.eventDate).getDate()}</span><span className="text-sm">{new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric' }).format(new Date(n.eventDate))}</span></>) : <CalendarDays className="size-8" />}
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={n.kind === 'event' ? 'gold' : 'zinc'}>{n.kind === 'event' ? t('कार्यक्रम', 'Event') : t('सूचना', 'Notice')}</Badge>
                {['high', 'urgent'].includes(n.priority) && <Badge tone="red">{n.priority === 'urgent' ? t('अति आवश्यक', 'Urgent') : t('महत्वपूर्ण', 'Important')}</Badge>}
              </div>
              <h2 className="mt-1.5 font-display text-2xl font-semibold leading-tight">{n.title}</h2>
              <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                {n.eventDate && <span className="flex items-center gap-1"><CalendarDays className="size-4" />{fmtDate(n.eventDate)}</span>}
                {n.eventTime && <span className="flex items-center gap-1"><Clock className="size-4" />{n.eventTime}</span>}
                {n.venue && <span className="flex items-center gap-1"><MapPin className="size-4" />{n.venue}</span>}
              </p>
              {n.description && <p className="mt-2 whitespace-pre-line text-ink-2">{n.description.replace('[demo]', '').trim()}</p>}
              {n.image && <img src={mediaUrl(n.image)} alt="" className="mt-3 max-h-80 rounded-sm" />}
              {n.attachment?.url && <a href={mediaUrl(n.attachment.url)} target="_blank" rel="noopener" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline"><Paperclip className="size-4" />{n.attachment.name || t('संलग्न फ़ाइल देखें', 'View attachment')}</a>}
            </div>
          </article>
        ))}
      </div>
      {data && <Pagination page={page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}
