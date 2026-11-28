import { useState } from 'react';
import { useFetch } from '../../lib/useFetch';
import { voterKey } from '../../lib/device';
import PollCard from '../../components/news/PollCard';
import Seo from '../../components/news/Seo';
import { useLang } from '../../i18n';
import { Spinner, Empty, Tabs, Pagination } from '../../components/ui';

export default function PollsPage() {
  const { t } = useLang();
  const [tab, setTab] = useState('active');
  const [page, setPage] = useState(1);
  const { data, loading } = useFetch('/polls', { params: { state: tab, page, voterKey: voterKey() } });
  return (
    <div className="mx-auto max-w-5xl px-4 pt-6">
      <Seo title={t('जनमत पोल', 'Opinion polls')} description={t('अहम मुद्दों पर अपनी राय दें और नतीजे देखें', 'Have your say on the issues that matter and see the results')} />
      <div className="slant-rule"><h1 className="slant-tab text-[1.7rem]">{t('जनमत पोल', 'Opinion polls')}</h1></div>
      <p className="mb-4 mt-3 text-ink-2">{t('अहम मुद्दों पर अपनी राय दें। हर व्यक्ति एक पोल में एक बार वोट कर सकता है।', 'Have your say on the issues that matter. Each person can vote once in a poll.')}</p>
      <Tabs value={tab} onChange={(v) => { setTab(v); setPage(1); }} tabs={[{ value: 'active', label: t('चालू पोल', 'Open polls') }, { value: 'closed', label: t('पिछले पोल व नतीजे', 'Past polls and results') }]} />
      {loading && !data ? <Spinner /> : data?.items?.length ? (
        <div className="grid gap-6 md:grid-cols-2">{data.items.map((p) => <PollCard key={`${p._id}-${tab}`} poll={p} />)}</div>
      ) : (
        <Empty title={tab === 'active' ? t('अभी कोई पोल चालू नहीं है', 'No poll is open right now') : t('अभी कोई पुराना पोल नहीं है', 'No past polls yet')}>{t('नए पोल जल्द आएंगे।', 'New polls are coming soon.')}</Empty>
      )}
      {data && <Pagination page={page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}
