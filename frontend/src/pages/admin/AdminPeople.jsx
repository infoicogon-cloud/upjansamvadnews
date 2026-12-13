import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Plus, UserCheck, UserX, PauseCircle, PlayCircle, KeyRound, IdCard, FileSignature, RefreshCw, Download, Eye, Paperclip, Check, X, Trash2, Ban, ShieldCheck } from 'lucide-react';
import { api, apiUrl, errMsg, mediaUrl } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { enDate, enDateTime, toDateInput, timeAgo } from '../../lib/format';
import { ACCOUNT_STATUS, ARTICLE_STATUS, UP_DISTRICTS, DESIGNATIONS } from '../../lib/constants';
import { PageHeader, Card, Table, FilterBar, Stat } from '../../components/panel/PanelLayout';
import { Button, Input, Select, Textarea, Spinner, Empty, StatusBadge, Tabs, Pagination, Badge, Modal, Toggle, Avatar, ErrorBox, ImageUpload, useConfirm } from '../../components/ui';

// =============================================================== REPORTERS LIST
const newReporter = { name: '', email: '', mobile: '', password: '', fatherName: '', address: '', district: 'Aligarh', area: '', designation: 'Reporter', directPublish: false };

export function AdminReporters() {
  const [sp, setSp] = useSearchParams();
  const status = sp.get('status') || '';
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [district, setDistrict] = useState('');
  const { data, loading, reload } = useFetch('/admin/reporters', { params: { status: status || undefined, page, q: q || undefined, district: district || undefined } });
  const [create, setCreate] = useState(null);
  const [busy, setBusy] = useState(false);
  const counts = data?.counts || {};
  const save = async () => {
    setBusy(true);
    try {
      const { data: r } = await api.post('/admin/reporters', create);
      toast.success(`Reporter created: ${r.reporter.reporter.reporterId}`);
      docsToast(r.documents);
      setCreate(null);
      reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div>
      <PageHeader title="Reporters" description="Contact details are masked in this list. Open a reporter to see full details." actions={<Button icon={Plus} onClick={() => setCreate({ ...newReporter })}>Add reporter</Button>} />
      <Tabs value={status} onChange={(v) => { setPage(1); setSp(v ? { status: v } : {}); }} tabs={[
        { value: '', label: 'All' }, { value: 'pending', label: 'Pending registrations', count: counts.pending || 0 }, { value: 'active', label: 'Active', count: counts.active || 0 },
        { value: 'suspended', label: 'Suspended', count: counts.suspended || 0 }, { value: 'inactive', label: 'Inactive', count: counts.inactive || 0 }, { value: 'rejected', label: 'Rejected', count: counts.rejected || 0 },
      ]} />
      <FilterBar>
        <input className="input w-64" placeholder="Name, email, mobile or reporter ID" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search reporters" />
        <select className="input w-48" value={district} onChange={(e) => { setDistrict(e.target.value); setPage(1); }} aria-label="District"><option value="">All districts</option>{UP_DISTRICTS.map((d) => <option key={d.en} value={d.en}>{d.en}</option>)}</select>
      </FilterBar>
      {loading && !data ? <Spinner /> : data?.items?.length ? (
        <Table>
          <thead><tr><th>Reporter</th><th>Reporter ID</th><th>District</th><th>Contact</th><th>Status</th><th>Publishing</th><th>Registered</th></tr></thead>
          <tbody>
            {data.items.map((r) => (
              <tr key={r._id}>
                <td><Link to={`/admin/reporters/${r._id}`} className="flex items-center gap-3 font-semibold hover:text-brand"><Avatar src={r.reporter?.photo} name={r.name} />{r.name}<span className="font-normal text-muted">{r.reporter?.designation}</span></Link></td>
                <td className="font-mono text-sm">{r.reporter?.reporterId || '—'}</td>
                <td>{r.reporter?.district}</td>
                <td className="text-sm text-muted">{r.mobile}<br />{r.email}</td>
                <td><StatusBadge map={ACCOUNT_STATUS} value={r.status} /></td>
                <td>{r.reporter?.permissions?.directPublish ? <Badge tone="green">Direct</Badge> : <Badge>Approval</Badge>}</td>
                <td className="whitespace-nowrap text-muted">{enDate(r.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : <Empty title="No reporters found" />}
      {data && <Pagination page={page} pages={data.pages} onPage={setPage} />}

      <Modal open={Boolean(create)} onClose={() => setCreate(null)} title="Add reporter" footer={<><Button variant="outline" onClick={() => setCreate(null)}>Cancel</Button><Button onClick={save} loading={busy}>Create reporter</Button></>}>
        {create && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Full name" required value={create.name} onChange={(e) => setCreate({ ...create, name: e.target.value })} />
            <Input label="Father's name" value={create.fatherName} onChange={(e) => setCreate({ ...create, fatherName: e.target.value })} />
            <Input label="Email" type="email" required value={create.email} onChange={(e) => setCreate({ ...create, email: e.target.value })} />
            <Input label="Mobile" required value={create.mobile} onChange={(e) => setCreate({ ...create, mobile: e.target.value })} />
            <Input label="Login password" type="text" required value={create.password} onChange={(e) => setCreate({ ...create, password: e.target.value })} hint="At least 8 characters. Share it securely." />
            <Select label="Designation" value={create.designation} onChange={(e) => setCreate({ ...create, designation: e.target.value })}>{DESIGNATIONS.map((d) => <option key={d}>{d}</option>)}</Select>
            <Select label="District" value={create.district} onChange={(e) => setCreate({ ...create, district: e.target.value })}>{UP_DISTRICTS.map((d) => <option key={d.en} value={d.en}>{d.en}</option>)}</Select>
            <Input label="Reporting area" value={create.area} onChange={(e) => setCreate({ ...create, area: e.target.value })} />
            <Textarea label="Address" rows={2} className="sm:col-span-2" value={create.address} onChange={(e) => setCreate({ ...create, address: e.target.value })} />
            <Toggle label="Allow direct publishing" checked={create.directPublish} onChange={(v) => setCreate({ ...create, directPublish: v })} />
          </div>
        )}
      </Modal>
    </div>
  );
}

// =============================================================== REPORTER DETAIL
export function AdminReporterDetail() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch(`/admin/reporters/${id}`);
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState('');
  const [statusModal, setStatusModal] = useState(null);
  const [reason, setReason] = useState('');
  const [pw, setPw] = useState(false);
  const [newPw, setNewPw] = useState('');
  const r = data?.reporter;
  useEffect(() => {
    if (r) setF({
      name: r.name, email: r.email || '', mobile: r.mobile || '', fatherName: r.reporter?.fatherName || '', address: r.reporter?.address || '', district: r.reporter?.district || '',
      area: r.reporter?.area || '', designation: r.reporter?.designation || 'Reporter', reporterId: r.reporter?.reporterId || '', cardNo: r.reporter?.cardNo || '', letterRefNo: r.reporter?.letterRefNo || '', bio: r.reporter?.bio || '',
      joiningDate: toDateInput(r.reporter?.joiningDate), validUpto: toDateInput(r.reporter?.validUpto), showMobileOnCard: r.reporter?.showMobileOnCard !== false,
      directPublish: Boolean(r.reporter?.permissions?.directPublish), canEditPublished: Boolean(r.reporter?.permissions?.canEditPublished), photo: r.reporter?.photo || '',
    });
  }, [r]);
  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox error={error} />;
  if (!f) return null;
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }));

  const save = async () => {
    setBusy('save');
    try {
      await api.put(`/admin/reporters/${id}`, { ...f, joiningDate: f.joiningDate || null, validUpto: f.validUpto || null, reporterId: f.reporterId || undefined });
      toast.success('Reporter saved');
      reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };
  const changeStatus = async () => {
    setBusy('status');
    try {
      const { data: d } = await api.post(`/admin/reporters/${id}/status`, { status: statusModal, reason: reason || undefined });
      toast.success(statusModal === 'active' ? 'Reporter activated' : `Reporter ${statusModal}`);
      docsToast(d.documents);
      setStatusModal(null); setReason('');
      reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };
  const resetPw = async (sendLink) => {
    setBusy('pw');
    try {
      const { data: d } = await api.post(`/admin/reporters/${id}/reset-password`, sendLink ? { sendLink: true } : { password: newPw });
      toast.success(d.message);
      setPw(false); setNewPw('');
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };
  const generate = async (type) => {
    setBusy(type);
    try {
      await api.post(`/admin/reporters/${id}/documents`, { type });
      toast.success(type === 'idcard' ? 'ID card generated' : 'Joining letter generated');
      reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };

  const st = r.status;
  return (
    <div>
      <PageHeader title={r.name} description={`${r.reporter?.designation || ''} · ${r.reporter?.district || ''} · Registered ${enDate(r.createdAt)}`} back={{ to: '/admin/reporters', label: 'Reporters' }}
        actions={<StatusBadge map={ACCOUNT_STATUS} value={st} />} />
      {st === 'pending' && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4">
          <p className="text-amber-900"><b>New registration.</b> Check the details and documents, then approve or reject.</p>
          <div className="flex gap-2"><Button variant="success" icon={UserCheck} onClick={() => setStatusModal('active')}>Approve</Button><Button variant="danger" icon={UserX} onClick={() => setStatusModal('rejected')}>Reject</Button></div>
        </div>
      )}
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        {['published', 'pending', 'draft', 'correction', 'rejected'].map((s) => <Stat key={s} label={ARTICLE_STATUS[s].label} value={data.stats[s] || 0} to={`/admin/articles?status=${s}&author=${id}`} />)}
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Card title="Profile & assignment" actions={<Button onClick={save} loading={busy === 'save'}>Save changes</Button>}>
            <div className="grid gap-4 md:grid-cols-[180px_1fr]">
              <ImageUpload label="Photo" aspect="aspect-[5/6]" width={600} value={f.photo} onChange={set('photo')} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Full name" value={f.name} onChange={set('name')} />
                <Input label="Father's name" value={f.fatherName} onChange={set('fatherName')} />
                <Input label="Email" value={f.email} onChange={set('email')} />
                <Input label="Mobile" value={f.mobile} onChange={set('mobile')} />
                <Input label="Reporter ID" value={f.reporterId} onChange={set('reporterId')} hint={r.reporter?.reporterId ? undefined : 'Assigned automatically on approval'} />
                <Input label="I-Card No." value={f.cardNo} onChange={(e) => set('cardNo')(e.target.value.replace(/\D/g, '').slice(0, 3))} inputMode="numeric" maxLength={3} placeholder="e.g. 012" hint={r.reporter?.cardNo ? 'Printed on the ID card. Regenerate the card after changing it.' : 'Leave blank to assign the next number automatically when the ID card is generated'} />
                <Input label="Joining letter Ref. No." value={f.letterRefNo} onChange={set('letterRefNo')} placeholder="e.g. UPJSN/2026/0012" hint={r.reporter?.letterRefNo ? 'Printed on the joining letter. Type just the 4-digit number to keep the prefix and year. Regenerate the letter after changing it.' : 'Leave blank to assign the next number automatically when the letter is generated'} />
                <Select label="Designation" value={f.designation} onChange={set('designation')}>{[...new Set([f.designation, ...DESIGNATIONS])].map((d) => <option key={d}>{d}</option>)}</Select>
                <Select label="District" value={f.district} onChange={set('district')}>{UP_DISTRICTS.map((d) => <option key={d.en} value={d.en}>{d.en}</option>)}</Select>
                <Input label="Reporting area" value={f.area} onChange={set('area')} />
                <Input label="Joining date" type="date" value={f.joiningDate} onChange={set('joiningDate')} />
                <Input label="Valid upto" type="date" value={f.validUpto} onChange={set('validUpto')} />
                <Textarea label="Address" rows={2} className="sm:col-span-2" value={f.address} onChange={set('address')} />
              </div>
            </div>
            {r.reporter?.requestedDesignation && <p className="mt-3 text-sm text-muted">Requested designation: {r.reporter.requestedDesignation}</p>}
            {r.reporter?.bio && <p className="mt-1 text-sm text-muted">Experience: {r.reporter.bio}</p>}
          </Card>
          <Card title="Article permissions">
            <div className="space-y-4">
              <Toggle label="Direct publishing" checked={f.directPublish} onChange={set('directPublish')} hint="Articles go live without approval. You can revoke this any time." />
              <Toggle label="Can edit published articles" checked={f.canEditPublished} onChange={set('canEditPublished')} hint="Edits go back for approval unless direct publishing is on." />
              <Toggle label="Show mobile number on ID card" checked={f.showMobileOnCard} onChange={set('showMobileOnCard')} />
              <Button onClick={save} loading={busy === 'save'}>Save permissions</Button>
            </div>
          </Card>
          <Card title="Recent articles">
            {data.recentArticles.length ? (
              <ul className="divide-y divide-line text-sm">{data.recentArticles.map((a) => <li key={a._id} className="flex items-center justify-between gap-3 py-2"><Link to={`/admin/articles/${a._id}`} className="font-semibold hover:text-brand">{a.title}</Link><StatusBadge map={ARTICLE_STATUS} value={a.status} /></li>)}</ul>
            ) : <p className="text-sm text-muted">No articles yet.</p>}
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Account">
            <div className="flex flex-wrap gap-2">
              {st !== 'active' && <Button variant="success" icon={PlayCircle} onClick={() => setStatusModal('active')}>{r.reporter?.approvedAt ? 'Activate' : 'Approve'}</Button>}
              {st === 'active' && <Button variant="gold" icon={PauseCircle} onClick={() => setStatusModal('suspended')}>Suspend</Button>}
              {st === 'active' && <Button variant="outline" onClick={() => setStatusModal('inactive')}>Deactivate</Button>}
              {st === 'pending' && <Button variant="danger" onClick={() => setStatusModal('rejected')}>Reject</Button>}
              <Button variant="outline" icon={KeyRound} onClick={() => setPw(true)}>Reset password</Button>
            </div>
            {r.reporter?.statusReason && <p className="mt-3 text-sm text-muted">Last reason: {r.reporter.statusReason}</p>}
            {r.lastLoginAt && <p className="mt-2 text-xs text-muted">Last login {timeAgo(r.lastLoginAt)}</p>}
          </Card>
          <Card title="ID card & joining letter">
            {!r.reporter?.reporterId ? <p className="text-sm text-muted">Approve the reporter to generate documents.</p> : (
              <div className="space-y-4">
                {[['idcard', 'ID card', IdCard], ['letter', 'Joining letter', FileSignature]].map(([type, label, I]) => {
                  const cur = data.documents.find((d) => d.type === type && d.isCurrent);
                  return (
                    <div key={type} className="rounded-md border border-line p-3">
                      <p className="flex items-center gap-2 font-semibold"><I className="size-5 text-brand" />{label}{cur && <Badge tone="green">v{cur.version} · {cur.number}</Badge>}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <a href={apiUrl(`/admin/reporters/${id}/documents/preview/${type}`)} target="_blank" rel="noopener"><Button size="sm" variant="outline" icon={Eye}>Preview</Button></a>
                        <Button size="sm" icon={RefreshCw} loading={busy === type} onClick={() => generate(type)}>{cur ? 'Regenerate' : 'Generate'}</Button>
                        {cur && <a href={apiUrl(`/documents/${cur._id}/pdf?download=1`)}><Button size="sm" variant="dark" icon={Download}>Download</Button></a>}
                      </div>
                    </div>
                  );
                })}
                {data.documents.length > 0 && (
                  <details className="text-sm"><summary className="cursor-pointer font-semibold">Version history ({data.documents.length})</summary>
                    <ul className="mt-2 space-y-1">{data.documents.map((d) => <li key={d._id} className="flex justify-between gap-2"><a href={apiUrl(`/documents/${d._id}/pdf`)} target="_blank" rel="noopener" className="hover:text-brand">{d.type === 'idcard' ? 'ID card' : 'Letter'} v{d.version} · {d.number}</a><span className="text-muted">{enDate(d.createdAt)}{d.isCurrent ? ' · current' : ''}</span></li>)}</ul>
                  </details>
                )}
              </div>
            )}
          </Card>
          <Card title="Uploaded documents">
            {r.reporter?.documents?.length ? (
              <ul className="space-y-2 text-sm">{r.reporter.documents.map((d) => <li key={d.url}><a href={mediaUrl(d.url)} target="_blank" rel="noopener" className="flex items-center gap-2 font-semibold hover:text-brand"><Paperclip className="size-4" />{d.name}</a></li>)}</ul>
            ) : <p className="text-sm text-muted">No documents uploaded.</p>}
          </Card>
          <Card title="Activity">
            <ul className="space-y-2 text-sm">{data.activity.map((l) => <li key={l._id}><span className="font-semibold">{l.actorName}</span> {l.summary}<span className="block text-xs text-muted">{enDateTime(l.createdAt)}</span></li>)}{!data.activity.length && <li className="text-muted">No activity recorded.</li>}</ul>
          </Card>
        </div>
      </div>

      <Modal open={Boolean(statusModal)} onClose={() => setStatusModal(null)} title={`Set status: ${statusModal}`} size="sm" footer={<><Button variant="outline" onClick={() => setStatusModal(null)}>Cancel</Button><Button onClick={changeStatus} loading={busy === 'status'}>Confirm</Button></>}>
        <p className="mb-3 text-sm">{statusModal === 'active' ? (r.reporter?.approvedAt ? 'The reporter will be able to log in again.' : 'A Reporter ID is assigned and the reporter is emailed that they can log in.') : 'The reporter is logged out and cannot use the reporter panel.'}</p>
        <Textarea label="Reason (optional, kept in the log)" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Modal>
      <Modal open={pw} onClose={() => { setPw(false); setNewPw(''); }} title="Reset password" size="sm">
        <div className="space-y-4">
          <Button className="w-full" variant="dark" loading={busy === 'pw'} onClick={() => resetPw(true)}>Email a secure reset link</Button>
          <p className="text-center text-sm text-muted">or set a new password</p>
          <form className="space-y-4" autoComplete="off" onSubmit={(e) => { e.preventDefault(); if (newPw.length >= 8 && busy !== 'pw') resetPw(false); }}>
            {/* autoComplete="new-password" stops the browser filling in the admin's own saved password */}
            <Input label="New password" name="reporter-new-password" type="text" autoComplete="new-password" autoCapitalize="off" autoCorrect="off" spellCheck={false}
              value={newPw} onChange={(e) => setNewPw(e.target.value)} hint={newPw && newPw.length < 8 ? `${8 - newPw.length} more character(s) needed` : 'At least 8 characters. Share it with the reporter securely.'} />
            <Button type="submit" className="w-full" disabled={newPw.length < 8} loading={busy === 'pw'}>Set password</Button>
          </form>
        </div>
      </Modal>
    </div>
  );
}

// The server issues the ID card and joining letter automatically on first approval / admin creation
function docsToast(documents) {
  if (!documents) return;
  const { idcard, letter } = documents;
  const ok = [idcard?.number && `I-Card No. ${idcard.number}`, letter?.number && `Ref. No. ${letter.number}`].filter(Boolean);
  if (ok.length) toast.success(`Issued automatically · ${ok.join(' · ')}`);
  if (idcard?.error) toast.error(`ID card was not generated automatically: ${idcard.error}`);
  if (letter?.error) toast.error(`Joining letter was not generated automatically: ${letter.error}`);
}

// Edit the number printed on the document (I-Card No. or joining letter Ref. No.) from the document maker
const NUMBER_FIELDS = {
  idcard: {
    field: 'cardNo', label: 'I-Card No.', width: 'w-48', placeholder: 'Auto (3 digits)', inputMode: 'numeric', maxLength: 3,
    clean: (v) => v.replace(/\D/g, '').slice(0, 3),
    display: (v) => (v ? v.padStart(3, '0') : ''),
  },
  letter: {
    field: 'letterRefNo', label: 'Ref. No.', width: 'w-64', placeholder: 'Auto, e.g. UPJSN/2026/0012', maxLength: 40,
    clean: (v) => v.toUpperCase().replace(/[^A-Z0-9/-]/g, ''),
    display: (v) => v.trim(),
  },
};

function DocNumberEditor({ type, reporter, onSaved }) {
  const cfg = NUMBER_FIELDS[type];
  const saved = reporter?.reporter?.[cfg.field] || '';
  const [val, setVal] = useState(saved);
  const [busy, setBusy] = useState(false);
  useEffect(() => setVal(saved), [saved, reporter?._id]);
  const save = async () => {
    setBusy(true);
    try {
      const { data: d } = await api.put(`/admin/reporters/${reporter._id}`, { [cfg.field]: val.trim() });
      const now = d.reporter?.reporter?.[cfg.field];
      toast.success(now ? `${cfg.label} set to ${now}` : `${cfg.label} will be assigned automatically`);
      onSaved();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const doc = type === 'idcard' ? 'card' : 'letter';
  return (
    <div className="mb-3 flex flex-wrap items-end gap-2">
      <div className={cfg.width}><Input label={cfg.label} value={val} onChange={(e) => setVal(cfg.clean(e.target.value))} inputMode={cfg.inputMode} maxLength={cfg.maxLength} placeholder={cfg.placeholder} /></div>
      <Button size="sm" variant="outline" loading={busy} disabled={cfg.display(val) === saved} onClick={save}>Save number</Button>
      <p className="w-full text-xs text-muted">
        {saved ? `Saved numbers are printed on the ${doc}. Regenerate the ${doc} after changing it.` : 'Not set yet: the preview shows the next automatic number. Type one to use your own.'}
        {type === 'letter' && ' You can type just the 4-digit number; the prefix and year are added for you.'}
      </p>
    </div>
  );
}

export function DocumentMaker({ type }) {
  const [q, setQ] = useState('');
  const { data } = useFetch('/admin/reporters', { params: { status: 'active', q: q || undefined, limit: 50 } });
  const [sel, setSel] = useState(null);
  const [nonce, setNonce] = useState(0);
  const [busy, setBusy] = useState(false);
  const detail = useFetch(sel ? `/admin/reporters/${sel._id}` : null);
  const label = type === 'idcard' ? 'ID card' : 'Joining letter';
  const cur = detail.data?.documents?.find((d) => d.type === type && d.isCurrent);
  const generate = async () => {
    setBusy(true);
    try {
      await api.post(`/admin/reporters/${sel._id}/documents`, { type });
      toast.success(`${label} generated`);
      detail.reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div>
      <PageHeader title={`${label} maker`} description={`Pick an approved reporter, preview the ${label.toLowerCase()} built from their record, then generate it. Design details (signature, stamp, wording) are in Settings.`}
        actions={<Link to="/admin/settings?tab=documents"><Button variant="outline">Template settings</Button></Link>} />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card title="Reporters" pad={false}>
          <div className="p-3"><input className="input" placeholder="Search name or ID" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search reporters" /></div>
          <ul className="max-h-[60vh] overflow-y-auto border-t border-line">
            {data?.items?.map((r) => (
              <li key={r._id}>
                <button type="button" onClick={() => { setSel(r); setNonce(Date.now()); }} className={`flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-mist ${sel?._id === r._id ? 'bg-brand-50' : ''}`}>
                  <Avatar src={r.reporter?.photo} name={r.name} />
                  <span className="min-w-0"><span className="block truncate font-semibold">{r.name}</span><span className="block text-xs text-muted">{r.reporter?.reporterId} · {r.reporter?.district}</span></span>
                </button>
              </li>
            ))}
            {data?.items?.length === 0 && <li className="p-4 text-sm text-muted">No active reporters.</li>}
          </ul>
        </Card>
        <Card title={sel ? `${label}: ${sel.name}` : 'Preview'} actions={sel && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" icon={RefreshCw} onClick={() => setNonce(Date.now())}>Refresh preview</Button>
            <Button size="sm" loading={busy} onClick={generate}>{cur ? `Regenerate (v${cur.version + 1})` : 'Generate & issue'}</Button>
            {cur && <a href={apiUrl(`/documents/${cur._id}/pdf?download=1`)}><Button size="sm" variant="dark" icon={Download}>Download v{cur.version}</Button></a>}
          </div>
        )}>
          {sel ? (
            <>
              {detail.data?.reporter && <DocNumberEditor type={type} reporter={detail.data.reporter} onSaved={() => { detail.reload(); setNonce(Date.now()); }} />}
              {cur && <p className="mb-3 text-sm text-muted">Current: v{cur.version}, no. {cur.number}, issued {enDate(cur.createdAt)}. The reporter can download it from their panel.</p>}
              <iframe key={nonce} title={`${label} preview`} src={`${apiUrl(`/admin/reporters/${sel._id}/documents/preview/${type}`)}#toolbar=0&view=FitH`} className={`w-full rounded border border-line bg-mist ${type === 'idcard' ? 'h-[560px]' : 'h-[760px]'}`} />
            </>
          ) : <Empty title="Select a reporter" icon={type === 'idcard' ? IdCard : FileSignature}>The preview uses the reporter’s approved details.</Empty>}
        </Card>
      </div>
    </div>
  );
}

// =============================================================== CORRECTIONS
export function AdminCorrections() {
  const [status, setStatus] = useState('pending');
  const { data, loading, reload } = useFetch('/admin/corrections', { params: { status } });
  const [note, setNote] = useState({});
  const resolve = async (c, decision) => {
    try { await api.post(`/admin/corrections/${c._id}/resolve`, { decision, note: note[c._id] }); toast.success(`Request ${decision}`); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div>
      <PageHeader title="Correction requests" description="Reporters ask to change official details here. Approving updates their record; regenerate the ID card afterwards." />
      <Tabs value={status} onChange={setStatus} tabs={[{ value: 'pending', label: 'Pending' }, { value: 'approved', label: 'Approved' }, { value: 'rejected', label: 'Rejected' }]} />
      {loading && !data ? <Spinner /> : data?.items?.length ? (
        <div className="space-y-4">
          {data.items.map((c) => (
            <Card key={c._id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link to={`/admin/reporters/${c.reporter?._id}`} className="font-semibold hover:text-brand">{c.reporter?.name}</Link> <span className="text-sm text-muted">{c.reporter?.reporter?.reporterId} · {enDateTime(c.createdAt)}</span>
                  <table className="mt-2 text-sm"><tbody>
                    {Object.entries(c.changes || {}).map(([k, v]) => <tr key={k}><td className="pr-4 text-muted">{k}</td><td className="pr-3 line-through decoration-red-400">{k === 'name' ? c.reporter?.name : c.reporter?.reporter?.[k] || '—'}</td><td className="font-semibold">{v}</td></tr>)}
                  </tbody></table>
                  <p className="mt-2 text-sm">Reason: {c.reason}</p>
                  {c.adminNote && <p className="text-sm text-muted">Note: {c.adminNote}</p>}
                </div>
                {c.status === 'pending' ? (
                  <div className="w-full max-w-xs space-y-2">
                    <input className="input" placeholder="Note to reporter (optional)" value={note[c._id] || ''} onChange={(e) => setNote({ ...note, [c._id]: e.target.value })} />
                    <div className="flex gap-2"><Button variant="success" icon={Check} onClick={() => resolve(c, 'approved')}>Approve</Button><Button variant="danger" icon={X} onClick={() => resolve(c, 'rejected')}>Reject</Button></div>
                  </div>
                ) : <Badge tone={c.status === 'approved' ? 'green' : 'red'}>{c.status}</Badge>}
              </div>
            </Card>
          ))}
        </div>
      ) : <Empty title="No requests" />}
    </div>
  );
}

// =============================================================== USERS & ADMINS
export function AdminUsers({ role = 'user' }) {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const { data, loading, reload } = useFetch('/admin/users', { params: { role, page, q: q || undefined, status: status || undefined } });
  const confirm = useConfirm();
  const [create, setCreate] = useState(null);
  const act = async (fn, msg) => { try { await fn(); toast.success(msg); reload(); } catch (e) { toast.error(errMsg(e)); } };
  const isAdmins = role === 'admin';
  return (
    <div>
      <PageHeader title={isAdmins ? 'Administrators' : 'Registered users'} description={isAdmins ? 'People who can manage the whole website.' : 'Readers who can comment and vote. They cannot submit news.'}
        actions={isAdmins && <Button icon={Plus} onClick={() => setCreate({ name: '', email: '', password: '' })}>Add administrator</Button>} />
      <FilterBar>
        <input className="input w-64" placeholder="Search name, email or mobile" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search" />
        {!isAdmins && <select className="input w-40" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="">All statuses</option><option value="active">Active</option><option value="blocked">Blocked</option></select>}
      </FilterBar>
      {loading && !data ? <Spinner /> : data?.items?.length ? (
        <Table>
          <thead><tr><th>Name</th><th>Email</th><th>Mobile</th><th>Status</th>{!isAdmins && <th>Comments</th>}<th>Joined</th><th className="text-right">Actions</th></tr></thead>
          <tbody>
            {data.items.map((u) => (
              <tr key={u._id}>
                <td className="font-semibold">{u.name}</td><td className="text-sm">{u.email || '—'}</td><td className="text-sm">{u.mobile || '—'}</td>
                <td><StatusBadge map={ACCOUNT_STATUS} value={u.status} /></td>
                {!isAdmins && <td><Link to={`/admin/comments?user=${u._id}`} className="hover:text-brand">{u.comments}</Link></td>}
                <td className="whitespace-nowrap text-muted">{enDate(u.createdAt)}</td>
                <td className="whitespace-nowrap text-right">
                  {isAdmins ? (
                    <Button size="sm" variant="outline" onClick={() => act(() => api.patch(`/admin/admins/${u._id}/status`, { status: u.status === 'active' ? 'inactive' : 'active' }), 'Updated')}>{u.status === 'active' ? 'Deactivate' : 'Activate'}</Button>
                  ) : (
                    <>
                      {u.status === 'active'
                        ? <button type="button" title="Block" aria-label="Block" onClick={() => act(() => api.patch(`/admin/users/${u._id}/status`, { status: 'blocked' }), 'User blocked')} className="rounded p-1.5 text-red-700 hover:bg-red-50"><Ban className="size-4" /></button>
                        : <button type="button" title="Unblock" aria-label="Unblock" onClick={() => act(() => api.patch(`/admin/users/${u._id}/status`, { status: 'active' }), 'User unblocked')} className="rounded p-1.5 text-emerald-700 hover:bg-emerald-50"><ShieldCheck className="size-4" /></button>}
                      <button type="button" title="Make reporter" aria-label="Make reporter" onClick={async () => { if (await confirm({ title: `Make ${u.name} a reporter?`, message: 'The account moves to pending reporters. Approve it there to activate reporter access.' })) act(() => api.patch(`/admin/users/${u._id}/role`, { role: 'reporter' }), 'Moved to reporters'); }} className="rounded p-1.5 hover:bg-mist"><UserCheck className="size-4" /></button>
                      <button type="button" title="Delete" aria-label="Delete" onClick={async () => { if (await confirm({ title: `Delete ${u.name}?`, message: 'Their account and comments are removed permanently.', danger: true, confirmText: 'Delete' })) act(() => api.delete(`/admin/users/${u._id}`), 'User deleted'); }} className="rounded p-1.5 text-red-700 hover:bg-red-50"><Trash2 className="size-4" /></button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : <Empty title="No accounts found" />}
      {data && <Pagination page={page} pages={data.pages} onPage={setPage} />}
      <Modal open={Boolean(create)} onClose={() => setCreate(null)} title="Add administrator" size="sm" footer={<Button onClick={() => act(async () => { await api.post('/admin/admins', create); setCreate(null); }, 'Administrator created')}>Create</Button>}>
        {create && <div className="space-y-3"><Input label="Name" value={create.name} onChange={(e) => setCreate({ ...create, name: e.target.value })} /><Input label="Email" type="email" value={create.email} onChange={(e) => setCreate({ ...create, email: e.target.value })} /><Input label="Password" value={create.password} onChange={(e) => setCreate({ ...create, password: e.target.value })} hint="At least 8 characters" /></div>}
      </Modal>
    </div>
  );
}
