import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Eye, Save, Send, CalendarClock, X, ImagePlus } from 'lucide-react';
import { api, errMsg, mediaUrl, uploadImage } from '../../lib/api';
import { toLocalInput } from '../../lib/format';
import { UP_DISTRICTS } from '../../lib/constants';
import { useSite } from '../../context/SiteContext';
import { useAuth } from '../../context/AuthContext';
import { useFetch } from '../../lib/useFetch';
import RichEditor from './RichEditor';
import { Card } from './PanelLayout';
import { Button, Input, Select, Textarea, ImageUpload, Toggle, Modal } from '../ui';

const empty = { language: 'hi', title: '', summary: '', content: '', category: '', subcategory: '', featuredImage: '', featuredImageCaption: '', images: [], videoUrl: '', location: '', district: '', tags: '', seoTitle: '', seoDescription: '', slug: '', authorName: '', author: '', publishedAt: '', isBreaking: false, isFeatured: false, commentsEnabled: true };

function fromArticle(a) {
  if (!a) return empty;
  return {
    ...empty, ...a,
    language: a.language || 'hi',
    category: a.category?._id || a.category || '', subcategory: a.subcategory?._id || a.subcategory || '',
    author: a.author?._id || a.author || '', tags: (a.tags || []).join(', '),
    publishedAt: toLocalInput(a.publishedAt), images: a.images || [],
  };
}

/** Shared article editor for reporters and administrators. */
export default function ArticleForm({ article, mode = 'reporter', onSaved }) {
  const isAdmin = mode === 'admin';
  const { user } = useAuth();
  const site = useSite();
  const adminCats = useFetch(isAdmin ? '/admin/categories' : null);
  const reporters = useFetch(isAdmin ? '/admin/reporters' : null, { params: { status: 'active', limit: 100 } });
  const [f, setF] = useState(() => fromArticle(article));
  const [busy, setBusy] = useState('');
  const [preview, setPreview] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }));

  const tree = useMemo(() => {
    if (!isAdmin) return site.categories;
    const all = adminCats.data?.items || [];
    return all.filter((c) => !c.parent).map((p) => ({ ...p, children: all.filter((c) => String(c.parent) === String(p._id)) }));
  }, [isAdmin, site.categories, adminCats.data]);
  const subs = tree.find((c) => c._id === f.category)?.children || [];
  const direct = user?.reporter?.permissions?.directPublish;
  const status = article?.status;
  const future = f.publishedAt && new Date(f.publishedAt) > new Date();

  const save = async (action) => {
    if (!f.title.trim()) return toast.error('Headline is required');
    if (!f.category) return toast.error('Select a category');
    setBusy(action);
    const payload = {
      ...f, action,
      subcategory: f.subcategory || null,
      publishedAt: isAdmin && f.publishedAt ? new Date(f.publishedAt).toISOString() : undefined,
      author: isAdmin && f.author ? f.author : undefined,
    };
    if (!isAdmin) ['slug', 'authorName', 'author', 'publishedAt', 'isBreaking', 'isFeatured', 'commentsEnabled'].forEach((k) => delete payload[k]);
    for (const k of ['_id', 'status', 'history', 'views', 'createdAt', 'updatedAt', 'reviewNote', 'submittedAt', '__v']) delete payload[k];
    try {
      const base = isAdmin ? '/admin/articles' : '/reporter/articles';
      const { data } = article?._id ? await api.put(`${base}/${article._id}`, payload) : await api.post(base, payload);
      const st = data.article.status;
      toast.success({ draft: 'Draft saved', pending: 'Sent for review', published: 'Published', scheduled: 'Scheduled' }[st] || 'Saved');
      onSaved?.(data.article);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy('');
    }
  };

  const addGallery = async (files) => {
    for (const file of files) {
      try {
        // eslint-disable-next-line no-await-in-loop
        const url = await uploadImage(file);
        setF((x) => ({ ...x, images: [...x.images, url] }));
      } catch (e) { toast.error(errMsg(e)); }
    }
  };

  const reporterLocked = !isAdmin && ['scheduled', 'unpublished', 'archived'].includes(status);

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <Card>
          <div className="space-y-4">
            <fieldset>
              <legend className="label">Language of this story / ख़बर की भाषा</legend>
              <div className="inline-flex rounded-md border border-line p-0.5" role="radiogroup">
                {[['hi', 'हिन्दी', 'Hindi site'], ['en', 'English', 'English site (/en)']].map(([code, label, where]) => (
                  <label key={code} className={`flex cursor-pointer items-center gap-2 rounded px-3.5 py-1.5 text-sm font-semibold ${f.language === code ? 'bg-ink text-white' : 'text-ink-2 hover:bg-mist'}`}>
                    <input type="radio" name="language" value={code} checked={f.language === code} onChange={() => setF((x) => ({ ...x, language: code }))} className="sr-only" />
                    <span lang={code}>{label}</span><span className={`text-xs font-normal ${f.language === code ? 'text-white/70' : 'text-muted'}`}>{where}</span>
                  </label>
                ))}
              </div>
              <p className="mt-1 text-xs text-muted">Hindi stories appear on the Hindi website and English stories on the English website. Write the whole story in the language you choose.</p>
            </fieldset>
            <Textarea label="Headline / शीर्षक" required rows={2} value={f.title} onChange={set('title')} className="[&_textarea]:font-display [&_textarea]:text-2xl [&_textarea]:font-semibold" maxLength={250} />
            <Textarea label="Short summary / सारांश" rows={2} value={f.summary} onChange={set('summary')} maxLength={600} hint="Shown under the headline and in share previews. Leave empty to use the first lines of the story." />
            <div>
              <span className="label">Full story / पूरी ख़बर <span className="text-brand">*</span></span>
              <RichEditor value={f.content} onChange={set('content')} />
            </div>
          </div>
        </Card>
        <Card title="Photos & video">
          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <ImageUpload label="Featured image" value={f.featuredImage} onChange={set('featuredImage')} hint="Landscape photo, at least 1200px wide works best." />
              <Input className="mt-3" label="Image caption" value={f.featuredImageCaption} onChange={set('featuredImageCaption')} />
            </div>
            <div className="space-y-4">
              <Input label="YouTube video link (optional)" placeholder="https://www.youtube.com/watch?v=…" value={f.videoUrl} onChange={set('videoUrl')} />
              <div>
                <span className="label">More photos</span>
                <div className="grid grid-cols-3 gap-2">
                  {f.images.map((src) => (
                    <div key={src} className="relative aspect-square overflow-hidden rounded">
                      <img src={mediaUrl(src)} alt="" className="size-full object-cover" />
                      <button type="button" onClick={() => setF((x) => ({ ...x, images: x.images.filter((s) => s !== src) }))} className="absolute right-1 top-1 rounded-full bg-black/70 p-0.5 text-white" aria-label="Remove photo"><X className="size-4" /></button>
                    </div>
                  ))}
                  <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded border-2 border-dashed border-line text-muted hover:border-brand hover:text-brand">
                    <ImagePlus className="size-6" /><span className="text-xs font-semibold">Add</span>
                    <input type="file" multiple accept="image/*" className="hidden" onChange={(e) => addGallery([...(e.target.files || [])])} />
                  </label>
                </div>
              </div>
            </div>
          </div>
        </Card>
        <Card title="SEO (optional)">
          <div className="grid gap-4 md:grid-cols-2">
            <Input label="SEO title" value={f.seoTitle} onChange={set('seoTitle')} hint="Defaults to the headline" />
            {isAdmin && <Input label="URL slug (English)" value={f.slug} onChange={set('slug')} hint="e.g. aligarh-road-project" />}
            <Textarea label="SEO description" rows={2} className="md:col-span-2" value={f.seoDescription} onChange={set('seoDescription')} />
          </div>
        </Card>
      </div>

      <div className="space-y-6">
        <Card title="Publish">
          <div className="space-y-3">
            {reporterLocked && <p className="rounded bg-amber-50 p-3 text-sm text-amber-900">This article is {status}. Only the administrator can change it.</p>}
            {isAdmin && (
              <>
                <Input type="datetime-local" label="Publication date & time" value={f.publishedAt} onChange={set('publishedAt')} hint="Defaults to now. A future time schedules the article." />
                <Toggle label="Breaking news" checked={f.isBreaking} onChange={set('isBreaking')} hint="Shows in the breaking ticker" />
                <Toggle label="Featured / top story" checked={f.isFeatured} onChange={set('isFeatured')} />
                <Toggle label="Allow comments" checked={f.commentsEnabled} onChange={set('commentsEnabled')} />
              </>
            )}
            <div className="flex flex-col gap-2 pt-2">
              <Button variant="outline" icon={Eye} onClick={() => setPreview(true)}>Preview</Button>
              {!reporterLocked && (!status || ['draft', 'correction', 'rejected', 'pending'].includes(status)) && (
                <Button variant="outline" icon={Save} loading={busy === 'draft'} onClick={() => save('draft')}>Save draft</Button>
              )}
              {isAdmin ? (
                <>
                  {status && !['draft'].includes(status) && <Button variant="dark" icon={Save} loading={busy === 'save'} onClick={() => save('save')}>Save changes</Button>}
                  {!['published'].includes(status) && <Button icon={future ? CalendarClock : Send} loading={busy === 'publish'} onClick={() => save('publish')}>{future ? 'Schedule' : 'Publish now'}</Button>}
                </>
              ) : !reporterLocked && (
                <Button icon={Send} loading={busy === 'submit'} onClick={() => save('submit')}>
                  {status === 'published' ? (direct ? 'Update article' : 'Submit changes for approval') : direct ? 'Publish' : 'Submit for review'}
                </Button>
              )}
            </div>
            {!isAdmin && !direct && <p className="text-xs text-muted">Your article goes live after the administrator approves it.</p>}
          </div>
        </Card>
        <Card title="Category & location">
          <div className="space-y-4">
            <Select label="Category" required value={f.category} onChange={(e) => setF((x) => ({ ...x, category: e.target.value, subcategory: '' }))}>
              <option value="">Select category</option>
              {tree.map((c) => <option key={c._id} value={c._id}>{c.name}{c.nameEn ? ` (${c.nameEn})` : ''}</option>)}
            </Select>
            {subs.length > 0 && (
              <Select label="Subcategory" value={f.subcategory} onChange={set('subcategory')}>
                <option value="">None</option>
                {subs.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </Select>
            )}
            <Select label="District" value={f.district} onChange={set('district')}>
              <option value="">Not specific</option>
              {UP_DISTRICTS.map((d) => <option key={d.en} value={d.en}>{d.hi} ({d.en})</option>)}
            </Select>
            <Input label="Location / place" value={f.location} onChange={set('location')} placeholder="e.g. Atrauli" />
            <Input label="Tags / keywords" value={f.tags} onChange={set('tags')} hint="Separate with commas" />
          </div>
        </Card>
        {isAdmin && (
          <Card title="Author">
            <div className="space-y-4">
              <Select label="Reporter" value={f.author} onChange={set('author')}>
                <option value="">{article?.author?.name ? `${article.author.name} (current)` : 'Me'}</option>
                {reporters.data?.items?.map((r) => <option key={r._id} value={r._id}>{r.name} {r.reporter?.reporterId ? `· ${r.reporter.reporterId}` : ''}</option>)}
              </Select>
              <Input label="Byline override" value={f.authorName} onChange={set('authorName')} hint="e.g. 'UPJ News Desk'" />
            </div>
          </Card>
        )}
      </div>

      <Modal open={preview} onClose={() => setPreview(false)} title="Preview" size="lg">
        <article>
          <h1 className="font-display text-4xl font-bold leading-tight">{f.title || 'Headline'}</h1>
          {f.summary && <p className="mt-3 text-lg text-ink-2">{f.summary}</p>}
          {f.featuredImage && <img src={mediaUrl(f.featuredImage)} alt="" className="mt-4 w-full rounded" />}
          <div className="prose-news mt-5" dangerouslySetInnerHTML={{ __html: f.content }} />
        </article>
      </Modal>
    </div>
  );
}
