import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Camera, MessageSquare, Bell, KeyRound, UserRound } from 'lucide-react';
import { api, errMsg, mediaUrl, shrinkImage } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { enDate, enDateTime, timeAgo } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { PageHeader, Card } from '../../components/panel/PanelLayout';
import { Button, Input, Textarea, Toggle, Spinner, Empty, Badge, Pagination, Avatar, Select, useConfirm } from '../../components/ui';
import { UP_DISTRICTS, DESIGNATIONS } from '../../lib/constants';
import { articlePath } from '../../i18n';

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const isReporter = user.role === 'reporter';
  const [f, setF] = useState({ name: user.name, mobile: user.mobile || '', address: user.reporter?.address || '', bio: user.reporter?.bio || '' });
  const [email, setEmail] = useState(user.email || '');
  const [prefs, setPrefs] = useState({ website: user.notificationPrefs?.website !== false, email: Boolean(user.notificationPrefs?.email) });
  const [busy, setBusy] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const save = async () => {
    setBusy('profile');
    try {
      const { data } = await api.patch('/account/profile', { ...f, notificationPrefs: prefs });
      setUser(data.user);
      toast.success('Profile saved');
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };
  const saveEmail = async () => {
    setBusy('email');
    try {
      const { data } = await api.post('/account/email', { email });
      setUser(data.user);
      toast.success(data.message);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };
  const avatar = async (file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('image', await shrinkImage(file, 600));
    setBusy('avatar');
    try {
      const { data } = await api.post('/account/avatar', fd);
      setUser(data.user);
      toast.success('Photo updated');
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };

  return (
    <div>
      <PageHeader title="My profile / मेरी प्रोफ़ाइल" />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <Card>
          <div className="flex items-center gap-4">
            <div className="relative">
              <Avatar src={user.reporter?.photo || user.avatar} name={user.name} size="size-24" />
              <label className="absolute -bottom-1 -right-1 cursor-pointer rounded-full bg-brand p-2 text-white shadow hover:bg-brand-700" aria-label="Change photo">
                <Camera className="size-4" />
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => avatar(e.target.files?.[0])} disabled={busy === 'avatar'} />
              </label>
            </div>
            <div>
              <p className="font-display text-2xl font-semibold">{user.name}</p>
              <p className="text-sm text-muted">{isReporter ? `${user.reporter?.designation} · ${user.reporter?.district}` : 'Reader account'}</p>
              {isReporter && <p className="text-sm text-muted">Reporter ID: <b>{user.reporter?.reporterId || 'Not assigned'}</b></p>}
              {isReporter && <p className="text-sm text-muted">I-Card No.: <b>{user.reporter?.cardNo || 'Not issued yet'}</b></p>}
            </div>
          </div>
          {isReporter && (
            <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-line pt-4 text-sm">
              <dt className="text-muted">Father&apos;s name</dt><dd>{user.reporter?.fatherName || '—'}</dd>
              <dt className="text-muted">Reporting area</dt><dd>{user.reporter?.area || '—'}</dd>
              <dt className="text-muted">I-Card No.</dt><dd>{user.reporter?.cardNo || 'Not issued yet'}</dd>
              <dt className="text-muted">Joining letter Ref. No.</dt><dd>{user.reporter?.letterRefNo || 'Not issued yet'}</dd>
              <dt className="text-muted">Joining date</dt><dd>{enDate(user.reporter?.joiningDate)}</dd>
              <dt className="text-muted">Valid upto</dt><dd>{enDate(user.reporter?.validUpto)}</dd>
              <dt className="text-muted">Publishing</dt><dd>{user.reporter?.permissions?.directPublish ? 'Direct publishing' : 'Needs approval'}</dd>
            </dl>
          )}
        </Card>
        <Card title="Edit details">
          <div className="space-y-4">
            {!isReporter && <Input label="Full name" value={f.name} onChange={set('name')} />}
            {isReporter && <p className="rounded bg-mist px-3 py-2 text-sm">Name, designation and district are official details. Use “Request a correction” below to change them.</p>}
            <Input label="Mobile number" value={f.mobile} onChange={set('mobile')} />
            {isReporter && <Textarea label="Address" rows={2} value={f.address} onChange={set('address')} />}
            {isReporter && <Textarea label="About me" rows={3} value={f.bio} onChange={set('bio')} />}
            <div className="space-y-3 border-t border-line pt-4">
              <Toggle label="Website notifications" checked={prefs.website} onChange={(v) => setPrefs((p) => ({ ...p, website: v }))} />
              <Toggle label="Email notifications" checked={prefs.email} onChange={(v) => setPrefs((p) => ({ ...p, email: v }))} hint="Important updates by email when available" />
            </div>
            <Button onClick={save} loading={busy === 'profile'}>Save details</Button>
          </div>
        </Card>
        <Card title="Email address">
          <div className="flex flex-wrap items-end gap-3">
            <Input className="min-w-60 flex-1" label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Button variant="dark" onClick={saveEmail} loading={busy === 'email'} disabled={email === user.email}>Change email</Button>
          </div>
          {user.emailChange?.newEmail && <p className="mt-2 text-sm text-amber-800">Waiting for confirmation of {user.emailChange.newEmail}. Check that inbox.</p>}
          <p className="mt-2 text-xs text-muted">We send a confirmation link to the new address before changing it.</p>
        </Card>
        <ChangePassword />
        {isReporter && <CorrectionRequests />}
      </div>
    </div>
  );
}

function ChangePassword() {
  const { setUser } = useAuth();
  const [f, setF] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post('/auth/change-password', f);
      setUser(data.user);
      setF({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Password changed. Other devices have been logged out.');
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  return (
    <Card title="Change password">
      <form onSubmit={submit} className="space-y-3">
        <Input label="Current password" type="password" autoComplete="current-password" required value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="New password" type="password" autoComplete="new-password" minLength={8} required value={f.newPassword} onChange={(e) => setF({ ...f, newPassword: e.target.value })} />
          <Input label="Confirm new password" type="password" autoComplete="new-password" required value={f.confirmPassword} onChange={(e) => setF({ ...f, confirmPassword: e.target.value })} />
        </div>
        <Button type="submit" variant="dark" icon={KeyRound} loading={busy}>Update password</Button>
      </form>
    </Card>
  );
}

function CorrectionRequests() {
  const { user } = useAuth();
  const { data, reload } = useFetch('/reporter/corrections');
  const [f, setF] = useState({ name: '', fatherName: '', designation: '', district: '', area: '', reason: '' });
  const [busy, setBusy] = useState(false);
  const pending = data?.items?.some((c) => c.status === 'pending');
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const { reason, ...changes } = f;
    try {
      await api.post('/reporter/corrections', { changes, reason });
      toast.success('Correction request sent');
      setF({ name: '', fatherName: '', designation: '', district: '', area: '', reason: '' });
      reload();
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  return (
    <Card title="Request a correction" className="lg:col-span-2">
      <p className="mb-4 text-sm text-muted">Fill only the details that need to change. The administrator reviews the request and updates your official record.</p>
      {!pending ? (
        <form onSubmit={submit} className="grid gap-3 md:grid-cols-3">
          <Input label="Correct name" placeholder={user.name} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <Input label="Father's name" placeholder={user.reporter?.fatherName} value={f.fatherName} onChange={(e) => setF({ ...f, fatherName: e.target.value })} />
          <Select label="Designation" value={f.designation} onChange={(e) => setF({ ...f, designation: e.target.value })}>
            <option value="">No change</option>{DESIGNATIONS.map((d) => <option key={d}>{d}</option>)}
          </Select>
          <Select label="District" value={f.district} onChange={(e) => setF({ ...f, district: e.target.value })}>
            <option value="">No change</option>{UP_DISTRICTS.map((d) => <option key={d.en} value={d.en}>{d.en}</option>)}
          </Select>
          <Input label="Reporting area" value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} />
          <Textarea label="Reason" required rows={1} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} />
          <div className="md:col-span-3"><Button type="submit" variant="dark" loading={busy}>Send request</Button></div>
        </form>
      ) : <p className="rounded bg-amber-50 px-3 py-2 text-sm text-amber-900">You have a pending request. You can send a new one after it is reviewed.</p>}
      {data?.items?.length > 0 && (
        <ul className="mt-5 divide-y divide-line border-t border-line">
          {data.items.map((c) => (
            <li key={c._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <span>{Object.entries(c.changes || {}).map(([k, v]) => `${k}: ${v}`).join(', ')}</span>
              <span className="flex items-center gap-2 text-muted">{enDate(c.createdAt)}<Badge tone={c.status === 'approved' ? 'green' : c.status === 'rejected' ? 'red' : 'amber'}>{c.status}</Badge></span>
              {c.adminNote && <p className="w-full text-xs text-muted">Admin: {c.adminNote}</p>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function MyCommentsPage() {
  const [page, setPage] = useState(1);
  const { data, loading, reload } = useFetch('/account/comments', { params: { page } });
  const confirm = useConfirm();
  const [edit, setEdit] = useState(null);
  const del = async (c) => {
    if (!(await confirm({ title: 'Delete comment?', message: c.content, confirmText: 'Delete', danger: true }))) return;
    try { await api.delete(`/comments/${c._id}`); toast.success('Comment deleted'); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const saveEdit = async () => {
    try { await api.put(`/comments/${edit._id}`, { content: edit.content }); toast.success('Comment updated'); setEdit(null); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const tone = { approved: 'green', pending: 'amber', rejected: 'red', hidden: 'zinc' };
  return (
    <div>
      <PageHeader title="My comments / मेरी टिप्पणियां" description="Comments appear on the article after moderation." />
      {loading && !data ? <Spinner /> : data?.items?.length ? (
        <div className="space-y-3">
          {data.items.map((c) => (
            <Card key={c._id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                {c.article ? <Link to={articlePath(c.article)} className="font-semibold hover:text-brand">{c.article.title}</Link> : <span className="text-muted">Article removed</span>}
                <Badge tone={tone[c.status]}>{c.status}</Badge>
              </div>
              {edit?._id === c._id ? (
                <div className="mt-2">
                  <textarea className="input" rows={3} value={edit.content} onChange={(e) => setEdit({ ...edit, content: e.target.value })} />
                  <div className="mt-2 flex gap-2"><Button size="sm" onClick={saveEdit}>Save</Button><Button size="sm" variant="outline" onClick={() => setEdit(null)}>Cancel</Button></div>
                </div>
              ) : <p className="mt-2 whitespace-pre-line">{c.content}</p>}
              <div className="mt-2 flex items-center gap-3 text-xs text-muted">
                <span>{enDateTime(c.createdAt)}</span>
                {!edit && <><button type="button" className="font-semibold text-ink hover:text-brand" onClick={() => setEdit({ _id: c._id, content: c.content })}>Edit</button><button type="button" className="font-semibold text-red-700" onClick={() => del(c)}>Delete</button></>}
              </div>
            </Card>
          ))}
        </div>
      ) : <Empty title="No comments yet" icon={MessageSquare}>Read a story and share your opinion.</Empty>}
      {data && <Pagination page={page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}

export function NotificationsPage() {
  const [page, setPage] = useState(1);
  const { data, loading, setData } = useFetch('/notifications', { params: { page, limit: 20 } });
  const nav = useNavigate();
  const readAll = async () => {
    await api.post('/notifications/read-all').catch(() => {});
    setData((d) => ({ ...d, unread: 0, items: d.items.map((n) => ({ ...n, read: true })) }));
  };
  return (
    <div>
      <PageHeader title="Notifications / सूचनाएं" actions={data?.unread > 0 && <Button variant="outline" onClick={readAll}>Mark all as read</Button>} />
      {loading && !data ? <Spinner /> : data?.items?.length ? (
        <div className="overflow-hidden rounded-lg border border-line bg-white">
          {data.items.map((n) => (
            <button key={n._id} type="button" onClick={() => { if (!n.read) api.post(`/notifications/${n._id}/read`).catch(() => {}); if (n.link) nav(n.link); }}
              className={`flex w-full gap-3 border-b border-line px-5 py-3.5 text-left last:border-0 hover:bg-mist ${n.read ? '' : 'bg-brand-50/50'}`}>
              <span className={`mt-2 size-2 shrink-0 rounded-full ${n.read ? '' : 'bg-brand'}`} />
              <span><span className="block font-semibold">{n.title}</span>{n.message && <span className="block text-sm text-ink-2">{n.message}</span>}<span className="text-xs text-muted">{timeAgo(n.createdAt)}</span></span>
            </button>
          ))}
        </div>
      ) : <Empty title="No notifications" icon={Bell} />}
      {data && <Pagination page={page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}

export function AccountHome() {
  const { user } = useAuth();
  const { data } = useFetch('/account/comments', { params: { limit: 5 } });
  return (
    <div>
      <PageHeader title={`नमस्ते, ${user.name.split(' ')[0]}`} description="Manage your profile, comments and notifications." />
      <div className="grid gap-4 sm:grid-cols-3">
        {[['/account/profile', 'Edit profile', UserRound], ['/account/comments', `My comments (${data?.total ?? 0})`, MessageSquare], ['/account/notifications', 'Notifications', Bell]].map(([to, l, I]) => (
          <Link key={to} to={to} className="flex items-center gap-3 rounded-lg border border-line bg-white p-5 font-semibold hover:border-brand hover:text-brand"><I className="size-6" />{l}</Link>
        ))}
      </div>
      <Card title="Recent comments" className="mt-6">
        {data?.items?.length ? (
          <ul className="divide-y divide-line">{data.items.map((c) => <li key={c._id} className="py-2.5 text-sm"><span className="font-semibold">{c.article?.title}</span><p className="text-ink-2">{c.content}</p><Badge tone={c.status === 'approved' ? 'green' : 'amber'}>{c.status}</Badge></li>)}</ul>
        ) : <p className="text-sm text-muted">You have not commented yet. <Link to="/" className="font-semibold text-brand">Read the latest news</Link></p>}
      </Card>
      {user.role === 'user' && <p className="mt-6 text-sm text-muted">Want to report news? <Link to="/reporter-register" className="font-semibold text-brand">Apply as a reporter</Link> — the administrator must approve it separately.</p>}
    </div>
  );
}

export { mediaUrl };
