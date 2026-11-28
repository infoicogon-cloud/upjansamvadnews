import { useState } from 'react';
import { Link, useLang } from '../../i18n';
import { toast } from 'sonner';
import { CheckCircle2 } from 'lucide-react';
import { api, errMsg } from '../../lib/api';
import { voterKey } from '../../lib/device';
import { fmtDate } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import { Button, cx } from '../ui';

const pct = (v, t) => (t ? Math.round((v / t) * 100) : 0);

export default function PollCard({ poll: initial, compact }) {
  const [poll, setPoll] = useState(initial);
  const [choice, setChoice] = useState('');
  const [busy, setBusy] = useState(false);
  const { user } = useAuth();
  const { settings } = useSite();
  const { t } = useLang();
  if (!poll) return null;
  const open = poll.state === 'active';
  const needLogin = (poll.requireLogin || settings.pollRequireLogin) && !user;
  const canVote = open && !poll.hasVoted;

  const vote = async () => {
    if (!choice) return toast.error(t('कोई एक विकल्प चुनें', 'Choose one option'));
    setBusy(true);
    try {
      const { data } = await api.post(`/polls/${poll._id}/vote`, { optionId: choice, voterKey: voterKey() });
      setPoll(data.poll);
      toast.success(t('आपका वोट दर्ज हो गया', 'Your vote has been recorded'));
    } catch (e) {
      toast.error(errMsg(e));
      if (e?.response?.status === 409) setPoll((p) => ({ ...p, hasVoted: true }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={cx('overflow-hidden rounded-md border border-line bg-white', !compact && 'shadow-sm')}>
      <div className="flex items-center justify-between bg-ink px-4 py-2 text-white">
        <span className="font-display text-lg font-semibold">{t('जनमत पोल', 'Opinion poll')}</span>
        <span className={cx('rounded px-2 py-0.5 text-xs font-semibold', open ? 'bg-marigold text-ink' : 'bg-white/15')}>{open ? t('वोटिंग जारी', 'Voting open') : poll.state === 'closed' ? t('पोल बंद', 'Closed') : poll.state === 'upcoming' ? t('जल्द शुरू', 'Starting soon') : t('रुका हुआ', 'Paused')}</span>
      </div>
      <div className="p-4">
        <h3 className="font-display text-[1.35rem] font-semibold leading-tight">{poll.question}</h3>
        {poll.description && !compact && poll.description !== '[demo]' && <p className="mt-1 text-sm text-ink-2">{poll.description.replace('[demo]', '')}</p>}
        <fieldset className="mt-3 space-y-2" disabled={!canVote || busy}>
          <legend className="sr-only">{poll.question}</legend>
          {poll.options.map((o) => {
            const p = pct(o.votes, poll.totalVotes);
            const mine = poll.votedOption === o._id;
            if (poll.showResults && !canVote) {
              return (
                <div key={o._id} className="relative overflow-hidden rounded border border-line">
                  <div className={cx('absolute inset-y-0 left-0', mine ? 'bg-marigold/60' : 'bg-mist')} style={{ width: `${p}%` }} />
                  <div className="relative flex items-center justify-between gap-3 px-3 py-2 text-[0.97rem]">
                    <span className="flex items-center gap-1.5 font-semibold">{mine && <CheckCircle2 className="size-4 text-brand" />}{o.text}</span>
                    <span className="font-display text-lg font-bold">{p}%</span>
                  </div>
                </div>
              );
            }
            return (
              <label key={o._id} className={cx('flex cursor-pointer items-center gap-3 rounded border px-3 py-2 text-[0.97rem] font-semibold transition-colors', choice === o._id ? 'border-brand bg-brand-50' : 'border-line hover:border-ink/40', mine && 'border-brand')}>
                <input type="radio" name={`poll-${poll._id}`} value={o._id} checked={choice === o._id || mine} onChange={() => setChoice(o._id)} className="size-4 accent-brand" />
                {o.text}
              </label>
            );
          })}
        </fieldset>
        {canVote && (needLogin ? (
          <p className="mt-3 text-sm">{t('वोट करने के लिए', 'To vote,')} <Link to="/login" className="font-semibold text-brand underline">{t('लॉग इन करें', 'log in')}</Link></p>
        ) : (
          <Button className="mt-3 w-full" onClick={vote} loading={busy}>{t('वोट करें', 'Vote')}</Button>
        ))}
        <p className="mt-3 text-xs text-muted">
          {poll.showResults && poll.totalVotes !== undefined ? t(`कुल ${poll.totalVotes} वोट`, `${poll.totalVotes} votes in total`) : poll.hasVoted ? t('आपका वोट दर्ज है। नतीजे पोल बंद होने पर दिखेंगे।', 'Your vote is recorded. Results appear when the poll closes.') : t('वोट करने के बाद नतीजे देखें', 'Vote to see the results')}
          {poll.endAt && open ? t(` · ${fmtDate(poll.endAt)} तक`, ` · Open until ${fmtDate(poll.endAt)}`) : ''}
        </p>
        {compact && <Link to="/polls" className="mt-2 inline-block text-sm font-semibold text-brand hover:underline">{t('सभी पोल देखें', 'See all polls')}</Link>}
      </div>
    </div>
  );
}
