import { useState } from 'react';
import { useLocation } from 'react-router';
import { Link, useLang } from '../../i18n';
import { toast } from 'sonner';
import { MessageSquare } from 'lucide-react';
import { api, errMsg } from '../../lib/api';
import { timeAgo } from '../../lib/format';
import { useFetch } from '../../lib/useFetch';
import { useAuth } from '../../context/AuthContext';
import { Avatar, Button, Pagination } from '../ui';

export default function Comments({ article }) {
  const { user } = useAuth();
  const { t } = useLang();
  const loc = useLocation();
  const [page, setPage] = useState(1);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const { data, reload } = useFetch('/comments', { params: { article: article._id, page, limit: 10 } });

  const submit = async (e) => {
    e.preventDefault();
    if (text.trim().length < 2) return;
    setBusy(true);
    try {
      const { data: r } = await api.post('/comments', { article: article._id, content: text.trim() });
      toast.success(r.message);
      setText('');
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-10" aria-labelledby="comments-h">
      <div className="slant-rule mb-4"><h2 id="comments-h" className="slant-tab">{t('टिप्पणियां', 'Comments')} {data?.total ? `(${data.total})` : ''}</h2></div>
      {!article.commentsOpen ? (
        <p className="rounded-md bg-mist px-4 py-3 text-sm text-muted">{t('इस ख़बर पर टिप्पणियां बंद हैं।', 'Comments are closed on this story.')}</p>
      ) : user ? (
        <form onSubmit={submit} className="rounded-md border border-line p-4">
          <label htmlFor="comment" className="label">{t('अपनी राय लिखें', 'Write your comment')}</label>
          <textarea id="comment" rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} className="input" placeholder={t('सभ्य भाषा में अपनी बात रखें', 'Please keep it civil')} />
          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="text-xs text-muted">{t('टिप्पणी मॉडरेशन के बाद दिखाई देगी।', 'Comments appear after moderation.')}</p>
            <Button type="submit" loading={busy} disabled={text.trim().length < 2}>{t('टिप्पणी भेजें', 'Post comment')}</Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-mist px-4 py-3">
          <p className="text-[0.97rem]">{t('टिप्पणी करने के लिए लॉग इन करें।', 'Log in to comment.')}</p>
          <div className="flex gap-2">
            <Link to="/login" state={{ from: loc.pathname }} className="inline-flex h-9 items-center rounded-md bg-brand px-4 text-sm font-semibold text-white">{t('लॉग इन', 'Log in')}</Link>
            <Link to="/register" className="inline-flex h-9 items-center rounded-md border border-line bg-white px-4 text-sm font-semibold">{t('रजिस्टर करें', 'Register')}</Link>
          </div>
        </div>
      )}
      <ul className="mt-5 divide-y divide-line">
        {data?.items?.map((c) => (
          <li key={c._id} className="flex gap-3 py-4">
            <Avatar src={c.user?.avatar} name={c.user?.name} />
            <div className="min-w-0">
              <p className="text-sm"><span className="font-semibold">{c.user?.name || t('पाठक', 'Reader')}</span> <span className="text-muted">· {timeAgo(c.createdAt)}{c.editedAt ? t(' · संपादित', ' · edited') : ''}</span></p>
              <p className="mt-1 whitespace-pre-line break-words text-[0.98rem]">{c.content}</p>
            </div>
          </li>
        ))}
      </ul>
      {data && data.items.length === 0 && article.commentsOpen && (
        <p className="flex items-center gap-2 py-4 text-sm text-muted"><MessageSquare className="size-4" /> {t('अभी कोई टिप्पणी नहीं। पहली टिप्पणी आप करें।', 'No comments yet. Be the first to comment.')}</p>
      )}
      {data && <Pagination page={page} pages={data.pages} onPage={setPage} />}
    </section>
  );
}
