import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Eye, Download, Paperclip, MailOpen, Mail, BarChart3 } from 'lucide-react';
import { api, apiUrl, errMsg, mediaUrl, uploadDocument } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { enDate, enDateTime, toLocalInput, num } from '../../lib/format';
import { AD_POSITIONS, UP_DISTRICTS } from '../../lib/constants';
import { PageHeader, Card, Table, FilterBar } from '../../components/panel/PanelLayout';
import { PopupView } from '../../components/layout/PopupManager';
import { Button, Input, Select, Textarea, Spinner, Empty, Tabs, Pagination, Badge, Modal, Toggle, ImageUpload, useConfirm } from '../../components/ui';

const dt = (v) => (v ? new Date(v).toISOString() : null);
const isLive = (x) => x.active && (!x.startAt || new Date(x.startAt) <= new Date()) && (!x.endAt || new Date(x.endAt) >= new Date());

function useCrud(base) {
  const confirm = useConfirm();
  const save = async (item, body, done) => {
    try {
      if (item._id) await api.put(`${base}/${item._id}`, body); else await api.post(base, body);
      toast.success('Saved');
      done?.();
    } catch (e) { toast.error(errMsg(e)); }
  };
  const remove = async (item, label, done) => {
    if (!(await confirm({ title: `Delete ${label}?`, message: item.title || item.question, danger: true, confirmText: 'Delete' }))) return;
    try { await api.delete(`${base}/${item._id}`); toast.success('Deleted'); done?.(); } catch (e) { toast.error(errMsg(e)); }
  };
  return { save, remove };
}

// =============================================================== ADS / BANNERS
const EDITION = { all: 'Hindi & English websites', hi: 'Hindi website only', en: 'English website only' };
function EditionSelect({ value, onChange, className, hint }) {
  return (
    <Select label="Show on" className={className} value={value || 'all'} onChange={(e) => onChange(e.target.value)} hint={hint}>
      {Object.entries(EDITION).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </Select>
  );
}

const emptyAd = { title: '', description: '', image: '', link: '', position: 'home_top', device: 'all', order: 0, active: true, startAt: '', endAt: '' };
export function AdminAds() {
  const [pos, setPos] = useState('');
  const { data, loading, reload } = useFetch('/admin/ads', { params: { position: pos || undefined } });
  const [edit, setEdit] = useState(null);
  const [preview, setPreview] = useState(null);
  const { save, remove } = useCrud('/admin/ads');
  const submit = () => {
    const { _id, impressions, clicks, createdAt, updatedAt, __v, ...body } = edit; // eslint-disable-line no-unused-vars
    save(edit, { ...body, order: Number(body.order) || 0, startAt: dt(body.startAt), endAt: dt(body.endAt), link: body.link || undefined }, () => { setEdit(null); reload(); });
  };
  return (
    <div>
      <PageHeader title="Ads & banners" description="Upload banner creatives and choose where they appear." actions={<Button icon={Plus} onClick={() => setEdit({ ...emptyAd })}>Add banner</Button>} />
      <Tabs value={pos} onChange={setPos} tabs={[{ value: '', label: 'All positions' }, ...Object.entries(AD_POSITIONS).map(([value, label]) => ({ value, label }))]} />
      {loading && !data ? <Spinner /> : data?.items?.length ? (
        <Table>
          <thead><tr><th>Banner</th><th>Position</th><th>Device</th><th>Schedule</th><th>Status</th><th>Clicks / views</th><th /></tr></thead>
          <tbody>{data.items.map((a) => (
            <tr key={a._id}>
              <td><div className="flex items-center gap-3"><img src={mediaUrl(a.image)} alt="" className="h-12 w-28 rounded object-contain" /><div><p className="font-semibold">{a.title}</p>{a.link && <p className="max-w-56 truncate text-xs text-muted">{a.link}</p>}</div></div></td>
              <td>{AD_POSITIONS[a.position]}<span className="block text-xs text-muted">Order {a.order}</span></td>
              <td className="capitalize">{a.device}</td>
              <td className="whitespace-nowrap text-sm text-muted">{a.startAt ? enDate(a.startAt) : 'Now'} – {a.endAt ? enDate(a.endAt) : 'No end'}</td>
              <td>{isLive(a) ? <Badge tone="green">Live</Badge> : a.active ? <Badge tone="amber">Scheduled/expired</Badge> : <Badge>Inactive</Badge>}</td>
              <td className="text-sm">{num(a.clicks)} / {num(a.impressions)}</td>
              <td className="whitespace-nowrap text-right">
                <button type="button" onClick={() => setPreview(a)} className="rounded p-1.5 hover:bg-mist" aria-label="Preview"><Eye className="size-4" /></button>
                <button type="button" onClick={() => setEdit({ ...emptyAd, ...a, startAt: toLocalInput(a.startAt), endAt: toLocalInput(a.endAt), link: a.link || '' })} className="rounded p-1.5 hover:bg-mist" aria-label="Edit"><Pencil className="size-4" /></button>
                <button type="button" onClick={() => remove(a, 'banner', reload)} className="rounded p-1.5 text-red-700 hover:bg-red-50" aria-label="Delete"><Trash2 className="size-4" /></button>
              </td>
            </tr>
          ))}</tbody>
        </Table>
      ) : <Empty title="No banners yet" action={<Button size="sm" onClick={() => setEdit({ ...emptyAd })}>Add banner</Button>} />}
      <Modal open={Boolean(edit)} onClose={() => setEdit(null)} title={edit?._id ? 'Edit banner' : 'Add banner'} footer={<><Button variant="outline" onClick={() => setPreview(edit)} disabled={!edit?.image}>Preview</Button><Button onClick={submit}>Save banner</Button></>}>
        {edit && (
          <div className="grid gap-4 sm:grid-cols-2">
            <ImageUpload label="Banner image" kind="ad" width={1600} aspect="aspect-[4/1]" className="sm:col-span-2" value={edit.image} onChange={(v) => setEdit({ ...edit, image: v })} hint="Suggested: top/middle/footer 1200×150 or 970×90, sidebar 300×250 or 300×600, mobile 320×100. GIF animations are kept." />
            <Input label="Title" required value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
            <Input label="Click-through URL" placeholder="https://" value={edit.link} onChange={(e) => setEdit({ ...edit, link: e.target.value })} />
            <Select label="Position" value={edit.position} onChange={(e) => setEdit({ ...edit, position: e.target.value })}>{Object.entries(AD_POSITIONS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
            <Select label="Device" value={edit.device} onChange={(e) => setEdit({ ...edit, device: e.target.value })}><option value="all">Desktop & mobile</option><option value="desktop">Desktop only</option><option value="mobile">Mobile only</option></Select>
            <Input label="Start (optional)" type="datetime-local" value={edit.startAt} onChange={(e) => setEdit({ ...edit, startAt: e.target.value })} />
            <Input label="End / expiry (optional)" type="datetime-local" value={edit.endAt} onChange={(e) => setEdit({ ...edit, endAt: e.target.value })} />
            <Input label="Display order" type="number" value={edit.order} onChange={(e) => setEdit({ ...edit, order: e.target.value })} />
            <div className="self-end pb-2"><Toggle label="Active" checked={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} /></div>
            <Textarea label="Description (internal note)" rows={2} className="sm:col-span-2" value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
          </div>
        )}
      </Modal>
      <Modal open={Boolean(preview)} onClose={() => setPreview(null)} title={`Preview: ${AD_POSITIONS[preview?.position] || ''}`} size="lg">
        {preview && <div className="rounded bg-mist p-6 text-center"><span className="mb-1 block text-[0.68rem] text-zinc-400">विज्ञापन</span><img src={mediaUrl(preview.image)} alt={preview.title} className={`mx-auto bg-transparent ${preview.position === 'sidebar' ? 'max-w-[300px]' : 'w-full'}`} /></div>}
      </Modal>
    </div>
  );
}

// =============================================================== POPUPS
const emptyPopup = { kind: 'image', title: '', description: '', image: '', link: '', linkText: '', startAt: '', endAt: '', active: false, frequency: 'session', language: 'all' };
const FREQ = { every: 'Every page load', session: 'Once per visit', daily: 'Once per day', once: 'Only once' };
export function AdminPopups() {
  const { data, loading, reload } = useFetch('/admin/popups');
  const [edit, setEdit] = useState(null);
  const [preview, setPreview] = useState(null);
  const { save, remove } = useCrud('/admin/popups');
  const submit = () => {
    const { _id, createdAt, updatedAt, __v, ...body } = edit; // eslint-disable-line no-unused-vars
    save(edit, { ...body, startAt: dt(body.startAt), endAt: dt(body.endAt) }, () => { setEdit(null); reload(); });
  };
  return (
    <div>
      <PageHeader title="Popups" description="One popup can be live per website. Activating a popup turns off the others shown on the same website." actions={<Button icon={Plus} onClick={() => setEdit({ ...emptyPopup })}>Add popup</Button>} />
      {loading && !data ? <Spinner /> : data?.items?.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.items.map((p) => (
            <Card key={p._id} pad={false}>
              {p.kind === 'image' && p.image ? <img src={mediaUrl(p.image)} alt="" className="h-40 w-full rounded-t-lg object-cover" /> : <div className="h-40 rounded-t-lg bg-brand p-4 font-display text-2xl font-bold text-white">{p.title}</div>}
              <div className="p-4">
                <div className="flex items-center justify-between gap-2"><p className="font-semibold">{p.title}</p>{isLive(p) ? <Badge tone="green">Live</Badge> : p.active ? <Badge tone="amber">Outside dates</Badge> : <Badge>Off</Badge>}</div>
                <p className="mt-1 text-sm text-muted">{EDITION[p.language || 'all']} · {FREQ[p.frequency]} · {p.startAt ? enDate(p.startAt) : 'now'} – {p.endAt ? enDate(p.endAt) : 'no end'}</p>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" variant="outline" icon={Eye} onClick={() => setPreview(p)}>Preview</Button>
                  <Button size="sm" variant="outline" icon={Pencil} onClick={() => setEdit({ ...emptyPopup, ...p, startAt: toLocalInput(p.startAt), endAt: toLocalInput(p.endAt) })}>Edit</Button>
                  <Button size="sm" variant="danger" icon={Trash2} onClick={() => remove(p, 'popup', reload)} aria-label="Delete" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : <Empty title="No popups yet" />}
      <Modal open={Boolean(edit)} onClose={() => setEdit(null)} title={edit?._id ? 'Edit popup' : 'Add popup'} footer={<><Button variant="outline" onClick={() => setPreview(edit)}>Preview</Button><Button onClick={submit}>Save popup</Button></>}>
        {edit && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Type" value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value })}><option value="image">Image</option><option value="text">Text announcement</option></Select>
            <Select label="How often" value={edit.frequency} onChange={(e) => setEdit({ ...edit, frequency: e.target.value })}>{Object.entries(FREQ).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
            <EditionSelect className="sm:col-span-2" value={edit.language} onChange={(v) => setEdit({ ...edit, language: v })} hint="Write the popup text in the language of the website it appears on." />
            <Input label="Title" required className="sm:col-span-2" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
            {edit.kind === 'image' ? <ImageUpload label="Popup image" kind="ad" aspect="aspect-[4/5]" className="sm:col-span-2 sm:max-w-xs" value={edit.image} onChange={(v) => setEdit({ ...edit, image: v })} /> : <Textarea label="Message" rows={3} className="sm:col-span-2" value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />}
            <Input label="Link (optional)" placeholder="https:// or /polls" value={edit.link} onChange={(e) => setEdit({ ...edit, link: e.target.value })} />
            {edit.kind === 'text' && <Input label="Button text" value={edit.linkText} onChange={(e) => setEdit({ ...edit, linkText: e.target.value })} />}
            <Input label="Start (optional)" type="datetime-local" value={edit.startAt} onChange={(e) => setEdit({ ...edit, startAt: e.target.value })} />
            <Input label="End (optional)" type="datetime-local" value={edit.endAt} onChange={(e) => setEdit({ ...edit, endAt: e.target.value })} />
            <Toggle label="Active" checked={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} />
          </div>
        )}
      </Modal>
      {preview && <PopupView popup={preview} onClose={() => setPreview(null)} />}
    </div>
  );
}

// =============================================================== POLLS
const emptyPoll = { question: '', description: '', options: [{ text: '' }, { text: '' }], startAt: '', endAt: '', status: 'active', resultVisibility: 'after_vote', requireLogin: false, showOnHome: true, notify: false, language: 'all' };
const STATE_TONE = { active: 'green', closed: 'zinc', paused: 'amber', draft: 'zinc', archived: 'zinc', upcoming: 'blue' };
export function AdminPolls() {
  const [status, setStatus] = useState('');
  const { data, loading, reload } = useFetch('/admin/polls', { params: { status: status || undefined } });
  const [edit, setEdit] = useState(null);
  const [results, setResults] = useState(null);
  const { save, remove } = useCrud('/admin/polls');
  const submit = () => {
    const body = { ...edit, options: edit.options.filter((o) => o.text.trim()), startAt: dt(edit.startAt), endAt: dt(edit.endAt) };
    ['_id', 'state', 'totalVotes', 'showResults', 'hasVoted', 'votedOption', 'createdAt'].forEach((k) => delete body[k]);
    save(edit, body, () => { setEdit(null); reload(); });
  };
  const setSt = async (p, s) => { try { await api.patch(`/admin/polls/${p._id}/status`, { status: s }); toast.success(`Poll ${s}`); reload(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <div>
      <PageHeader title="Polls" actions={<Button icon={Plus} onClick={() => setEdit({ ...emptyPoll, options: [{ text: '' }, { text: '' }] })}>Create poll</Button>} />
      <Tabs value={status} onChange={setStatus} tabs={[{ value: '', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'paused', label: 'Paused' }, { value: 'closed', label: 'Closed' }, { value: 'draft', label: 'Draft' }, { value: 'archived', label: 'Archived' }]} />
      {loading && !data ? <Spinner /> : data?.items?.length ? (
        <Table>
          <thead><tr><th>Question</th><th>State</th><th>Votes</th><th>Results shown</th><th>Ends</th><th className="text-right">Actions</th></tr></thead>
          <tbody>{data.items.map((p) => (
            <tr key={p._id}>
              <td className="max-w-md"><p className="font-semibold">{p.question}</p><p className="text-xs text-muted">{EDITION[p.language || 'all']}</p></td>
              <td><Badge tone={STATE_TONE[p.state]}>{p.state}</Badge></td>
              <td>{num(p.totalVotes)}</td>
              <td className="text-sm">{{ always: 'Always', after_vote: 'After voting', after_close: 'After closing' }[p.resultVisibility]}</td>
              <td className="whitespace-nowrap text-sm text-muted">{p.endAt ? enDateTime(p.endAt) : '—'}</td>
              <td className="whitespace-nowrap text-right">
                <button type="button" onClick={() => setResults(p)} className="rounded p-1.5 hover:bg-mist" aria-label="Results"><BarChart3 className="size-4" /></button>
                {p.state === 'active' && <Button size="sm" variant="ghost" onClick={() => setSt(p, 'paused')}>Pause</Button>}
                {['paused', 'draft'].includes(p.status) && <Button size="sm" variant="ghost" onClick={() => setSt(p, 'active')}>Publish</Button>}
                {['active', 'paused'].includes(p.status) && <Button size="sm" variant="ghost" onClick={() => setSt(p, 'closed')}>Close</Button>}
                {p.status === 'closed' && <Button size="sm" variant="ghost" onClick={() => setSt(p, 'archived')}>Archive</Button>}
                <button type="button" onClick={() => setEdit({ ...emptyPoll, ...p, startAt: toLocalInput(p.startAt), endAt: toLocalInput(p.endAt) })} className="rounded p-1.5 hover:bg-mist" aria-label="Edit"><Pencil className="size-4" /></button>
                <button type="button" onClick={() => remove(p, 'poll', reload)} className="rounded p-1.5 text-red-700 hover:bg-red-50" aria-label="Delete"><Trash2 className="size-4" /></button>
              </td>
            </tr>
          ))}</tbody>
        </Table>
      ) : <Empty title="No polls" />}
      <Modal open={Boolean(edit)} onClose={() => setEdit(null)} title={edit?._id ? 'Edit poll' : 'Create poll'} footer={<Button onClick={submit}>Save poll</Button>}>
        {edit && (
          <div className="space-y-4">
            <EditionSelect value={edit.language} onChange={(v) => setEdit({ ...edit, language: v })} hint="Create separate polls for each language, or one poll for both websites." />
            <Textarea label="Question" rows={2} required value={edit.question} onChange={(e) => setEdit({ ...edit, question: e.target.value })} />
            <div>
              <span className="label">Answer options</span>
              <div className="space-y-2">
                {edit.options.map((o, i) => (
                  <div key={o._id || i} className="flex gap-2">
                    <input className="input" value={o.text} placeholder={`Option ${i + 1}`} onChange={(e) => setEdit({ ...edit, options: edit.options.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })} aria-label={`Option ${i + 1}`} />
                    {edit.options.length > 2 && <button type="button" onClick={() => setEdit({ ...edit, options: edit.options.filter((_, j) => j !== i) })} className="rounded px-2 text-red-700 hover:bg-red-50" aria-label="Remove option"><Trash2 className="size-4" /></button>}
                  </div>
                ))}
              </div>
              {edit.options.length < 10 && <Button size="sm" variant="ghost" icon={Plus} className="mt-1" onClick={() => setEdit({ ...edit, options: [...edit.options, { text: '' }] })}>Add option</Button>}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Starts" type="datetime-local" value={edit.startAt} onChange={(e) => setEdit({ ...edit, startAt: e.target.value })} hint="Empty = now" />
              <Input label="Ends" type="datetime-local" value={edit.endAt} onChange={(e) => setEdit({ ...edit, endAt: e.target.value })} hint="Closes automatically" />
              <Select label="Status" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}><option value="draft">Draft</option><option value="active">Published</option><option value="paused">Paused</option><option value="closed">Closed</option><option value="archived">Archived</option></Select>
              <Select label="Show results" value={edit.resultVisibility} onChange={(e) => setEdit({ ...edit, resultVisibility: e.target.value })}><option value="always">Always (before voting)</option><option value="after_vote">After the person votes</option><option value="after_close">Only after the poll closes</option></Select>
            </div>
            <Toggle label="Only logged-in users can vote" checked={edit.requireLogin} onChange={(v) => setEdit({ ...edit, requireLogin: v })} hint="Otherwise one vote per browser/device is allowed" />
            <Toggle label="Show on homepage" checked={edit.showOnHome} onChange={(v) => setEdit({ ...edit, showOnHome: v })} />
            {!edit._id && <Toggle label="Send a website notification" checked={edit.notify} onChange={(v) => setEdit({ ...edit, notify: v })} />}
          </div>
        )}
      </Modal>
      <Modal open={Boolean(results)} onClose={() => setResults(null)} title="Poll results" footer={results && <a href={apiUrl(`/admin/polls/${results._id}/export`)}><Button variant="outline" icon={Download}>Export CSV</Button></a>}>
        {results && (
          <div>
            <p className="font-semibold">{results.question}</p>
            <p className="mb-3 text-sm text-muted">{num(results.totalVotes)} votes</p>
            <div className="space-y-2">{results.options.map((o) => { const p = results.totalVotes ? Math.round((o.votes / results.totalVotes) * 100) : 0; return (
              <div key={o._id}><div className="flex justify-between text-sm"><span>{o.text}</span><span className="font-semibold">{o.votes} ({p}%)</span></div><div className="mt-1 h-2.5 rounded bg-mist"><div className="h-full rounded bg-brand" style={{ width: `${p}%` }} /></div></div>
            ); })}</div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// =============================================================== NOTIFICATIONS
const emptyNotif = { title: '', message: '', link: '', audience: 'all', type: 'general', expiresAt: '' };
export function AdminNotifications() {
  const [page, setPage] = useState(1);
  const { data, loading, reload } = useFetch('/admin/notifications', { params: { page } });
  const [edit, setEdit] = useState(null);
  const { save, remove } = useCrud('/admin/notifications');
  const AUD = { all: 'Everyone (incl. visitors)', users: 'Registered users', reporters: 'Reporters', admins: 'Administrators' };
  return (
    <div>
      <PageHeader title="Notifications" description="Messages shown under the bell icon. Reporters and users also get automatic status notifications." actions={<Button icon={Plus} onClick={() => setEdit({ ...emptyNotif })}>Send notification</Button>} />
      {loading && !data ? <Spinner /> : data?.items?.length ? (
        <Table>
          <thead><tr><th>Notification</th><th>Audience</th><th>Read by</th><th>Sent</th><th /></tr></thead>
          <tbody>{data.items.map((n) => (
            <tr key={n._id}>
              <td className="max-w-md"><p className="font-semibold">{n.title}</p>{n.message && <p className="text-sm text-muted">{n.message}</p>}{n.link && <p className="text-xs text-brand">{n.link}</p>}</td>
              <td>{AUD[n.audience]}</td><td>{n.readCount}</td><td className="whitespace-nowrap text-muted">{enDateTime(n.createdAt)}</td>
              <td className="whitespace-nowrap text-right">
                <button type="button" onClick={() => setEdit({ ...emptyNotif, ...n, expiresAt: toLocalInput(n.expiresAt) })} className="rounded p-1.5 hover:bg-mist" aria-label="Edit"><Pencil className="size-4" /></button>
                <button type="button" onClick={() => remove(n, 'notification', reload)} className="rounded p-1.5 text-red-700 hover:bg-red-50" aria-label="Delete"><Trash2 className="size-4" /></button>
              </td>
            </tr>
          ))}</tbody>
        </Table>
      ) : <Empty title="No notifications sent" />}
      {data && <Pagination page={page} pages={data.pages} onPage={setPage} />}
      <Modal open={Boolean(edit)} onClose={() => setEdit(null)} title={edit?._id ? 'Edit notification' : 'Send notification'} footer={<Button onClick={() => save(edit, { title: edit.title, message: edit.message, link: edit.link, audience: edit.audience, type: edit.type === 'status' ? 'general' : edit.type, expiresAt: dt(edit.expiresAt) }, () => { setEdit(null); reload(); })}>{edit?._id ? 'Save' : 'Send'}</Button>}>
        {edit && (
          <div className="space-y-4">
            <Input label="Title" required value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
            <Textarea label="Message" rows={2} value={edit.message} onChange={(e) => setEdit({ ...edit, message: e.target.value })} />
            <Input label="Link (optional)" placeholder="/news/... or /polls" value={edit.link} onChange={(e) => setEdit({ ...edit, link: e.target.value })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Send to" value={edit.audience} onChange={(e) => setEdit({ ...edit, audience: e.target.value })}>{Object.entries(AUD).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
              <Input label="Hide after (optional)" type="datetime-local" value={edit.expiresAt} onChange={(e) => setEdit({ ...edit, expiresAt: e.target.value })} />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// =============================================================== NOTICES / EVENTS
const emptyNotice = { title: '', description: '', kind: 'notice', eventDate: '', eventTime: '', venue: '', image: '', attachment: null, priority: 'normal', publishAt: '', expiresAt: '', audience: 'all', districts: [], reporters: [], showOnWebsite: false, status: 'active', language: 'all' };
export function AdminNotices() {
  const [status, setStatus] = useState('active');
  const [page, setPage] = useState(1);
  const { data, loading, reload } = useFetch('/admin/notices', { params: { status, page } });
  const reporters = useFetch('/admin/reporters', { params: { status: 'active', limit: 100 } });
  const [edit, setEdit] = useState(null);
  const [uploading, setUploading] = useState(false);
  const { save, remove } = useCrud('/admin/notices');
  const submit = () => {
    const body = { ...edit, eventDate: dt(edit.eventDate), publishAt: dt(edit.publishAt), expiresAt: dt(edit.expiresAt), reporters: (edit.reporters || []).map((r) => r._id || r) };
    ['_id', 'readCount', 'createdAt', 'updatedAt', '__v', 'createdBy'].forEach((k) => delete body[k]);
    save(edit, body, () => { setEdit(null); reload(); });
  };
  const attach = async (file) => {
    if (!file) return;
    setUploading(true);
    try { const r = await uploadDocument(file); setEdit((x) => ({ ...x, attachment: { name: r.name, url: r.url } })); } catch (e) { toast.error(errMsg(e)); } finally { setUploading(false); }
  };
  return (
    <div>
      <PageHeader title="Events & notices" description="Publish notices to all reporters, selected districts or specific reporters. Optionally show them on the website." actions={<Button icon={Plus} onClick={() => setEdit({ ...emptyNotice })}>Create notice</Button>} />
      <Tabs value={status} onChange={(v) => { setStatus(v); setPage(1); }} tabs={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }, { value: 'archived', label: 'Archived' }]} />
      {loading && !data ? <Spinner /> : data?.items?.length ? (
        <Table>
          <thead><tr><th>Notice</th><th>Audience</th><th>Priority</th><th>Published</th><th>Read by</th><th /></tr></thead>
          <tbody>{data.items.map((n) => (
            <tr key={n._id}>
              <td className="max-w-md"><p className="font-semibold">{n.title}</p><p className="text-xs text-muted">{n.kind}{n.eventDate ? ` · ${enDate(n.eventDate)}` : ''}{n.venue ? ` · ${n.venue}` : ''}{n.showOnWebsite ? ` · on ${EDITION[n.language || 'all']}` : ''}</p></td>
              <td className="text-sm">{n.audience === 'all' ? 'All reporters' : n.audience === 'districts' ? n.districts.join(', ') : `${n.reporters.length} reporters`}</td>
              <td><Badge tone={['high', 'urgent'].includes(n.priority) ? 'red' : 'zinc'}>{n.priority}</Badge></td>
              <td className="whitespace-nowrap text-sm text-muted">{enDate(n.publishAt)}{n.expiresAt ? ` → ${enDate(n.expiresAt)}` : ''}</td>
              <td>{n.readCount}</td>
              <td className="whitespace-nowrap text-right">
                <button type="button" onClick={() => setEdit({ ...emptyNotice, ...n, eventDate: toLocalInput(n.eventDate), publishAt: toLocalInput(n.publishAt), expiresAt: toLocalInput(n.expiresAt) })} className="rounded p-1.5 hover:bg-mist" aria-label="Edit"><Pencil className="size-4" /></button>
                <button type="button" onClick={() => remove(n, 'notice', reload)} className="rounded p-1.5 text-red-700 hover:bg-red-50" aria-label="Delete"><Trash2 className="size-4" /></button>
              </td>
            </tr>
          ))}</tbody>
        </Table>
      ) : <Empty title="No notices" />}
      {data && <Pagination page={page} pages={data.pages} onPage={setPage} />}
      <Modal open={Boolean(edit)} onClose={() => setEdit(null)} title={edit?._id ? 'Edit notice' : 'Create notice'} size="lg" footer={<Button onClick={submit}>Save notice</Button>}>
        {edit && (
          <div className="grid gap-4 md:grid-cols-2">
            <Input label="Title" required className="md:col-span-2" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
            <Textarea label="Details" rows={4} className="md:col-span-2" value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
            <Select label="Type" value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value })}><option value="notice">Notice</option><option value="event">Event</option></Select>
            <Select label="Priority" value={edit.priority} onChange={(e) => setEdit({ ...edit, priority: e.target.value })}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></Select>
            <Input label="Event date & time" type="datetime-local" value={edit.eventDate} onChange={(e) => setEdit({ ...edit, eventDate: e.target.value })} />
            <Input label="Time note" placeholder="e.g. 11:00 AM" value={edit.eventTime} onChange={(e) => setEdit({ ...edit, eventTime: e.target.value })} />
            <Input label="Venue / location" className="md:col-span-2" value={edit.venue} onChange={(e) => setEdit({ ...edit, venue: e.target.value })} />
            <Input label="Publish from" type="datetime-local" value={edit.publishAt} onChange={(e) => setEdit({ ...edit, publishAt: e.target.value })} hint="Empty = now" />
            <Input label="Expires (optional)" type="datetime-local" value={edit.expiresAt} onChange={(e) => setEdit({ ...edit, expiresAt: e.target.value })} />
            <Select label="Send to" value={edit.audience} onChange={(e) => setEdit({ ...edit, audience: e.target.value })}><option value="all">All reporters</option><option value="districts">Reporters in selected districts</option><option value="reporters">Selected reporters</option></Select>
            <Select label="Status" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}><option value="active">Active</option><option value="inactive">Inactive</option><option value="archived">Archived</option></Select>
            {edit.audience === 'districts' && (
              <div className="md:col-span-2"><span className="label">Districts</span>
                <div className="grid max-h-40 grid-cols-2 gap-1 overflow-y-auto rounded border border-line p-2 text-sm sm:grid-cols-4">
                  {UP_DISTRICTS.map((d) => <label key={d.en} className="flex items-center gap-1.5"><input type="checkbox" checked={edit.districts.includes(d.en)} onChange={(e) => setEdit({ ...edit, districts: e.target.checked ? [...edit.districts, d.en] : edit.districts.filter((x) => x !== d.en) })} />{d.en}</label>)}
                </div>
              </div>
            )}
            {edit.audience === 'reporters' && (
              <div className="md:col-span-2"><span className="label">Reporters</span>
                <div className="grid max-h-40 grid-cols-1 gap-1 overflow-y-auto rounded border border-line p-2 text-sm sm:grid-cols-2">
                  {reporters.data?.items?.map((r) => { const ids = edit.reporters.map((x) => x._id || x); return <label key={r._id} className="flex items-center gap-1.5"><input type="checkbox" checked={ids.includes(r._id)} onChange={(e) => setEdit({ ...edit, reporters: e.target.checked ? [...ids, r._id] : ids.filter((x) => x !== r._id) })} />{r.name} <span className="text-muted">{r.reporter?.district}</span></label>; })}
                </div>
              </div>
            )}
            <ImageUpload label="Image (optional)" aspect="aspect-video" value={edit.image} onChange={(v) => setEdit({ ...edit, image: v })} />
            <div>
              <span className="label">Attachment (PDF or image)</span>
              {edit.attachment?.url ? (
                <div className="flex items-center gap-2 text-sm"><Paperclip className="size-4" /><a href={mediaUrl(edit.attachment.url)} target="_blank" rel="noopener" className="font-semibold text-brand">{edit.attachment.name}</a><Button size="sm" variant="danger" onClick={() => setEdit({ ...edit, attachment: null })}>Remove</Button></div>
              ) : <input type="file" accept="application/pdf,image/*" disabled={uploading} onChange={(e) => attach(e.target.files?.[0])} className="text-sm" />}
              <div className="mt-4"><Toggle label="Also show on the website (Events page)" checked={edit.showOnWebsite} onChange={(v) => setEdit({ ...edit, showOnWebsite: v })} /></div>
              {edit.showOnWebsite && <EditionSelect className="mt-3" value={edit.language} onChange={(v) => setEdit({ ...edit, language: v })} />}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// =============================================================== REPORTS
export function AdminReports() {
  const [type, setType] = useState('articles');
  const [f, setF] = useState({ status: '', from: '', to: '', district: '', category: '' });
  const cats = useFetch('/admin/categories');
  const params = Object.fromEntries(Object.entries(f).filter(([, v]) => v));
  const { data, loading } = useFetch(`/admin/reports/${type}`, { params });
  const csv = apiUrl(`/admin/reports/${type}?${new URLSearchParams({ ...params, format: 'csv' })}`);
  const rows = data?.rows || [];
  return (
    <div>
      <PageHeader title="Reports" description="Download any report as CSV (opens in Excel)." actions={<a href={csv}><Button icon={Download}>Download CSV</Button></a>} />
      <Tabs value={type} onChange={setType} tabs={[{ value: 'articles', label: 'Articles' }, { value: 'reporters', label: 'Reporters' }, { value: 'polls', label: 'Polls' }, { value: 'ads', label: 'Banners' }, { value: 'notices', label: 'Notices' }]} />
      {['articles', 'reporters'].includes(type) && (
        <FilterBar>
          {type === 'articles' && <select className="input w-40" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} aria-label="Status"><option value="">All statuses</option>{['published', 'pending', 'draft', 'correction', 'rejected', 'scheduled', 'unpublished', 'archived'].map((s) => <option key={s}>{s}</option>)}</select>}
          {type === 'reporters' && <select className="input w-40" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} aria-label="Status"><option value="">All statuses</option>{['pending', 'active', 'suspended', 'inactive', 'rejected'].map((s) => <option key={s}>{s}</option>)}</select>}
          {type === 'articles' && <select className="input w-44" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} aria-label="Category"><option value="">All categories</option>{cats.data?.items?.filter((c) => !c.parent).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select>}
          <select className="input w-44" value={f.district} onChange={(e) => setF({ ...f, district: e.target.value })} aria-label="District"><option value="">All districts</option>{UP_DISTRICTS.map((d) => <option key={d.en} value={d.en}>{d.en}</option>)}</select>
          {type === 'articles' && <><label className="text-xs text-muted">From<input type="date" className="input w-36" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></label><label className="text-xs text-muted">To<input type="date" className="input w-36" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></label></>}
        </FilterBar>
      )}
      {loading && !data ? <Spinner /> : (
        <>
          {type === 'articles' && data?.summary && (
            <div className="mb-5 grid gap-4 md:grid-cols-3">
              {data.summary.byLanguage && <Card title="By language"><ul className="space-y-1 text-sm">{data.summary.byLanguage.map((s) => <li key={s._id} className="flex justify-between"><span>{s._id === 'en' ? 'English' : 'Hindi'}</span><b>{s.n}</b></li>)}</ul></Card>}
              <Card title="By status"><ul className="space-y-1 text-sm">{data.summary.byStatus.map((s) => <li key={s._id} className="flex justify-between"><span className="capitalize">{s._id}</span><b>{s.n}</b></li>)}</ul></Card>
              <Card title="By category"><ul className="space-y-1 text-sm">{data.summary.byCategory.map((s) => <li key={s._id} className="flex justify-between"><span>{s.name}</span><b>{s.n}</b></li>)}</ul></Card>
              <Card title="Top reporters"><ul className="space-y-1 text-sm">{data.summary.byReporter.map((s) => <li key={s._id} className="flex justify-between"><span>{s.name}</span><b>{s.n} <span className="font-normal text-muted">({num(s.views)} views)</span></b></li>)}</ul></Card>
            </div>
          )}
          {rows.length ? (
            <Table>
              {type === 'articles' && <><thead><tr><th>Title</th><th>Status</th><th>Category</th><th>Reporter</th><th>District</th><th>Date</th><th>Views</th></tr></thead><tbody>{rows.map((r) => <tr key={r._id}><td className="max-w-sm">{r.title}</td><td>{r.status}</td><td>{r.category?.name}</td><td>{r.author?.name}</td><td>{r.district}</td><td className="whitespace-nowrap">{enDate(r.publishedAt)}</td><td>{r.views}</td></tr>)}</tbody></>}
              {type === 'reporters' && <><thead><tr><th>Name</th><th>ID</th><th>District</th><th>Status</th><th>Joined</th><th>Valid upto</th><th>Articles</th><th>Published</th></tr></thead><tbody>{rows.map((r) => <tr key={r._id}><td>{r.name}</td><td>{r.reporterId}</td><td>{r.district}</td><td>{r.status}</td><td>{enDate(r.joiningDate)}</td><td>{enDate(r.validUpto)}</td><td>{r.articles}</td><td>{r.published}</td></tr>)}</tbody></>}
              {type === 'polls' && <><thead><tr><th>Question</th><th>State</th><th>Votes</th><th>Results</th></tr></thead><tbody>{rows.map((r) => <tr key={r._id}><td className="max-w-sm">{r.question}</td><td>{r.state}</td><td>{r.totalVotes}</td><td className="text-sm">{r.options.map((o) => `${o.text}: ${o.votes}`).join(' · ')}</td></tr>)}</tbody></>}
              {type === 'ads' && <><thead><tr><th>Banner</th><th>Position</th><th>Active</th><th>Period</th><th>Views</th><th>Clicks</th><th>CTR</th></tr></thead><tbody>{rows.map((r) => <tr key={r._id}><td>{r.title}</td><td>{AD_POSITIONS[r.position]}</td><td>{r.active ? 'Yes' : 'No'}</td><td className="text-sm">{r.startAt ? enDate(r.startAt) : '—'} – {r.endAt ? enDate(r.endAt) : '—'}</td><td>{r.impressions}</td><td>{r.clicks}</td><td>{r.impressions ? ((r.clicks / r.impressions) * 100).toFixed(2) : 0}%</td></tr>)}</tbody></>}
              {type === 'notices' && <><thead><tr><th>Title</th><th>Type</th><th>Audience</th><th>Status</th><th>Published</th><th>Read by</th></tr></thead><tbody>{rows.map((r) => <tr key={r._id}><td>{r.title}</td><td>{r.kind}</td><td>{r.audience}</td><td>{r.status}</td><td>{enDate(r.publishAt)}</td><td>{r.reads}</td></tr>)}</tbody></>}
            </Table>
          ) : <Empty title="No data for these filters" />}
        </>
      )}
    </div>
  );
}

// =============================================================== AUDIT LOG
export function AdminAudit() {
  const [page, setPage] = useState(1);
  const [f, setF] = useState({ q: '', action: '', from: '', to: '' });
  const params = Object.fromEntries(Object.entries(f).filter(([, v]) => v));
  const { data, loading } = useFetch('/admin/audit', { params: { page, ...params } });
  return (
    <div>
      <PageHeader title="Activity log" description="Important administrative actions with date, time and administrator." actions={<a href={apiUrl(`/admin/audit?${new URLSearchParams({ ...params, format: 'csv' })}`)}><Button variant="outline" icon={Download}>Export CSV</Button></a>} />
      <FilterBar>
        <input className="input w-60" placeholder="Search" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} aria-label="Search" />
        <select className="input w-48" value={f.action} onChange={(e) => setF({ ...f, action: e.target.value })} aria-label="Action"><option value="">All actions</option>{['article', 'reporter', 'document', 'comment', 'poll', 'user', 'category', 'ad', 'popup', 'notice', 'settings', 'admin'].map((a) => <option key={a} value={a}>{a}</option>)}</select>
        <label className="text-xs text-muted">From<input type="date" className="input w-36" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></label>
        <label className="text-xs text-muted">To<input type="date" className="input w-36" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></label>
      </FilterBar>
      {loading && !data ? <Spinner /> : data?.items?.length ? (
        <Table>
          <thead><tr><th>When</th><th>Administrator</th><th>Details</th><th>IP</th></tr></thead>
          <tbody>{data.items.map((l) => <tr key={l._id}><td className="whitespace-nowrap text-muted">{enDateTime(l.createdAt)}</td><td>{l.actorName}</td><td className="max-w-md text-sm">{l.summary}</td><td className="text-xs text-muted">{l.ip}</td></tr>)}</tbody>
        </Table>
      ) : <Empty title="No activity" />}
      {data && <Pagination page={page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}

// =============================================================== CONTACT MESSAGES
export function AdminMessages() {
  const [page, setPage] = useState(1);
  const { data, loading, reload } = useFetch('/admin/messages', { params: { page } });
  const { remove } = useCrud('/admin/messages');
  const mark = async (m, read) => { await api.patch(`/admin/messages/${m._id}`, { read }); reload(); };
  return (
    <div>
      <PageHeader title="Contact messages" />
      {loading && !data ? <Spinner /> : data?.items?.length ? (
        <div className="space-y-3">{data.items.map((m) => (
          <Card key={m._id} className={m.read ? '' : 'border-brand/40'}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><p className="font-semibold">{m.subject || '(no subject)'} {!m.read && <Badge tone="brand">new</Badge>}</p><p className="text-sm text-muted">{m.name} · {m.email} · {m.mobile} · {enDateTime(m.createdAt)}</p></div>
              <div className="flex gap-1">
                <button type="button" onClick={() => mark(m, !m.read)} className="rounded p-1.5 hover:bg-mist" aria-label={m.read ? 'Mark unread' : 'Mark read'}>{m.read ? <Mail className="size-4" /> : <MailOpen className="size-4" />}</button>
                <button type="button" onClick={() => remove({ ...m, title: m.subject }, 'message', reload)} className="rounded p-1.5 text-red-700 hover:bg-red-50" aria-label="Delete"><Trash2 className="size-4" /></button>
              </div>
            </div>
            <p className="mt-2 whitespace-pre-line">{m.message}</p>
          </Card>
        ))}</div>
      ) : <Empty title="No messages" />}
      {data && <Pagination page={page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}

// =============================================================== DAILY RASHIFAL
const istToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
export function AdminRashifal() {
  const [date, setDate] = useState(istToday());
  const { data, loading, reload } = useFetch('/admin/rashifal', { params: { date } });
  const [items, setItems] = useState({});
  const [showEn, setShowEn] = useState(false);
  const [busy, setBusy] = useState(false);
  const confirm = useConfirm();
  useEffect(() => {
    if (!data) return;
    const src = data.rashifal?.items || [];
    setItems(Object.fromEntries(src.map((i) => [i.sign, { text: i.text || '', textEn: i.textEn || '', lucky: i.lucky || '' }])));
    setShowEn(src.some((i) => i.textEn));
  }, [data]);
  const setField = (sign, k) => (e) => setItems((x) => ({ ...x, [sign]: { ...(x[sign] || {}), [k]: e.target.value } }));
  const filled = Object.values(items).filter((i) => i?.text?.trim() || i?.textEn?.trim()).length;
  const save = async () => {
    setBusy(true);
    try {
      await api.put(`/admin/rashifal/${date}`, { items: (data?.signs || []).map((s) => ({ sign: s.key, ...(items[s.key] || {}) })) });
      toast.success(`Rashifal saved for ${enDate(date)} (${filled}/12)`);
      reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const copyPrev = () => {
    const src = data?.previous?.items || [];
    setItems(Object.fromEntries(src.map((i) => [i.sign, { text: i.text || '', textEn: i.textEn || '', lucky: i.lucky || '' }])));
    toast.success(`Copied from ${enDate(data.previous.date)}. Edit and save.`);
  };
  const remove = async () => {
    if (!(await confirm({ title: 'Delete this rashifal?', message: `The rashifal for ${enDate(date)} will be removed from the website.`, confirmText: 'Delete', danger: true }))) return;
    await api.delete(`/admin/rashifal/${date}`);
    toast.success('Deleted');
    reload();
  };
  return (
    <div>
      <PageHeader title="Daily rashifal" description="Write the horoscope for the 12 rashis. The website shows today's (IST) rashifal; if today's is not written yet, the latest earlier one is shown."
        actions={<><a href="/rashifal" target="_blank" rel="noopener"><Button variant="outline" icon={Eye}>View on website</Button></a><Button onClick={save} loading={busy}>Save rashifal</Button></>} />
      <Card>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm font-semibold">Date<input type="date" className="input mt-1 w-44" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></label>
          <Button variant="outline" size="sm" onClick={() => setDate(istToday())}>Today</Button>
          {data?.previous && !data.rashifal && <Button variant="outline" size="sm" onClick={copyPrev}>Copy from {enDate(data.previous.date)}</Button>}
          <Toggle label="Also write English text" checked={showEn} onChange={setShowEn} />
          <span className="ml-auto text-sm text-muted">{filled}/12 filled{data?.rashifal?.updatedBy?.name ? ` · last saved by ${data.rashifal.updatedBy.name}` : ''}</span>
          {data?.rashifal && <Button variant="danger" size="sm" icon={Trash2} onClick={remove}>Delete</Button>}
        </div>
        {data?.recent?.length > 0 && (
          <p className="mt-3 flex flex-wrap gap-1.5 text-sm"><span className="text-muted">Recent:</span>{data.recent.map((r) => <button key={r.date} type="button" onClick={() => setDate(r.date)} className={`rounded-full px-2 py-0.5 font-semibold ${r.date === date ? 'bg-brand text-white' : 'bg-mist hover:bg-brand-50'}`}>{r.date.slice(5).split('-').reverse().join('/')}</button>)}</p>
        )}
      </Card>
      {loading && !data ? <Spinner /> : (
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data?.signs?.map((s) => (
            <Card key={s.key}>
              <p className="mb-2 flex items-center gap-2 font-display text-xl font-bold"><span className="flex size-9 items-center justify-center rounded-full bg-brand text-lg text-white">{s.symbol}</span>{s.hi} <span className="text-sm font-semibold text-muted">{s.en}</span></p>
              <Textarea label="राशिफल (Hindi)" rows={4} value={items[s.key]?.text || ''} onChange={setField(s.key, 'text')} />
              {showEn && <Textarea label="Horoscope (English)" rows={3} className="mt-3" value={items[s.key]?.textEn || ''} onChange={setField(s.key, 'textEn')} />}
              <Input label="शुभ अंक / रंग (optional)" className="mt-3" value={items[s.key]?.lucky || ''} onChange={setField(s.key, 'lucky')} placeholder="e.g. अंक 5, रंग लाल" />
            </Card>
          ))}
        </div>
      )}
      <div className="mt-6"><Button onClick={save} loading={busy}>Save rashifal</Button></div>
    </div>
  );
}

// =============================================================== SETTINGS
function LiveSettings({ s, set }) {
  const [test, setTest] = useState(null);
  const [busy, setBusy] = useState(false);
  const { data: w } = useFetch('/public/live/weather');
  const runTest = async () => {
    setBusy(true);
    try { const { data } = await api.post('/admin/live/cricket-test'); setTest(data); } catch (e) { setTest({ ok: false, message: errMsg(e) }); } finally { setBusy(false); }
  };
  const setManual = (k) => (e) => { set(k)(e.target.value === '' ? null : Number(e.target.value)); set('live.metalManualUpdatedAt')(new Date().toISOString()); };
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card title="Where to show">
        <div className="space-y-4">
          <Toggle label="Live strip under the header (every page)" checked={s.live?.tickerEnabled !== false} onChange={set('live.tickerEnabled')} hint="Weather, Sensex, Nifty, gold, silver and the live match score in a thin bar." />
          <Toggle label="Cards in the home page sidebar" checked={s.live?.sidebarEnabled !== false} onChange={set('live.sidebarEnabled')} hint="Cricket, weather, stock market, gold/silver and rashifal." />
          <p className="text-xs text-muted">The full pages /cricket, /market, /weather and /rashifal are always available from the “Live” menu.</p>
        </div>
      </Card>
      <Card title="Weather">
        <Select label="Default city" value={s.live?.weatherCity || 'Aligarh'} onChange={set('live.weatherCity')}>
          {(w?.cities || [{ name: s.live?.weatherCity || 'Aligarh', hi: '' }]).map((c) => <option key={c.name} value={c.name}>{c.name}{c.hi ? ` (${c.hi})` : ''}</option>)}
        </Select>
        <p className="mt-2 text-xs text-muted">Visitors can pick another city; their choice is remembered on their device. Data: Open-Meteo, refreshed every 15 minutes.</p>
      </Card>
      <Card title="Cricket score (CricketData.org)">
        <div className="space-y-4">
          <Input label="API key" type="password" autoComplete="off" value={s.live?.cricketApiKey || ''} onChange={set('live.cricketApiKey')}
            hint="Create a free account at cricketdata.org, copy the API key from your dashboard and paste it here. The key stays on the server." />
          <Input label="Refresh every (minutes)" type="number" min={5} max={240} className="max-w-xs" value={s.live?.cricketRefreshMinutes ?? 15} onChange={set('live.cricketRefreshMinutes')}
            hint="The free plan allows 100 requests a day: 15 minutes uses at most 96." />
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" variant="outline" loading={busy} onClick={runTest}>Test saved key</Button>
            {test && <span className={`text-sm font-semibold ${test.ok ? 'text-emerald-700' : 'text-red-700'}`}>{test.ok ? `Works · ${test.matches} match(es)${test.hitsLimit ? ` · ${test.hitsToday}/${test.hitsLimit} requests used today` : ''}` : `Failed: ${test.message}`}</span>}
          </div>
          <p className="text-xs text-muted">Save settings first, then test. Without a key the cricket widgets stay hidden.</p>
        </div>
      </Card>
      <Card title="Gold & silver rates">
        <div className="space-y-4">
          <Input label="Import duty + GST added to the international price (%)" type="number" min={0} max={30} step="0.5" className="max-w-xs" value={s.live?.metalPremiumPct ?? 9} onChange={set('live.metalPremiumPct')}
            hint="The automatic rate = international gold/silver price × USD-INR rate + this %. Adjust it until it matches your local market." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Manual gold 24K (₹ per 10 g)" type="number" min={0} value={s.live?.goldManual ?? ''} onChange={setManual('live.goldManual')} hint="Empty = automatic" />
            <Input label="Manual silver (₹ per kg)" type="number" min={0} value={s.live?.silverManual ?? ''} onChange={setManual('live.silverManual')} hint="Empty = automatic" />
          </div>
          <p className="text-xs text-muted">Enter a manual rate to show your local sarafa rate instead (22K is worked out from 24K). Clear the box to go back to automatic. Sensex and Nifty are always automatic (refreshed every 5 minutes).</p>
        </div>
      </Card>
    </div>
  );
}

// Automatic archive of old articles: switch + age are part of the settings form; preview and "Archive now" act at once
function ArchiveCard({ s, set }) {
  const { data, reload } = useFetch('/admin/archive');
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const savedOn = data?.enabled;
  const runNow = async () => {
    const ok = await confirm({
      title: 'Archive old articles now?',
      message: `${num(data.due)} published article(s) older than ${data.months} months will be hidden from the website and ALL their images permanently deleted. This cannot be undone. Up to 200 are processed per click.`,
      confirmText: 'Archive and delete images', danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      const { data: r } = await api.post('/admin/archive/run');
      toast.success(`${r.archived} article(s) archived, ${r.imagesDeleted} image(s) deleted${r.remaining ? ` · ${r.remaining} left, click again` : ''}`);
      reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Card title="Archive old articles" className="lg:col-span-2">
      <div className="grid gap-5 md:grid-cols-[1fr_1fr]">
        <div className="space-y-4">
          <Toggle label="Archive automatically" checked={Boolean(s.archive?.enabled)} onChange={set('archive.enabled')}
            hint="Published articles older than the age below are hidden from the website (admins still see them in Articles → Archived) and all their images are deleted permanently. Checked every minute." />
          <Input label="Archive articles older than (months)" type="number" min={1} max={120} className="max-w-xs" value={s.archive?.afterMonths ?? 12} onChange={set('archive.afterMonths')} hint="12 months = 1 year. Counted from the publish date." />
          {Boolean(s.archive?.enabled) !== Boolean(savedOn) && <p className="rounded bg-amber-50 px-3 py-2 text-sm text-amber-900">Click <b>Save settings</b> to {s.archive?.enabled ? 'switch automatic archiving on' : 'switch it off'}.</p>}
        </div>
        <div className="rounded-md border border-line bg-mist/50 p-4 text-sm">
          {!data ? <Spinner /> : (
            <>
              <p className="font-semibold">Automatic archiving is {data.enabled ? <span className="text-emerald-700">ON</span> : <span className="text-muted">OFF</span>}</p>
              <p className="mt-2"><b>{num(data.due)}</b> published article(s) are older than {data.months} months (published before {enDate(data.cutoff)}).</p>
              {data.oldest && <p className="mt-1 text-muted">Oldest: “{data.oldest.title}” · {enDate(data.oldest.publishedAt)}</p>}
              <p className="mt-1 text-muted">{num(data.archivedTotal)} article(s) archived so far.</p>
              <Button className="mt-3" size="sm" variant="danger" disabled={!data.due} loading={busy} onClick={runNow}>Archive now</Button>
              <p className="mt-2 text-xs text-muted">Images still used by another live article, banner, popup, notice, category or the site settings are kept.</p>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}

export function AdminSettings() {
  const [sp, setSp] = useSearchParams();
  const tab = sp.get('tab') || 'general';
  const { data, loading } = useFetch('/admin/settings');
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setS(data.settings); }, [data]);
  if (loading || !s) return <Spinner />;
  const set = (path) => (e) => {
    const v = e?.target ? (e.target.type === 'number' ? Number(e.target.value) : e.target.value) : e;
    setS((x) => { const n = structuredClone(x); const ks = path.split('.'); let o = n; ks.slice(0, -1).forEach((k) => { o[k] = o[k] || {}; o = o[k]; }); o[ks.at(-1)] = v; return n; });
  };
  const save = async () => {
    setBusy(true);
    try { const { data: r } = await api.put('/admin/settings', s); setS(r.settings); toast.success('Settings saved'); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const editable = ['mobile', 'address', 'bio', 'photo'];
  return (
    <div>
      <PageHeader title="Settings" actions={<Button onClick={save} loading={busy}>Save settings</Button>} />
      <Tabs value={tab} onChange={(v) => setSp({ tab: v })} tabs={[{ value: 'general', label: 'Website & contact' }, { value: 'seo', label: 'SEO' }, { value: 'features', label: 'Features & rules' }, { value: 'documents', label: 'ID card & letter' }, { value: 'advertise', label: 'Advertise page' }, { value: 'live', label: 'Live widgets' }]} />
      {tab === 'general' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Branding">
            <div className="grid gap-4">
              <Input label="Site name (English)" value={s.siteName} onChange={set('siteName')} />
              <Input label="Site name (Hindi)" value={s.siteNameHi} onChange={set('siteNameHi')} />
              <div className="grid gap-4 sm:grid-cols-2"><Input label="Tagline (Hindi)" value={s.tagline} onChange={set('tagline')} /><Input label="Tagline (English)" value={s.taglineEn || ''} onChange={set('taglineEn')} /></div>
              <Input label="Registration number" value={s.regNo} onChange={set('regNo')} />
              <Textarea label="About us text, Hindi (optional)" rows={4} value={s.aboutText} onChange={set('aboutText')} hint="Leave empty to use the default About page text" />
              <Textarea label="About us text, English (optional)" rows={4} value={s.aboutTextEn || ''} onChange={set('aboutTextEn')} />
            </div>
          </Card>
          <Card title="Languages" className="lg:col-span-2">
            <Toggle label="English website (/en)" checked={s.englishEdition !== false} onChange={set('englishEdition')} hint="Hindi is the main website at /. With this on, readers can switch to the English website at /en, where only stories written in English appear. Turn it off to run a Hindi-only site." />
          </Card>
          <Card title="Contact & social">
            <div className="grid gap-4">
              <Textarea label="Office address" rows={2} value={s.address} onChange={set('address')} />
              <div className="grid gap-4 sm:grid-cols-2"><Input label="Phone" value={s.phone} onChange={set('phone')} /><Input label="Email" value={s.email} onChange={set('email')} /></div>
              <Input label="Facebook" value={s.social?.facebook || ''} onChange={set('social.facebook')} />
              <Input label="X (Twitter)" value={s.social?.x || ''} onChange={set('social.x')} />
              <Input label="Instagram" value={s.social?.instagram || ''} onChange={set('social.instagram')} />
              <Input label="YouTube" value={s.social?.youtube || ''} onChange={set('social.youtube')} />
            </div>
          </Card>
        </div>
      )}
      {tab === 'seo' && (
        <div className="space-y-6">
        <Card title="Google Analytics">
          <div className="grid max-w-3xl gap-4">
            <Input label="Measurement ID" value={s.analytics?.gaId || ''} placeholder="G-XXXXXXXXXX"
              onChange={(e) => set('analytics.gaId')(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
              error={s.analytics?.gaId && !/^G-[A-Z0-9]{4,20}$/.test(s.analytics.gaId) ? 'Should look like G-XXXXXXXXXX' : undefined}
              hint={s.analytics?.gaId ? 'Tracking is on for the public website. Clear the box to switch it off.' : 'Empty = Google Analytics is off.'} />
            <Toggle label="Don't count visits by logged-in admins and reporters" checked={s.analytics?.skipStaff !== false} onChange={set('analytics.skipStaff')} hint="Keeps the office's own visits out of your reader numbers." />
            <details className="rounded-md bg-mist p-3 text-sm">
              <summary className="cursor-pointer font-semibold">How to get the Measurement ID</summary>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-ink-2">
                <li>Open <a className="font-semibold text-brand" href="https://analytics.google.com" target="_blank" rel="noopener noreferrer">analytics.google.com</a> and sign in with the office Google account.</li>
                <li>Admin (gear icon) → Create → Property. Enter the site name, time zone India, currency INR.</li>
                <li>Choose <b>Web</b> as the platform and enter the website address.</li>
                <li>Copy the <b>Measurement ID</b> shown (starts with <b>G-</b>), paste it here and click <b>Save settings</b>.</li>
                <li>Open the website in another browser (not logged in) and check Reports → Realtime in Google Analytics: your visit appears within a minute.</li>
              </ol>
            </details>
            <p className="text-xs text-muted">Only the public website is tracked; the admin, reporter and account panels are not. Mention Google Analytics in your privacy policy.</p>
          </div>
        </Card>
        <Card title="Search engines & sharing">
          <div className="grid max-w-3xl gap-4">
            <Input label="Default page title (Hindi website)" value={s.seoTitle} onChange={set('seoTitle')} />
            <Textarea label="Default meta description (Hindi website)" rows={3} value={s.seoDescription} onChange={set('seoDescription')} />
            <Input label="Default page title (English website)" value={s.seoTitleEn || ''} onChange={set('seoTitleEn')} />
            <Textarea label="Default meta description (English website)" rows={3} value={s.seoDescriptionEn || ''} onChange={set('seoDescriptionEn')} />
            <Input label="Keywords" value={s.seoKeywords} onChange={set('seoKeywords')} />
            <p className="text-sm text-muted">Sitemap: <a className="text-brand" href="/sitemap.xml" target="_blank" rel="noopener">/sitemap.xml</a> · robots.txt: <a className="text-brand" href="/robots.txt" target="_blank" rel="noopener">/robots.txt</a>. Every article has its own SEO title, description, canonical URL and NewsArticle structured data.</p>
          </div>
        </Card>
        </div>
      )}
      {tab === 'features' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Website">
            <div className="space-y-4">
              <Toggle label="Breaking news ticker" checked={s.breakingTickerEnabled} onChange={set('breakingTickerEnabled')} />
              <Toggle label="Notify everyone when breaking news is published" checked={s.notifyOnBreaking} onChange={set('notifyOnBreaking')} />
              <Toggle label="Reader registration open" checked={s.userRegistration} onChange={set('userRegistration')} />
              <Toggle label="Public reporter registration form" checked={s.reporterSelfRegistration} onChange={set('reporterSelfRegistration')} hint="Admin-created reporter accounts always work" />
            </div>
          </Card>
          <Card title="Comments & polls">
            <div className="space-y-4">
              <Toggle label="Comments enabled" checked={s.commentsEnabled} onChange={set('commentsEnabled')} />
              <Toggle label="Publish comments without moderation" checked={s.commentAutoApprove} onChange={set('commentAutoApprove')} />
              <Input label="Users can edit/delete their comment within (minutes)" type="number" value={s.commentEditMinutes} onChange={set('commentEditMinutes')} />
              <Toggle label="Only logged-in users can vote in polls" checked={s.pollRequireLogin} onChange={set('pollRequireLogin')} hint="When off, each browser/device can vote once per poll" />
            </div>
          </Card>
          <Card title="Reporter rules">
            <div className="space-y-4">
              <Toggle label="Edits to published articles need re-approval" checked={s.editPublishedNeedsApproval} onChange={set('editPublishedNeedsApproval')} hint="Applies to reporters allowed to edit published articles without direct publishing" />
              <div>
                <span className="label">Profile fields reporters can change themselves</span>
                <div className="flex flex-wrap gap-4">{editable.map((k) => <label key={k} className="flex items-center gap-1.5 text-sm capitalize"><input type="checkbox" checked={s.reporterEditableFields?.includes(k)} onChange={(e) => set('reporterEditableFields')(e.target.checked ? [...(s.reporterEditableFields || []), k] : s.reporterEditableFields.filter((x) => x !== k))} />{k}</label>)}</div>
                <p className="mt-1 text-xs text-muted">Name, designation and district always go through correction requests.</p>
              </div>
            </div>
          </Card>
          <ArchiveCard s={s} set={set} />
        </div>
      )}
      {tab === 'live' && <LiveSettings s={s} set={set} />}
      {tab === 'advertise' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="“अपना विज्ञापन प्रकाशित करें” page" actions={<a href="/advertise" target="_blank" rel="noopener" className="text-sm font-semibold text-brand hover:underline">Open page ↗</a>}>
            <div className="space-y-4">
              <Toggle label="Show the page on the website" checked={Boolean(s.advertise?.enabled)} onChange={set('advertise.enabled')} hint="Adds “विज्ञापन दें / Advertise” to the header and footer. Fill in the payment details first." />
              <Textarea label="Introduction (Hindi)" rows={3} value={s.advertise?.intro || ''} onChange={set('advertise.intro')} />
              <Textarea label="Introduction (English)" rows={3} value={s.advertise?.introEn || ''} onChange={set('advertise.introEn')} />
              <Textarea label="Ad rates (one per line)" rows={5} value={s.advertise?.rates || ''} onChange={set('advertise.rates')} placeholder={'होम पेज बैनर (7 दिन) - ₹1,000\nख़बर के बीच विज्ञापन (30 दिन) - ₹2,500'} hint="Put the price after “ - ” to show it on the right. Leave empty to hide the rates." />
              <Textarea label="Note after payment (optional)" rows={2} value={s.advertise?.note || ''} onChange={set('advertise.note')} placeholder="e.g. Ads are published within 24 hours of payment confirmation." />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="WhatsApp number for ads" value={s.advertise?.whatsapp || ''} onChange={set('advertise.whatsapp')} hint="Empty = site WhatsApp number" />
                <Input label="Phone for ads" value={s.advertise?.phone || ''} onChange={set('advertise.phone')} hint="Empty = site phone number" />
              </div>
            </div>
          </Card>
          <div className="space-y-6">
            <Card title="UPI & QR code">
              <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
                <ImageUpload label="Payment QR code" aspect="aspect-square" width={800} value={s.advertise?.qrImage || ''} onChange={set('advertise.qrImage')} />
                <div className="space-y-4">
                  <Input label="UPI ID" value={s.advertise?.upiId || ''} onChange={set('advertise.upiId')} placeholder="e.g. upjansamvad@sbi" hint="Shown with a copy button; on phones a “Pay with a UPI app” button opens the UPI app." />
                  <p className="text-xs text-muted">Upload the QR image from your bank / UPI app (Google Pay, PhonePe, Paytm “Receive money” QR). Check that it scans before publishing.</p>
                </div>
              </div>
            </Card>
            <Card title="Bank account details">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Account holder name" value={s.advertise?.accountName || ''} onChange={set('advertise.accountName')} />
                <Input label="Account number" value={s.advertise?.accountNumber || ''} onChange={set('advertise.accountNumber')} />
                <Input label="IFSC code" value={s.advertise?.ifsc || ''} onChange={(e) => set('advertise.ifsc')(e.target.value.toUpperCase())} />
                <Input label="Bank name" value={s.advertise?.bankName || ''} onChange={set('advertise.bankName')} />
                <Input label="Branch" value={s.advertise?.branch || ''} onChange={set('advertise.branch')} />
                <Input label="Account type" value={s.advertise?.accountType || ''} onChange={set('advertise.accountType')} placeholder="Current / Savings" />
              </div>
              <p className="mt-3 text-xs text-muted">These details are public on the Advertise page. Double-check the account number and IFSC before saving.</p>
            </Card>
          </div>
        </div>
      )}
      {tab === 'documents' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="ID card">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Validity (months)" type="number" value={s.idCard?.validityMonths} onChange={set('idCard.validityMonths')} />
              <Input label="Reporter ID prefix" value={s.idCard?.cardPrefix} onChange={set('idCard.cardPrefix')} hint="e.g. UPJ → UPJ-2026-0001" />
              <Input label="Signatory name" value={s.idCard?.signatoryName} onChange={set('idCard.signatoryName')} />
              <Input label="Signatory designation" value={s.idCard?.signatoryDesignation} onChange={set('idCard.signatoryDesignation')} />
              <Input label="Footer line" className="sm:col-span-2" value={s.idCard?.footerLine} onChange={set('idCard.footerLine')} />
              <ImageUpload label="Signature (transparent PNG)" aspect="aspect-[3/1]" width={800} value={s.idCard?.signatureImage} onChange={set('idCard.signatureImage')} />
              <ImageUpload label="Stamp / seal (transparent PNG)" aspect="aspect-square" width={600} value={s.idCard?.stampImage} onChange={set('idCard.stampImage')} />
            </div>
            <p className="mt-3 text-xs text-muted">Also used on the joining letter unless it has its own signature / stamp.</p>
          </Card>
          <Card title="Joining letter">
            <div className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Reference prefix" value={s.letter?.refPrefix} onChange={set('letter.refPrefix')} hint="e.g. UPJSN → UPJSN/2026/0001" />
                <Input label="Subject" value={s.letter?.subject} onChange={set('letter.subject')} />
                <Input label="Signatory name" value={s.letter?.signatoryName} onChange={set('letter.signatoryName')} />
                <Input label="Signatory designation" value={s.letter?.signatoryDesignation} onChange={set('letter.signatoryDesignation')} />
                <ImageUpload label="Letter signature (transparent PNG)" aspect="aspect-[3/1]" width={800} value={s.letter?.signatureImage} onChange={set('letter.signatureImage')} />
                <ImageUpload label="Letter stamp / seal (transparent PNG)" aspect="aspect-square" width={600} value={s.letter?.stampImage} onChange={set('letter.stampImage')} />
              </div>
              <p className="-mt-2 text-xs text-muted">Leave empty to use the ID card signature and stamp. Click Save settings, then regenerate letters already issued to apply it.</p>
              <Textarea label="Letter body" rows={7} value={s.letter?.body} onChange={set('letter.body')} hint="Placeholders: {{name}} {{fatherName}} {{designation}} {{district}} {{area}} {{reporterId}} {{joiningDate}} {{validUpto}} {{address}}. Blank line = new paragraph." />
              <Textarea label="Terms (one per line)" rows={5} value={s.letter?.terms} onChange={set('letter.terms')} />
            </div>
          </Card>
        </div>
      )}
      <div className="mt-6"><Button onClick={save} loading={busy}>Save settings</Button></div>
    </div>
  );
}
