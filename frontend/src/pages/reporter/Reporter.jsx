import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { PenSquare, FileText, Clock, CheckCircle2, XCircle, AlertTriangle, IdCard, FileSignature, Bell, Paperclip, Download, Eye, Trash2, CalendarDays, MapPin } from 'lucide-react';
import { api, apiUrl, errMsg, mediaUrl } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { enDateTime, enDate, timeAgo, num } from '../../lib/format';
import { useTotalViews } from '../../components/layout/TotalViews';
import { ARTICLE_STATUS } from '../../lib/constants';
import { articlePath, LangTag } from '../../i18n';
import { useAuth } from '../../context/AuthContext';
import { PageHeader, Card, Stat, Table, FilterBar } from '../../components/panel/PanelLayout';
import ArticleForm from '../../components/panel/ArticleForm';
import { Button, Spinner, Empty, StatusBadge, Tabs, Pagination, Badge, ErrorBox, useConfirm } from '../../components/ui';

export function ReporterDashboard() {
  const { user } = useAuth();
  const { data, loading } = useFetch('/reporter/dashboard');
  const siteViews = useTotalViews();
  if (loading && !data) return <Spinner />;
  const c = data?.counts || {};
  const docs = data?.documents || [];
  const cardNo = docs.find((d) => d.type === 'idcard')?.number;
  const refNo = docs.find((d) => d.type === 'letter')?.number;
  return (
    <div>
      <PageHeader title={`नमस्ते, ${user.name.split(' ')[0]}`} description={`${user.reporter?.designation || 'Reporter'} · ${user.reporter?.district || ''} · ID ${user.reporter?.reporterId || '—'}${cardNo ? ` · I-Card No. ${cardNo}` : ''}`}
        actions={<Link to="/reporter/articles/new"><Button icon={PenSquare}>ख़बर भेजें</Button></Link>} />
      {user.reporter?.permissions?.directPublish && <p className="mb-4 rounded-md bg-emerald-50 px-4 py-2 text-sm text-emerald-900">आपको सीधे प्रकाशन (direct publishing) की अनुमति है। आपकी ख़बरें बिना मंज़ूरी के प्रकाशित होंगी।</p>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="कुल ख़बरें" value={c.total || 0} to="/reporter/articles" />
        <Stat label="ड्राफ़्ट" value={c.draft || 0} to="/reporter/articles?status=draft" tone="ink" />
        <Stat label="समीक्षा में" value={c.pending || 0} to="/reporter/articles?status=pending" tone="amber" />
        <Stat label="प्रकाशित" value={c.published || 0} to="/reporter/articles?status=published" tone="green" />
        <Stat label="सुधार चाहिए" value={c.correction || 0} to="/reporter/articles?status=correction" tone="gold" />
        <Stat label="अस्वीकृत" value={c.rejected || 0} to="/reporter/articles?status=rejected" tone="red" />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Stat label="मेरी ख़बरों के कुल व्यूज़ (My article views)" value={num(data?.myViews || 0)} to="/reporter/articles?status=published" tone="brand" hint="आपकी सभी ख़बरों को कितनी बार पढ़ा गया" />
        {siteViews != null && <Stat label="वेबसाइट के कुल व्यूज़ (Website total views)" value={num(siteViews)} tone="blue" hint="पूरी वेबसाइट पर पढ़ी गई ख़बरें" />}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card title="हाल की ख़बरों की स्थिति" actions={<Link to="/reporter/articles" className="text-sm font-semibold text-brand">सभी देखें</Link>}>
          {data?.recent?.length ? (
            <ul className="divide-y divide-line">
              {data.recent.map((a) => (
                <li key={a._id} className="py-3">
                  <div className="flex items-start justify-between gap-3">
                    <Link to={`/reporter/articles/${a._id}`} className="font-semibold hover:text-brand">{a.title}</Link>
                    <StatusBadge map={ARTICLE_STATUS} value={a.status} />
                  </div>
                  {a.reviewNote && ['correction', 'rejected'].includes(a.status) && <p className="mt-1 rounded bg-amber-50 px-2 py-1 text-sm text-amber-900">एडमिन: {a.reviewNote}</p>}
                  <p className="mt-0.5 text-xs text-muted">Updated {timeAgo(a.updatedAt)}</p>
                </li>
              ))}
            </ul>
          ) : <Empty title="अभी कोई ख़बर नहीं" action={<Link to="/reporter/articles/new"><Button size="sm">पहली ख़बर लिखें</Button></Link>} />}
        </Card>
        <div className="space-y-6">
          <Card title="त्वरित लिंक">
            <div className="grid grid-cols-2 gap-2">
              {[['/reporter/articles/new', 'ख़बर भेजें', PenSquare], ['/reporter/documents', 'मेरा आईडी कार्ड', IdCard], ['/reporter/documents', 'नियुक्ति पत्र', FileSignature], ['/reporter/profile', 'मेरी प्रोफ़ाइल', FileText]].map(([to, l, I]) => (
                <Link key={l} to={to} className="flex items-center gap-2 rounded-md border border-line px-3 py-2.5 text-sm font-semibold hover:border-brand hover:text-brand"><I className="size-4" />{l}</Link>
              ))}
            </div>
            {docs.length > 0 && (
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-md bg-mist px-3 py-2 text-sm">
                <dt className="text-muted">आई-कार्ड नं. (I-Card No.)</dt><dd className="font-semibold">{cardNo || '—'}</dd>
                <dt className="text-muted">नियुक्ति पत्र संदर्भ सं. (Ref. No.)</dt><dd className="font-semibold">{refNo || '—'}</dd>
              </dl>
            )}
            {docs.length === 0 && <p className="mt-3 text-xs text-muted">आपका आईडी कार्ड और नियुक्ति पत्र एडमिन द्वारा जारी होने के बाद यहां मिलेगा।</p>}
          </Card>
          <Card title={`सूचनाएं ${data?.unreadNotices ? `(${data.unreadNotices} नई)` : ''}`} actions={<Link to="/reporter/notices" className="text-sm font-semibold text-brand">सभी</Link>}>
            {data?.notices?.length ? (
              <ul className="space-y-3">
                {data.notices.map((n) => (
                  <li key={n._id} className="rounded-md border border-line p-3">
                    <div className="flex items-center gap-2">{['high', 'urgent'].includes(n.priority) && <Badge tone="red">{n.priority}</Badge>}<p className="font-semibold">{n.title}</p></div>
                    {n.eventDate && <p className="mt-1 text-xs text-muted">{enDate(n.eventDate)} {n.eventTime} {n.venue && `· ${n.venue}`}</p>}
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">कोई नई सूचना नहीं।</p>}
          </Card>
        </div>
      </div>
    </div>
  );
}

const TABS = [
  { value: '', label: 'All' }, { value: 'draft', label: 'Drafts' }, { value: 'pending', label: 'Pending' }, { value: 'published', label: 'Published' },
  { value: 'correction,rejected', label: 'Rejected / Correction' }, { value: 'scheduled', label: 'Scheduled' },
];

export function ReporterArticles() {
  const [sp, setSp] = useSearchParams();
  const status = sp.get('status') || '';
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const { data, loading, reload } = useFetch('/reporter/articles', { params: { status, page, q } });
  const confirm = useConfirm();
  const del = async (a) => {
    if (!(await confirm({ title: 'Delete this article?', message: a.title, confirmText: 'Delete', danger: true }))) return;
    try { await api.delete(`/reporter/articles/${a._id}`); toast.success('Deleted'); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div>
      <PageHeader title="My articles / मेरी ख़बरें" actions={<Link to="/reporter/articles/new"><Button icon={PenSquare}>New article</Button></Link>} />
      <Tabs value={TABS.find((t) => t.value === status) ? status : (status === 'correction' || status === 'rejected' ? 'correction,rejected' : '')} onChange={(v) => { setPage(1); setSp(v ? { status: v } : {}); }} tabs={TABS} />
      <FilterBar><input className="input max-w-xs" placeholder="Search headline" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></FilterBar>
      {loading && !data ? <Spinner /> : data?.items?.length ? (
        <Table>
          <thead><tr><th>Headline</th><th>Category</th><th>Status</th><th>Updated</th><th>Views</th><th /></tr></thead>
          <tbody>
            {data.items.map((a) => (
              <tr key={a._id}>
                <td className="max-w-md">
                  <Link to={`/reporter/articles/${a._id}`} className="font-semibold hover:text-brand"><LangTag a={a} />{a.title}</Link>
                  {a.reviewNote && ['correction', 'rejected'].includes(a.status) && <p className="mt-1 text-xs text-amber-800">Admin: {a.reviewNote}</p>}
                </td>
                <td>{a.category?.name}</td>
                <td><StatusBadge map={ARTICLE_STATUS} value={a.status} /></td>
                <td className="whitespace-nowrap text-muted">{enDateTime(a.updatedAt)}</td>
                <td>{a.status === 'published' ? a.views : '—'}</td>
                <td className="whitespace-nowrap text-right">
                  {a.status === 'published' && <a href={articlePath(a)} target="_blank" rel="noopener" className="mr-2 inline-flex rounded p-1.5 hover:bg-mist" aria-label="View live"><Eye className="size-4" /></a>}
                  {['draft', 'rejected'].includes(a.status) && <button type="button" onClick={() => del(a)} className="inline-flex rounded p-1.5 text-red-700 hover:bg-red-50" aria-label="Delete"><Trash2 className="size-4" /></button>}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : <Empty title="No articles here" action={<Link to="/reporter/articles/new"><Button size="sm">Write an article</Button></Link>} />}
      {data && <Pagination page={page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}

export function ReporterArticleEdit() {
  const { id } = useParams();
  const nav = useNavigate();
  const isNew = !id || id === 'new';
  const { data, loading, error, setData } = useFetch(isNew ? null : `/reporter/articles/${id}`);
  if (!isNew && loading) return <Spinner />;
  if (error) return <ErrorBox error={error} />;
  const a = data?.article;
  return (
    <div>
      <PageHeader title={isNew ? 'Submit news / ख़बर भेजें' : 'Edit article'} back={{ to: '/reporter/articles', label: 'My articles' }}
        actions={a && <StatusBadge map={ARTICLE_STATUS} value={a.status} />} />
      {a?.reviewNote && ['correction', 'rejected'].includes(a.status) && (
        <div className="mb-5 flex gap-3 rounded-md border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <AlertTriangle className="size-5 shrink-0" />
          <div><p className="font-semibold">{a.status === 'correction' ? 'Correction requested by the administrator' : 'Rejected by the administrator'}</p><p className="mt-0.5">{a.reviewNote}</p></div>
        </div>
      )}
      <ArticleForm key={a?._id || 'new'} article={a} mode="reporter" onSaved={(saved) => { if (isNew) nav(`/reporter/articles/${saved._id}`, { replace: true }); else setData({ article: { ...a, ...saved } }); }} />
    </div>
  );
}

export function ReporterDocuments() {
  const { data, loading } = useFetch('/reporter/documents');
  const { user } = useAuth();
  if (loading) return <Spinner />;
  const find = (t) => data?.items?.find((d) => d.type === t);
  const Doc = ({ type, title, icon: I, desc, numberLabel }) => {
    const d = find(type);
    return (
      <Card>
        <div className="flex items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-brand text-white"><I className="size-6" /></span>
          <div className="flex-1">
            <h2 className="font-display text-2xl font-semibold">{title}</h2>
            <p className="text-sm text-muted">{desc}</p>
            {d ? (
              <>
                <p className="mt-2 text-sm">{numberLabel}: <b className="font-mono text-base">{d.number}</b></p>
                <p className="text-xs text-muted">Version {d.version} · Issued {enDate(d.createdAt)}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a href={apiUrl(`/documents/${d._id}/pdf`)} target="_blank" rel="noopener"><Button variant="outline" icon={Eye}>View</Button></a>
                  <a href={apiUrl(`/documents/${d._id}/pdf?download=1`)}><Button icon={Download}>Download PDF</Button></a>
                </div>
              </>
            ) : <p className="mt-3 rounded bg-mist px-3 py-2 text-sm">Not issued yet. The office will generate it after verifying your details.</p>}
          </div>
        </div>
      </Card>
    );
  };
  return (
    <div>
      <PageHeader title="My documents / मेरे दस्तावेज़" description="You can download only your own current ID card and joining letter." />
      <div className="grid gap-6 md:grid-cols-2">
        <Doc type="idcard" title="Press ID card" icon={IdCard} numberLabel="I-Card No." desc="Print-ready PDF, front and back (CR80 size)." />
        <Doc type="letter" title="Joining letter" icon={FileSignature} numberLabel="Ref. No." desc="Appointment letter on the official letterhead." />
      </div>
      <p className="mt-6 text-sm text-muted">Anyone can verify your card at <Link to={`/verify/${user.reporter?.reporterId}`} className="font-semibold text-brand">{window.location.host}/verify/{user.reporter?.reporterId}</Link> or by scanning the QR code on it.</p>
    </div>
  );
}

export function ReporterNotices() {
  const [history, setHistory] = useState(false);
  const [page, setPage] = useState(1);
  const { data, loading, setData } = useFetch('/reporter/notices', { params: { page, history: history ? 'true' : undefined } });
  const open = (n) => {
    if (!n.read) {
      api.post(`/reporter/notices/${n._id}/read`).catch(() => {});
      setData((d) => ({ ...d, items: d.items.map((x) => (x._id === n._id ? { ...x, read: true } : x)) }));
    }
  };
  return (
    <div>
      <PageHeader title="Notices & events / सूचनाएं" />
      <Tabs value={history ? 'h' : 'a'} onChange={(v) => { setHistory(v === 'h'); setPage(1); }} tabs={[{ value: 'a', label: 'Current' }, { value: 'h', label: 'History' }]} />
      {loading && !data ? <Spinner /> : data?.items?.length ? (
        <div className="space-y-3">
          {data.items.map((n) => (
            <details key={n._id} onToggle={(e) => e.currentTarget.open && open(n)} className={`rounded-lg border bg-white ${n.read ? 'border-line' : 'border-brand/40 shadow-sm'}`}>
              <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3">
                {!n.read && <span className="size-2.5 shrink-0 rounded-full bg-brand" aria-label="Unread" />}
                <span className="flex-1 font-semibold">{n.title}</span>
                {['high', 'urgent'].includes(n.priority) && <Badge tone="red">{n.priority}</Badge>}
                <Badge tone={n.kind === 'event' ? 'gold' : 'zinc'}>{n.kind}</Badge>
                <span className="hidden text-xs text-muted sm:inline">{enDate(n.publishAt)}</span>
              </summary>
              <div className="border-t border-line px-4 py-3 text-[0.95rem]">
                {(n.eventDate || n.venue) && <p className="mb-2 flex flex-wrap gap-4 text-sm text-muted">{n.eventDate && <span className="flex items-center gap-1"><CalendarDays className="size-4" />{enDate(n.eventDate)} {n.eventTime}</span>}{n.venue && <span className="flex items-center gap-1"><MapPin className="size-4" />{n.venue}</span>}</p>}
                <p className="whitespace-pre-line">{n.description?.replace('[demo]', '')}</p>
                {n.image && <img src={mediaUrl(n.image)} alt="" className="mt-3 max-h-72 rounded" />}
                {n.attachment?.url && <a href={mediaUrl(n.attachment.url)} target="_blank" rel="noopener" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand"><Paperclip className="size-4" />{n.attachment.name || 'Open attachment'}</a>}
              </div>
            </details>
          ))}
        </div>
      ) : <Empty title="No notices" icon={Bell} />}
      {data && <Pagination page={page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}

export { CheckCircle2, XCircle, Clock };
