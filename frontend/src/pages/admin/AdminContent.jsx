import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { PenSquare, Eye, Trash2, Check, X, RotateCcw, EyeOff, Ban, Plus, Pencil, Zap, Star, ExternalLink } from 'lucide-react';
import { api, errMsg, mediaUrl } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { enDateTime, enDate, timeAgo, num, toLocalInput } from '../../lib/format';
import { ARTICLE_STATUS, UP_DISTRICTS } from '../../lib/constants';
import { PageHeader, Card, Stat, Table, FilterBar } from '../../components/panel/PanelLayout';
import ArticleForm from '../../components/panel/ArticleForm';
import { articlePath, LangTag } from '../../i18n';
import { Button, Input, Select, Textarea, Spinner, Empty, StatusBadge, Tabs, Pagination, Badge, Modal, Toggle, ImageUpload, ErrorBox, useConfirm } from '../../components/ui';

// =============================================================== DASHBOARD
const istKey = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
const shortDay = (d) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(d);

// Article reads: totals, a 30-day chart, and the editable "Total views" number shown on the website
function ViewsPanel({ views, onSaved }) {
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  const days = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5);
    const key = istKey(d);
    days.push({ key, label: shortDay(d), n: views.perDay.find((x) => x._id === key)?.n || 0 });
  }
  const max = Math.max(1, ...days.map((d) => d.n));
  const avg = Math.round(views.last30 / 30);
  const save = async () => {
    setBusy(true);
    try {
      await api.put('/admin/view-counter', { displayed: Number(edit.displayed || 0), show: edit.show });
      toast.success('Total views updated');
      setEdit(null);
      onSaved();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <>
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="relative col-span-2 overflow-hidden rounded-lg border border-line bg-white px-4 pb-3 pt-4 md:col-span-1">
          <span className="absolute inset-x-0 top-0 h-1 bg-brand" />
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-medium text-muted">Total views on website</p>
            <button type="button" onClick={() => setEdit({ displayed: String(views.displayed), show: views.show })} className="-mr-1 -mt-1 rounded p-1 text-muted hover:bg-mist hover:text-brand" aria-label="Edit total views"><Pencil className="size-4" /></button>
          </div>
          <p className="mt-1 font-display text-[2.1rem] font-bold leading-none">{num(views.displayed)}</p>
          <p className="mt-1 text-xs text-muted">{views.show ? 'Shown in the header and footer' : 'Hidden on the website'}{views.offset ? ` · real reads ${num(views.real)}` : ''}</p>
        </div>
        <Stat label="Article reads (real)" value={num(views.real)} tone="ink" hint="Sum of all article view counts" />
        <Stat label="Views today" value={num(views.today)} tone="green" />
        <Stat label="Views, last 30 days" value={num(views.last30)} tone="blue" hint={`About ${num(avg)} a day`} />
      </div>
      <Card title="Views per day, last 30 days" className="mt-6">
        <div className="flex h-48 items-end gap-[3px]" role="img" aria-label={`Views per day: ${days.map((d) => `${d.label} ${d.n}`).join(', ')}`}>
          {days.map((d) => (
            <div key={d.key} className="group relative flex h-full flex-1 flex-col items-center justify-end">
              <span className="pointer-events-none absolute -top-1 z-10 hidden -translate-y-full whitespace-nowrap rounded bg-ink px-2 py-1 text-[0.7rem] font-semibold text-white group-hover:block">{d.label}: {num(d.n)}</span>
              <div className="w-full rounded-t bg-sky-700 transition-colors group-hover:bg-brand" style={{ height: `${(d.n / max) * 100}%`, minHeight: d.n ? 3 : 1, opacity: d.n ? 1 : 0.2 }} />
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-[3px] text-center text-[0.65rem] text-muted">{days.map((d, i) => <span key={d.key} className="flex-1 whitespace-nowrap">{i % 5 === 4 || i === 0 ? d.label : ''}</span>)}</div>
        {views.last30 === 0 && <p className="mt-3 text-sm text-muted">Daily counts start from when this feature went live; new reads will appear here.</p>}
      </Card>
      <Modal open={Boolean(edit)} onClose={() => setEdit(null)} title="Total views on website" size="sm"
        footer={<><Button variant="outline" onClick={() => setEdit(null)}>Cancel</Button><Button onClick={save} loading={busy}>Save</Button></>}>
        {edit && (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <Input label="Number to show" inputMode="numeric" value={edit.displayed} onChange={(e) => setEdit({ ...edit, displayed: e.target.value.replace(/\D/g, '').slice(0, 12) })}
              hint={`Real article reads: ${num(views.real)}. New reads are added on top of the number you set.`} />
            <Toggle label="Show on website (header and footer)" checked={edit.show} onChange={(v) => setEdit({ ...edit, show: v })} />
            <button type="button" className="text-sm font-semibold text-brand hover:underline" onClick={() => setEdit({ ...edit, displayed: String(views.real) })}>Reset to real count</button>
          </form>
        )}
      </Modal>
    </>
  );
}

export function AdminDashboard() {
  const { data, loading, reload } = useFetch('/admin/dashboard');
  if (loading && !data) return <Spinner />;
  const a = data.articles; const r = data.reporters;
  const days = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5);
    const key = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
    days.push({ key, label: new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(d), n: data.perDay.find((x) => x._id === key)?.n || 0 });
  }
  const max = Math.max(1, ...days.map((d) => d.n));
  return (
    <div>
      <PageHeader title="Dashboard" description="Overview of the newsroom" actions={<Link to="/admin/articles/new"><Button icon={PenSquare}>New article</Button></Link>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Pending approvals" value={a.pending || 0} to="/admin/approvals" tone="amber" hint="Articles waiting for review" />
        <Stat label="Published articles" value={num(a.published || 0)} to="/admin/articles?status=published" tone="green" />
        <Stat label="Total articles" value={num(a.total)} to="/admin/articles" />
        <Stat label="Rejected articles" value={a.rejected || 0} to="/admin/articles?status=rejected" tone="red" />
        <Stat label="Archived articles" value={num(a.archived || 0)} to="/admin/articles?status=archived" tone="ink"
          hint={data.archive?.enabled ? `Auto-archive on · older than ${data.archive.months} months` : 'Auto-archive is off (Settings)'} />
        <Stat label="Pending reporter registrations" value={r.pending || 0} to="/admin/reporters?status=pending" tone="brand" />
        <Stat label="Active reporters" value={r.active || 0} to="/admin/reporters?status=active" tone="green" hint={`${r.total} total`} />
        <Stat label="Registered users" value={num(data.users)} to="/admin/users" tone="blue" />
        <Stat label="Comments to moderate" value={data.pendingComments} to="/admin/comments?status=pending" tone="gold" />
        <Stat label="Active banners" value={data.activeAds} to="/admin/ads" />
        <Stat label="Active popups" value={data.activePopups} to="/admin/popups" />
        <Stat label="Active / closed polls" value={`${data.polls.active} / ${data.polls.closed}`} to="/admin/polls" />
        <Stat label="Correction requests" value={data.corrections} to="/admin/corrections" tone="amber" hint={`${data.unreadMessages} unread contact messages`} />
      </div>
      {data.views && <ViewsPanel views={data.views} onSaved={reload} />}
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <Card title="Articles published, last 14 days">
          <div className="flex h-44 items-end gap-1.5" role="img" aria-label={`Published per day: ${days.map((d) => `${d.label} ${d.n}`).join(', ')}`}>
            {days.map((d) => (
              <div key={d.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[0.7rem] font-semibold text-ink-2">{d.n || ''}</span>
                <div className="w-full max-w-8 rounded-t bg-brand" style={{ height: `${(d.n / max) * 100}%`, minHeight: d.n ? 4 : 1, opacity: d.n ? 1 : 0.2 }} />
              </div>
            ))}
          </div>
          <div className="mt-1 flex gap-1.5 text-center text-[0.65rem] text-muted">{days.map((d, i) => <span key={d.key} className="flex-1">{i % 2 === 0 ? d.label : ''}</span>)}</div>
        </Card>
        <Card title="Most read">
          <ol className="space-y-2">
            {data.topArticles.map((t, i) => (
              <li key={t._id} className="flex gap-3 text-sm"><span className="w-5 font-display text-lg font-bold text-brand">{i + 1}</span><a href={articlePath(t)} target="_blank" rel="noopener" className="flex-1 font-semibold hover:text-brand">{t.title}</a><span className="text-muted">{num(t.views)}</span></li>
            ))}
          </ol>
        </Card>
        <Card title="Recent activity" actions={<Link to="/admin/audit" className="text-sm font-semibold text-brand">Full log</Link>}>
          <ul className="space-y-2.5 text-sm">
            {data.activity.map((l) => <li key={l._id}><span className="font-semibold">{l.actorName || 'System'}</span> <span className="text-ink-2">{l.summary || l.action}</span><span className="block text-xs text-muted">{timeAgo(l.createdAt)}</span></li>)}
            {!data.activity.length && <li className="text-muted">No activity yet</li>}
          </ul>
        </Card>
        <Card title="Recent notices" actions={<Link to="/admin/notices" className="text-sm font-semibold text-brand">Manage</Link>}>
          <ul className="space-y-2 text-sm">
            {data.notices.map((n) => <li key={n._id} className="flex items-center justify-between gap-2"><span className="font-semibold">{n.title}</span><Badge tone={['high', 'urgent'].includes(n.priority) ? 'red' : 'zinc'}>{n.priority}</Badge></li>)}
            {!data.notices.length && <li className="text-muted">No active notices</li>}
          </ul>
        </Card>
      </div>
    </div>
  );
}

// =============================================================== ARTICLES
const ART_TABS = [
  { value: '', label: 'All' }, { value: 'pending', label: 'Pending review' }, { value: 'published', label: 'Published' }, { value: 'scheduled', label: 'Scheduled' },
  { value: 'draft', label: 'Drafts' }, { value: 'correction', label: 'Correction' }, { value: 'rejected', label: 'Rejected' }, { value: 'unpublished', label: 'Unpublished' },
  { value: 'archived', label: 'Archived' },
];

export function AdminArticles({ approvals }) {
  const [sp, setSp] = useSearchParams();
  const status = approvals ? 'pending' : sp.get('status') || '';
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ q: '', language: '', category: '', district: '', author: sp.get('author') || '', from: '', to: '' });
  const cats = useFetch('/admin/categories');
  const reporters = useFetch('/admin/reporters', { params: { limit: 100 } });
  const { data, loading, reload } = useFetch('/admin/articles', { params: { status, page, ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) } });
  const [review, setReview] = useState(null);
  const confirm = useConfirm();
  const setFilter = (k) => (e) => { setFilters((f) => ({ ...f, [k]: e.target.value })); setPage(1); };

  const flag = async (a, k) => {
    try { await api.patch(`/admin/articles/${a._id}/flags`, { [k]: !a[k] }); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const del = async (a) => {
    if (!(await confirm({ title: 'Delete article permanently?', message: a.title, confirmText: 'Delete', danger: true }))) return;
    try { await api.delete(`/admin/articles/${a._id}`); toast.success('Article deleted'); reload(); } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div>
      <PageHeader title={approvals ? 'Article approvals' : 'Articles'} description={approvals ? 'Articles submitted by reporters, oldest first.' : undefined} actions={<Link to="/admin/articles/new"><Button icon={PenSquare}>New article</Button></Link>} />
      {!approvals && <Tabs value={status} onChange={(v) => { setPage(1); setSp(v ? { status: v } : {}); }} tabs={ART_TABS} />}
      <FilterBar>
        <input className="input w-56" placeholder="Search headline" value={filters.q} onChange={setFilter('q')} aria-label="Search headline" />
        <select className="input w-36" value={filters.language} onChange={setFilter('language')} aria-label="Language"><option value="">Both languages</option><option value="hi">Hindi</option><option value="en">English</option></select>
        <select className="input w-44" value={filters.category} onChange={setFilter('category')} aria-label="Category"><option value="">All categories</option>{cats.data?.items?.map((c) => <option key={c._id} value={c._id}>{c.parent ? '— ' : ''}{c.name}</option>)}</select>
        <select className="input w-44" value={filters.author} onChange={setFilter('author')} aria-label="Reporter"><option value="">All reporters</option>{reporters.data?.items?.map((r) => <option key={r._id} value={r._id}>{r.name}</option>)}</select>
        <select className="input w-40" value={filters.district} onChange={setFilter('district')} aria-label="District"><option value="">All districts</option>{UP_DISTRICTS.map((d) => <option key={d.en} value={d.en}>{d.en}</option>)}</select>
        <label className="text-xs text-muted">From<input type="date" className="input w-36" value={filters.from} onChange={setFilter('from')} /></label>
        <label className="text-xs text-muted">To<input type="date" className="input w-36" value={filters.to} onChange={setFilter('to')} /></label>
      </FilterBar>
      {loading && !data ? <Spinner /> : data?.items?.length ? (
        <Table>
          <thead><tr><th>Article</th><th>Reporter</th><th>Status</th><th>{status === 'pending' ? 'Submitted' : 'Publication date'}</th><th>Views</th><th className="text-right">Actions</th></tr></thead>
          <tbody>
            {data.items.map((a) => (
              <tr key={a._id}>
                <td className="max-w-md">
                  <div className="flex gap-3">
                    {a.featuredImage && <img src={mediaUrl(a.featuredImage)} alt="" className="h-12 w-16 shrink-0 rounded object-cover" />}
                    <div>
                      <Link to={`/admin/articles/${a._id}`} className="font-semibold hover:text-brand"><LangTag a={a} />{a.title}</Link>
                      <p className="text-xs text-muted">{a.category?.name}{a.subcategory ? ` / ${a.subcategory.name}` : ''}{a.district ? ` · ${a.district}` : ''}</p>
                      <div className="mt-1 flex gap-1">
                        <button type="button" onClick={() => flag(a, 'isBreaking')} className={`rounded px-1.5 py-0.5 text-[0.7rem] font-semibold ${a.isBreaking ? 'bg-brand text-white' : 'bg-mist text-muted'}`} title="Toggle breaking"><Zap className="inline size-3" /> Breaking</button>
                        <button type="button" onClick={() => flag(a, 'isFeatured')} className={`rounded px-1.5 py-0.5 text-[0.7rem] font-semibold ${a.isFeatured ? 'bg-marigold text-ink' : 'bg-mist text-muted'}`} title="Toggle featured"><Star className="inline size-3" /> Featured</button>
                      </div>
                    </div>
                  </div>
                </td>
                <td className="whitespace-nowrap">{a.authorName || a.author?.name}</td>
                <td><StatusBadge map={ARTICLE_STATUS} value={a.status} /></td>
                <td className="whitespace-nowrap text-muted">{enDateTime(status === 'pending' ? a.submittedAt || a.updatedAt : a.publishedAt)}</td>
                <td>{num(a.views)}</td>
                <td className="whitespace-nowrap text-right">
                  {a.status === 'pending' && <Button size="sm" variant="success" className="mr-1" onClick={() => setReview(a)}>Review</Button>}
                  {a.status === 'published' && <a href={articlePath(a)} target="_blank" rel="noopener" className="inline-flex rounded p-1.5 hover:bg-mist" aria-label="View live"><ExternalLink className="size-4" /></a>}
                  <Link to={`/admin/articles/${a._id}`} className="inline-flex rounded p-1.5 hover:bg-mist" aria-label="Edit"><Pencil className="size-4" /></Link>
                  <button type="button" onClick={() => del(a)} className="inline-flex rounded p-1.5 text-red-700 hover:bg-red-50" aria-label="Delete"><Trash2 className="size-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : <Empty title={approvals ? 'No articles waiting for review' : 'No articles found'} />}
      {data && <Pagination page={page} pages={data.pages} onPage={setPage} />}
      {review && <ReviewModal articleId={review._id} onClose={() => setReview(null)} onDone={() => { setReview(null); reload(); }} />}
    </div>
  );
}

function ReviewActions({ article, onDone }) {
  const [note, setNote] = useState('');
  const [when, setWhen] = useState('');
  const [busy, setBusy] = useState('');
  const act = async (action) => {
    setBusy(action);
    try {
      const { data } = await api.post(`/admin/articles/${article._id}/review`, { action, note: note || undefined, publishedAt: when ? new Date(when).toISOString() : undefined });
      toast.success(`Article ${data.article.status}`);
      setNote('');
      onDone?.(data.article);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };
  const s = article.status;
  return (
    <div className="space-y-3">
      {s === 'archived' && <p className="rounded bg-mist px-3 py-2 text-sm">Archived{article.archivedAt ? ` on ${enDate(article.archivedAt)}` : ''} because it was older than the archive age. It is hidden from the website and its images were deleted. <b>Approve &amp; publish</b> puts it back online with today’s date.</p>}
      <Textarea label="Note to reporter" rows={2} value={note} onChange={(e) => setNote(e.target.value)} hint="Required for rejection or correction" />
      {['pending', 'draft', 'correction', 'rejected', 'unpublished', 'scheduled'].includes(s) && <Input type="datetime-local" label="Publish at (optional)" value={when} onChange={(e) => setWhen(e.target.value)} hint="Leave empty to publish now" />}
      <div className="flex flex-wrap gap-2">
        {s !== 'published' && <Button variant="success" icon={Check} loading={busy === 'approve'} onClick={() => act('approve')}>{when && new Date(when) > new Date() ? 'Approve & schedule' : 'Approve & publish'}</Button>}
        {['pending', 'draft', 'published', 'scheduled'].includes(s) && <Button variant="gold" icon={RotateCcw} loading={busy === 'correction'} onClick={() => act('correction')}>Request correction</Button>}
        {s !== 'rejected' && s !== 'published' && <Button variant="danger" icon={X} loading={busy === 'reject'} onClick={() => act('reject')}>Reject</Button>}
        {['published', 'scheduled'].includes(s) && <Button variant="outline" icon={EyeOff} loading={busy === 'unpublish'} onClick={() => act('unpublish')}>Unpublish</Button>}
      </div>
    </div>
  );
}

function ReviewModal({ articleId, onClose, onDone }) {
  const { data } = useFetch(`/admin/articles/${articleId}`);
  const a = data?.article;
  return (
    <Modal open onClose={onClose} title="Review article" size="lg">
      {!a ? <Spinner /> : (
        <div className="grid gap-6 md:grid-cols-[1.5fr_1fr]">
          <article className="max-h-[65vh] overflow-y-auto pr-2">
            <p className="text-sm text-muted">{a.category?.name} · {a.author?.name} · {a.district}</p>
            <h2 className="mt-1 font-display text-3xl font-bold leading-tight">{a.title}</h2>
            {a.summary && <p className="mt-2 text-ink-2">{a.summary}</p>}
            {a.featuredImage && <img src={mediaUrl(a.featuredImage)} alt="" className="mt-3 w-full rounded" />}
            <div className="prose-news mt-4 !text-base" dangerouslySetInnerHTML={{ __html: a.content }} />
          </article>
          <div>
            <ReviewActions article={a} onDone={onDone} />
            <Link to={`/admin/articles/${a._id}`} className="mt-4 inline-block text-sm font-semibold text-brand">Open full editor</Link>
          </div>
        </div>
      )}
    </Modal>
  );
}

export function AdminArticleEdit() {
  const { id } = useParams();
  const nav = useNavigate();
  const isNew = !id || id === 'new';
  const { data, loading, error, setData, reload } = useFetch(isNew ? null : `/admin/articles/${id}`);
  if (!isNew && loading && !data) return <Spinner />;
  if (error) return <ErrorBox error={error} />;
  const a = data?.article;
  return (
    <div>
      <PageHeader title={isNew ? 'New article' : 'Edit article'} back={{ to: '/admin/articles', label: 'Articles' }}
        actions={a && <>{a.status === 'published' && <a href={articlePath(a)} target="_blank" rel="noopener"><Button variant="outline" icon={Eye}>View live</Button></a>}<StatusBadge map={ARTICLE_STATUS} value={a.status} /></>} />
      {a && (
        <div className="mb-6 grid gap-6 lg:grid-cols-[1fr_1fr]">
          <Card title="Review & publishing"><ReviewActions article={a} onDone={() => reload()} /></Card>
          <Card title="History">
            <ol className="max-h-56 space-y-2 overflow-y-auto text-sm">
              {[...(a.history || [])].reverse().map((h, i) => (
                <li key={i} className="border-l-2 border-line pl-3"><span className="font-semibold">{h.action}</span>{h.note && <span className="text-ink-2"> — {h.note}</span>}<span className="block text-xs text-muted">{h.byName || h.by?.name || 'System'} · {enDateTime(h.at)}</span></li>
              ))}
            </ol>
          </Card>
        </div>
      )}
      <ArticleForm key={a?.updatedAt || 'new'} article={a} mode="admin" onSaved={(saved) => { if (isNew) nav(`/admin/articles/${saved._id}`, { replace: true }); else reload(); }} />
    </div>
  );
}

// =============================================================== COMMENTS
export function AdminComments() {
  const [sp] = useSearchParams();
  const [status, setStatus] = useState(sp.get('status') || 'pending');
  const [page, setPage] = useState(1);
  const [f, setF] = useState({ q: '', from: '', to: '' });
  const [sel, setSel] = useState([]);
  const { data, loading, reload } = useFetch('/admin/comments', { params: { status: status || undefined, user: sp.get('user') || undefined, page, ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)) } });
  const settings = useFetch('/admin/settings');
  const confirm = useConfirm();
  const setStatusOf = async (c, s) => { try { await api.patch(`/admin/comments/${c._id}`, { status: s }); reload(); } catch (e) { toast.error(errMsg(e)); } };
  const bulk = async (action) => { try { await api.post('/admin/comments/bulk', { ids: sel, action }); setSel([]); toast.success('Updated'); reload(); } catch (e) { toast.error(errMsg(e)); } };
  const block = async (c) => {
    if (!(await confirm({ title: `Block ${c.user?.name}?`, message: 'They will be logged out, cannot log in again, and all their comments will be hidden.', confirmText: 'Block user', danger: true }))) return;
    try { const { data: r } = await api.post(`/admin/comments/block-user/${c.user._id}`); toast.success(r.message); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const del = async (c) => { if (await confirm({ title: 'Delete comment?', message: c.content, danger: true, confirmText: 'Delete' })) { await api.delete(`/admin/comments/${c._id}`); reload(); } };
  const toggleGlobal = async (v) => { await api.put('/admin/settings', { commentsEnabled: v }); settings.reload(); toast.success(v ? 'Comments turned on' : 'Comments turned off'); };
  const s = settings.data?.settings;
  return (
    <div>
      <PageHeader title="Comments" />
      {s && (
        <Card className="mb-5"><div className="flex flex-wrap gap-8">
          <Toggle label="Comments on the website" checked={s.commentsEnabled} onChange={toggleGlobal} hint="Turn off to close comments everywhere" />
          <Toggle label="Publish comments without moderation" checked={s.commentAutoApprove} onChange={async (v) => { await api.put('/admin/settings', { commentAutoApprove: v }); settings.reload(); }} />
        </div><p className="mt-3 text-xs text-muted">To close comments on one article, open it in the editor and turn off “Allow comments”.</p></Card>
      )}
      <Tabs value={status} onChange={(v) => { setStatus(v); setPage(1); setSel([]); }} tabs={[{ value: 'pending', label: 'Pending' }, { value: 'approved', label: 'Approved' }, { value: 'hidden', label: 'Hidden' }, { value: 'rejected', label: 'Rejected' }, { value: '', label: 'All' }]} />
      <FilterBar>
        <input className="input w-60" placeholder="Search text" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} aria-label="Search" />
        <label className="text-xs text-muted">From<input type="date" className="input w-36" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></label>
        <label className="text-xs text-muted">To<input type="date" className="input w-36" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></label>
        {sel.length > 0 && <div className="ml-auto flex gap-2"><span className="self-center text-sm">{sel.length} selected</span><Button size="sm" variant="success" onClick={() => bulk('approved')}>Approve</Button><Button size="sm" variant="outline" onClick={() => bulk('hidden')}>Hide</Button><Button size="sm" variant="danger" onClick={() => bulk('delete')}>Delete</Button></div>}
      </FilterBar>
      {loading && !data ? <Spinner /> : data?.items?.length ? (
        <Table>
          <thead><tr><th><input type="checkbox" aria-label="Select all" checked={sel.length === data.items.length} onChange={(e) => setSel(e.target.checked ? data.items.map((c) => c._id) : [])} /></th><th>Comment</th><th>User</th><th>Article</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
          <tbody>
            {data.items.map((c) => (
              <tr key={c._id}>
                <td><input type="checkbox" aria-label="Select" checked={sel.includes(c._id)} onChange={(e) => setSel((x) => (e.target.checked ? [...x, c._id] : x.filter((i) => i !== c._id)))} /></td>
                <td className="max-w-sm"><p className="whitespace-pre-line">{c.content}</p><p className="text-xs text-muted">{enDateTime(c.createdAt)}</p></td>
                <td className="whitespace-nowrap">{c.user?.name}{c.user?.status === 'blocked' && <Badge tone="red" className="ml-1">blocked</Badge>}</td>
                <td className="max-w-xs">{c.article && <a href={articlePath(c.article)} target="_blank" rel="noopener" className="text-sm hover:text-brand">{c.article.title}</a>}</td>
                <td><Badge tone={{ approved: 'green', pending: 'amber', rejected: 'red', hidden: 'zinc' }[c.status]}>{c.status}</Badge></td>
                <td className="whitespace-nowrap text-right">
                  {c.status !== 'approved' && <button type="button" onClick={() => setStatusOf(c, 'approved')} className="rounded p-1.5 text-emerald-700 hover:bg-emerald-50" aria-label="Approve" title="Approve"><Check className="size-4" /></button>}
                  {c.status !== 'hidden' && <button type="button" onClick={() => setStatusOf(c, 'hidden')} className="rounded p-1.5 hover:bg-mist" aria-label="Hide" title="Hide"><EyeOff className="size-4" /></button>}
                  {c.status !== 'rejected' && <button type="button" onClick={() => setStatusOf(c, 'rejected')} className="rounded p-1.5 hover:bg-mist" aria-label="Reject" title="Reject"><X className="size-4" /></button>}
                  {c.user && c.user.status !== 'blocked' && <button type="button" onClick={() => block(c)} className="rounded p-1.5 text-red-700 hover:bg-red-50" aria-label="Block user" title="Block user"><Ban className="size-4" /></button>}
                  <button type="button" onClick={() => del(c)} className="rounded p-1.5 text-red-700 hover:bg-red-50" aria-label="Delete" title="Delete"><Trash2 className="size-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : <Empty title="No comments here" />}
      {data && <Pagination page={page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}

// =============================================================== CATEGORIES
const emptyCat = { name: '', nameEn: '', slug: '', description: '', descriptionEn: '', parent: '', order: 0, image: '', active: true, showInMenu: true, showOnHome: true };
export function AdminCategories() {
  const { data, loading, reload } = useFetch('/admin/categories');
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const items = data?.items || [];
  const parents = items.filter((c) => !c.parent);
  const save = async () => {
    setBusy(true);
    try {
      const body = { ...edit, parent: edit.parent || null, order: Number(edit.order) || 0 };
      ['_id', 'articles', 'createdAt', 'updatedAt', '__v'].forEach((k) => delete body[k]);
      if (edit._id) await api.put(`/admin/categories/${edit._id}`, body); else await api.post('/admin/categories', body);
      toast.success('Category saved');
      setEdit(null);
      reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/admin/categories/${del._id}`, { params: target ? { reassignTo: target } : {} });
      toast.success('Category deleted');
      setDel(null); setTarget('');
      reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const Row = ({ c, child }) => (
    <tr>
      <td className={child ? 'pl-10' : ''}><span className="font-semibold">{child && '— '}{c.name}</span> <span className="text-muted">{c.nameEn}</span></td>
      <td className="text-muted">/{c.slug}</td>
      <td>{c.order}</td>
      <td>{c.articles}</td>
      <td className="space-x-1">{c.active ? <Badge tone="green">active</Badge> : <Badge>inactive</Badge>}{c.showInMenu && <Badge tone="blue">menu</Badge>}{!c.parent && c.showOnHome && <Badge tone="gold">home</Badge>}</td>
      <td className="whitespace-nowrap text-right">
        <button type="button" onClick={() => setEdit({ ...emptyCat, ...c, parent: c.parent || '' })} className="rounded p-1.5 hover:bg-mist" aria-label="Edit"><Pencil className="size-4" /></button>
        <button type="button" onClick={() => setDel(c)} className="rounded p-1.5 text-red-700 hover:bg-red-50" aria-label="Delete"><Trash2 className="size-4" /></button>
      </td>
    </tr>
  );
  return (
    <div>
      <PageHeader title="Categories" description="Main categories appear in the menu and homepage. Subcategories appear under their parent." actions={<Button icon={Plus} onClick={() => setEdit({ ...emptyCat, order: items.length + 1 })}>Add category</Button>} />
      {loading && !data ? <Spinner /> : (
        <Table>
          <thead><tr><th>Name</th><th>URL</th><th>Order</th><th>Articles</th><th>Visibility</th><th /></tr></thead>
          <tbody>{parents.map((p) => [<Row key={p._id} c={p} />, ...items.filter((c) => String(c.parent) === String(p._id)).map((c) => <Row key={c._id} c={c} child />)])}</tbody>
        </Table>
      )}
      <Modal open={Boolean(edit)} onClose={() => setEdit(null)} title={edit?._id ? 'Edit category' : 'Add category'} footer={<><Button variant="outline" onClick={() => setEdit(null)}>Cancel</Button><Button onClick={save} loading={busy}>Save category</Button></>}>
        {edit && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Name (Hindi)" required value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            <Input label="Name (English)" value={edit.nameEn} onChange={(e) => setEdit({ ...edit, nameEn: e.target.value })} />
            <Input label="URL slug" value={edit.slug} onChange={(e) => setEdit({ ...edit, slug: e.target.value })} hint="Generated from the English name if empty" />
            <Select label="Parent category" value={edit.parent} onChange={(e) => setEdit({ ...edit, parent: e.target.value })}>
              <option value="">None (main category)</option>{parents.filter((p) => p._id !== edit._id).map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
            </Select>
            <Input label="Display order" type="number" value={edit.order} onChange={(e) => setEdit({ ...edit, order: e.target.value })} />
            <Textarea label="Description (Hindi)" rows={2} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
            <Textarea label="Description (English)" rows={2} value={edit.descriptionEn || ''} onChange={(e) => setEdit({ ...edit, descriptionEn: e.target.value })} hint="Shown on the English website" />
            <ImageUpload label="Image / icon (optional)" aspect="aspect-[3/1]" value={edit.image} onChange={(v) => setEdit({ ...edit, image: v })} className="sm:col-span-2" />
            <div className="space-y-3 sm:col-span-2">
              <Toggle label="Active" checked={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} />
              <Toggle label="Show in header menu" checked={edit.showInMenu} onChange={(v) => setEdit({ ...edit, showInMenu: v })} />
              {!edit.parent && <Toggle label="Show as a section on the homepage" checked={edit.showOnHome} onChange={(v) => setEdit({ ...edit, showOnHome: v })} />}
            </div>
          </div>
        )}
      </Modal>
      <Modal open={Boolean(del)} onClose={() => setDel(null)} title={`Delete “${del?.name}”?`} size="sm" footer={<><Button variant="outline" onClick={() => setDel(null)}>Cancel</Button><Button onClick={remove} loading={busy} disabled={del?.articles > 0 && !del?.parent && !target}>Delete category</Button></>}>
        {del?.articles > 0 ? (
          del.parent ? <p>{del.articles} articles use this subcategory. They stay in the parent category.</p> : (
            <div className="space-y-3"><p>{del.articles} articles use this category. Choose where to move them.</p>
              <Select label="Move articles to" value={target} onChange={(e) => setTarget(e.target.value)}><option value="">Select category</option>{parents.filter((p) => p._id !== del._id).map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</Select>
            </div>
          )
        ) : <p>This category has no articles.</p>}
      </Modal>
    </div>
  );
}

export { enDate, toLocalInput };
