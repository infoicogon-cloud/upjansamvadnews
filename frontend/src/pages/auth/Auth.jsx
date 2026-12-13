import { useEffect, useState } from 'react';
import { useLocation, useParams } from 'react-router';
import { Link, useLang, useLangNavigate } from '../../i18n';
import { toast } from 'sonner';
import { CheckCircle2, Eye, EyeOff, UploadCloud } from 'lucide-react';
import { api, errMsg, shrinkImage, UPLOAD_LIMIT } from '../../lib/api';
import { UP_DISTRICTS, DESIGNATIONS } from '../../lib/constants';
import { useAuth, homeFor } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import Seo from '../../components/news/Seo';
import { Button, Input, Select, Textarea, Spinner } from '../../components/ui';
import SiteLogo from '../../components/layout/SiteLogo';

function Shell({ title, subtitle, children, wide }) {
  const { t } = useLang();
  const { settings } = useSite();
  return (
    <div className="mx-auto grid max-w-6xl gap-0 px-4 py-8 md:py-12 lg:grid-cols-[0.9fr_1.1fr]">
      <Seo title={title} noindex />
      <div className="relative hidden overflow-hidden rounded-l-lg bg-brand p-10 text-white lg:block">
        <div className="absolute -right-20 bottom-0 top-0 w-40 skew-x-[-12deg] bg-marigold" />
        <div className="absolute -right-24 bottom-0 top-0 w-40 skew-x-[-12deg] bg-ink" />
        <div className="relative max-w-xs">
          <SiteLogo alt="" className="w-56 rounded-md" />
          <p className="mt-8 font-display text-4xl font-bold leading-tight">{t(settings.tagline, settings.taglineEn || settings.tagline)}</p>
          <p className="mt-3 text-white/80">{t('उत्तर प्रदेश की ज़मीनी ख़बरें, आपके अपने संवाददाताओं से।', 'Ground reports from Uttar Pradesh, by reporters from your own district.')}</p>
        </div>
      </div>
      <div className={`rounded-lg border border-line bg-white p-6 sm:p-10 lg:rounded-l-none ${wide ? '' : ''}`}>
        <h1 className="font-display text-[2rem] font-bold leading-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

function PasswordInput({ label, ...rest }) {
  const { t } = useLang();
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={rest.id || rest.name} className="label">{label || t('पासवर्ड', 'Password')}{rest.required && <span className="text-brand"> *</span>}</label>
      <div className="relative">
        <input id={rest.id || rest.name} type={show ? 'text' : 'password'} className="input pr-11" {...rest} />
        <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-ink" aria-label={show ? t('पासवर्ड छिपाएं', 'Hide password') : t('पासवर्ड दिखाएं', 'Show password')}>
          {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { t } = useLang();
  const { login, user } = useAuth();
  const nav = useLangNavigate();
  const loc = useLocation();
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (user) nav(loc.state?.from || homeFor(user), { replace: true }); }, [user]); // eslint-disable-line
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const u = await login(form.identifier.trim(), form.password);
      toast.success(t(`नमस्ते, ${u.name}`, `Welcome, ${u.name}`));
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Shell title={t('लॉग इन करें', 'Log in')} subtitle={t('पाठक, रिपोर्टर और एडमिन — सभी यहीं से लॉग इन करें।', 'Readers, reporters and admins all log in here.')}>
      <form onSubmit={submit} className="space-y-4">
        <Input label={t('ईमेल, मोबाइल नंबर या रिपोर्टर आईडी', 'Email, mobile number or Reporter ID')} name="identifier" autoComplete="username" required value={form.identifier} onChange={(e) => setForm({ ...form, identifier: e.target.value })} />
        <PasswordInput name="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <div className="flex justify-end"><Link to="/forgot-password" className="text-sm font-semibold text-brand hover:underline">{t('पासवर्ड भूल गए?', 'Forgot password?')}</Link></div>
        <Button type="submit" size="lg" className="w-full" loading={busy}>{t('लॉग इन', 'Log in')}</Button>
      </form>
      <div className="mt-6 space-y-2 border-t border-line pt-5 text-[0.95rem]">
        <p>{t('नया खाता?', 'New here?')} <Link to="/register" className="font-semibold text-brand hover:underline">{t('पाठक के रूप में रजिस्टर करें', 'Register as a reader')}</Link></p>
        <p>{t('पत्रकार हैं?', 'A journalist?')} <Link to="/reporter-register" className="font-semibold text-brand hover:underline">{t('रिपोर्टर के लिए आवेदन करें', 'Apply as a reporter')}</Link></p>
      </div>
    </Shell>
  );
}

export function RegisterPage() {
  const { t } = useLang();
  const { setUser } = useAuth();
  const nav = useLangNavigate();
  const [form, setForm] = useState({ name: '', email: '', mobile: '', password: '', confirmPassword: '', consent: false });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) return toast.error(t('दोनों पासवर्ड एक जैसे नहीं हैं', 'The two passwords do not match'));
    setBusy(true);
    try {
      const { data } = await api.post('/auth/register', form);
      setUser(data.user);
      toast.success(t('खाता बन गया', 'Your account has been created'));
      nav('/account');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Shell title={t('पाठक खाता बनाएं', 'Create a reader account')} subtitle={t('ख़बरों पर टिप्पणी करें, पोल में हिस्सा लें और सूचनाएं पाएं।', 'Comment on stories, vote in polls and get notifications.')}>
      <form onSubmit={submit} className="space-y-4">
        <Input label={t('पूरा नाम', 'Full name')} required value={form.name} onChange={set('name')} autoComplete="name" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t('ईमेल', 'Email')} type="email" value={form.email} onChange={set('email')} autoComplete="email" />
          <Input label={t('मोबाइल नंबर', 'Mobile number')} inputMode="numeric" value={form.mobile} onChange={set('mobile')} autoComplete="tel" />
        </div>
        <p className="-mt-2 text-xs text-muted">{t('ईमेल या मोबाइल में से कम से कम एक ज़रूरी है। पासवर्ड रीसेट के लिए ईमेल दें।', 'Give at least an email or a mobile number. Add an email so you can reset your password.')}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <PasswordInput name="password" required minLength={8} value={form.password} onChange={set('password')} autoComplete="new-password" />
          <PasswordInput name="confirmPassword" label={t('पासवर्ड दोबारा', 'Confirm password')} required value={form.confirmPassword} onChange={set('confirmPassword')} autoComplete="new-password" />
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" required checked={form.consent} onChange={set('consent')} className="mt-1 size-4 accent-brand" />
          {t(<span>मैं <Link to="/terms" className="text-brand underline">नियम व शर्तें</Link> और <Link to="/privacy" className="text-brand underline">गोपनीयता नीति</Link> से सहमत हूं।</span>, <span>I agree to the <Link to="/terms" className="text-brand underline">terms of use</Link> and <Link to="/privacy" className="text-brand underline">privacy policy</Link>.</span>)}
        </label>
        <Button type="submit" size="lg" className="w-full" loading={busy}>{t('खाता बनाएं', 'Create account')}</Button>
        <p className="text-center text-sm">{t('पहले से खाता है?', 'Already have an account?')} <Link to="/login" className="font-semibold text-brand">{t('लॉग इन करें', 'Log in')}</Link></p>
      </form>
    </Shell>
  );
}

export function ReporterRegisterPage() {
  const { t } = useLang();
  const { settings } = useSite();
  const [form, setForm] = useState({ name: '', fatherName: '', email: '', mobile: '', password: '', address: '', district: 'Aligarh', area: '', requestedDesignation: 'Reporter', bio: '', consent: false });
  const [photo, setPhoto] = useState(null);
  const [docs, setDocs] = useState([]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    if (!photo) return toast.error(t('अपनी फ़ोटो अपलोड करें', 'Upload your photo'));
    setBusy(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v)));
      const small = await shrinkImage(photo, 900);
      const files = await Promise.all(docs.map((d) => shrinkImage(d, 1800)));
      const total = small.size + files.reduce((n, f) => n + f.size, 0);
      if (total > UPLOAD_LIMIT) {
        setBusy(false);
        return toast.error(t('फ़ोटो और दस्तावेज़ मिलाकर 4 MB से कम होने चाहिए। छोटी PDF या फ़ोटो चुनें।', 'Photo and documents together must be under 4 MB. Choose a smaller PDF or photo.'));
      }
      fd.append('photo', small);
      files.forEach((d) => fd.append('documents', d));
      await api.post('/auth/register-reporter', fd);
      setDone(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  if (settings.reporterSelfRegistration === false) {
    return <Shell title={t('रिपोर्टर आवेदन', 'Reporter application')}><p>{t('अभी ऑनलाइन आवेदन बंद हैं। कृपया कार्यालय से संपर्क करें:', 'Online applications are closed right now. Please contact the office:')} {settings.phone}</p></Shell>;
  }
  if (done) {
    return (
      <Shell title={t('आवेदन मिल गया', 'Application received')}>
        <div className="flex gap-3 rounded-md bg-emerald-50 p-4 text-emerald-900"><CheckCircle2 className="size-6 shrink-0" /><p>{t('आपका रिपोर्टर आवेदन जमा हो गया है। एडमिन की मंज़ूरी के बाद आप अपने ईमेल, मोबाइल या रिपोर्टर आईडी से लॉग इन कर सकेंगे। मंज़ूरी की सूचना ईमेल पर भेजी जाएगी।', 'Your reporter application has been submitted. Once an admin approves it, you can log in with your email, mobile number or Reporter ID. We will email you when it is approved.')}</p></div>
        <Link to="/" className="mt-6 inline-flex h-11 items-center rounded-md bg-brand px-5 font-semibold text-white">{t('होम पेज पर जाएं', 'Go to the home page')}</Link>
      </Shell>
    );
  }
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Seo title={t('रिपोर्टर के लिए आवेदन', 'Apply as a reporter')} description={t('यूपी जनसंवाद न्यूज़ के साथ संवाददाता के रूप में जुड़ें', 'Join UP Jansamvad News as a correspondent')} />
      <div className="slant-rule"><h1 className="slant-tab text-[1.7rem]">{t('रिपोर्टर के लिए आवेदन', 'Apply as a reporter')}</h1></div>
      <p className="mt-3 text-ink-2">{t('फ़ॉर्म भरें और फ़ोटो व पहचान दस्तावेज़ अपलोड करें। एडमिन जांच के बाद आपका खाता सक्रिय करेंगे और आपको रिपोर्टर आईडी, पहचान पत्र व नियुक्ति पत्र मिलेगा।', 'Fill in the form and upload your photo and ID documents. After checking, an admin will activate your account and you will get a Reporter ID, an ID card and a joining letter.')}</p>
      <form onSubmit={submit} className="mt-6 space-y-8">
        <fieldset className="rounded-lg border border-line p-5">
          <legend className="px-2 font-display text-xl font-semibold">{t('व्यक्तिगत जानकारी', 'Personal details')}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t('पूरा नाम (जैसा पहचान पत्र पर चाहिए)', 'Full name (as it should appear on the ID card)')} required value={form.name} onChange={set('name')} />
            <Input label={t('पिता का नाम', 'Father\'s name')} value={form.fatherName} onChange={set('fatherName')} />
            <Input label={t('ईमेल', 'Email')} type="email" required value={form.email} onChange={set('email')} />
            <Input label={t('मोबाइल नंबर', 'Mobile number')} required inputMode="numeric" value={form.mobile} onChange={set('mobile')} />
            <Textarea label={t('पूरा पता', 'Full address')} required rows={2} className="sm:col-span-2" value={form.address} onChange={set('address')} />
          </div>
        </fieldset>
        <fieldset className="rounded-lg border border-line p-5">
          <legend className="px-2 font-display text-xl font-semibold">{t('कार्य क्षेत्र', 'Area of work')}</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <Select label={t('ज़िला', 'District')} required value={form.district} onChange={set('district')}>
              {UP_DISTRICTS.map((d) => <option key={d.en} value={d.en}>{d.hi} ({d.en})</option>)}
            </Select>
            <Input label={t('क्षेत्र / तहसील / ब्लॉक', 'Area / tehsil / block')} value={form.area} onChange={set('area')} />
            <Select label={t('किस पद के लिए आवेदन', 'Position applied for')} value={form.requestedDesignation} onChange={set('requestedDesignation')}>
              {DESIGNATIONS.slice(0, 8).map((d) => <option key={d}>{d}</option>)}
            </Select>
            <Textarea label={t('पत्रकारिता का अनुभव (वैकल्पिक)', 'Journalism experience (optional)')} rows={3} className="sm:col-span-3" value={form.bio} onChange={set('bio')} />
          </div>
        </fieldset>
        <fieldset className="rounded-lg border border-line p-5">
          <legend className="px-2 font-display text-xl font-semibold">{t('फ़ोटो और दस्तावेज़', 'Photo and documents')}</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <span className="label">{t('पासपोर्ट साइज़ फ़ोटो', 'Passport-size photo')} <span className="text-brand">*</span></span>
              <label className="flex cursor-pointer items-center gap-4 rounded-md border-2 border-dashed border-line p-3 hover:border-brand">
                {photo ? <img src={URL.createObjectURL(photo)} alt="" className="h-24 w-20 rounded object-cover" /> : <span className="flex h-24 w-20 items-center justify-center rounded bg-mist"><UploadCloud className="size-6 text-muted" /></span>}
                <span className="text-sm">{photo ? photo.name : t('फ़ोटो चुनें (JPG/PNG)', 'Choose a photo (JPG/PNG)')}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => setPhoto(e.target.files?.[0] || null)} />
              </label>
            </div>
            <div>
              <span className="label">{t('पहचान/पते के दस्तावेज़ (अधिकतम 4)', 'ID / address documents (up to 4)')}</span>
              <label className="flex cursor-pointer items-center gap-3 rounded-md border-2 border-dashed border-line p-3 hover:border-brand">
                <UploadCloud className="size-6 shrink-0 text-muted" />
                <span className="text-sm">{docs.length ? docs.map((d) => d.name).join(', ') : t('आधार, पैन या अन्य दस्तावेज़ (PDF/JPG, कुल 4 MB तक)', 'Aadhaar, PAN or other documents (PDF/JPG, 4 MB in total)')}</span>
                <input type="file" multiple accept="application/pdf,image/jpeg,image/png" className="sr-only" onChange={(e) => setDocs([...(e.target.files || [])].slice(0, 4))} />
              </label>
              <p className="mt-1 text-xs text-muted">{t('दस्तावेज़ सुरक्षित रखे जाते हैं और केवल एडमिन देख सकते हैं।', 'Documents are stored securely and only admins can see them.')}</p>
            </div>
          </div>
        </fieldset>
        <fieldset className="rounded-lg border border-line p-5">
          <legend className="px-2 font-display text-xl font-semibold">{t('लॉग इन पासवर्ड', 'Login password')}</legend>
          <div className="max-w-sm"><PasswordInput name="password" required minLength={8} value={form.password} onChange={set('password')} autoComplete="new-password" /></div>
          <p className="mt-1 text-xs text-muted">{t('कम से कम 8 अक्षर।', 'At least 8 characters.')}</p>
        </fieldset>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" required checked={form.consent} onChange={set('consent')} className="mt-1 size-4 accent-brand" />
          {t(<span>मैं पुष्टि करता/करती हूं कि दी गई जानकारी सही है और मैं <Link to="/terms" className="text-brand underline">नियम व शर्तों</Link> से सहमत हूं।</span>, <span>I confirm that the information given is correct and I agree to the <Link to="/terms" className="text-brand underline">terms of use</Link>.</span>)}
        </label>
        <Button type="submit" size="lg" loading={busy}>{t('आवेदन जमा करें', 'Submit application')}</Button>
      </form>
    </div>
  );
}

export function ForgotPasswordPage() {
  const { t } = useLang();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setSent(data.message);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Shell title={t('पासवर्ड रीसेट करें', 'Reset your password')} subtitle={t('अपने खाते का ईमेल डालें। हम पासवर्ड बदलने का लिंक भेजेंगे।', 'Enter your account\'s email and we will send you a link to set a new password.')}>
      {sent ? <p className="rounded-md bg-emerald-50 p-4 text-emerald-900">{sent}</p> : (
        <form onSubmit={submit} className="space-y-4">
          <Input label={t('ईमेल', 'Email')} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button type="submit" size="lg" className="w-full" loading={busy}>{t('रीसेट लिंक भेजें', 'Send reset link')}</Button>
        </form>
      )}
      <p className="mt-6 text-sm"><Link to="/login" className="font-semibold text-brand">{t('लॉग इन पर वापस जाएं', 'Back to log in')}</Link></p>
    </Shell>
  );
}

export function ResetPasswordPage() {
  const { t } = useLang();
  const { token } = useParams();
  const nav = useLangNavigate();
  const [form, setForm] = useState({ password: '', confirmPassword: '' });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post(`/auth/reset-password/${token}`, form);
      toast.success(data.message);
      nav('/login');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Shell title={t('नया पासवर्ड बनाएं', 'Set a new password')}>
      <form onSubmit={submit} className="space-y-4">
        <PasswordInput name="password" label={t('नया पासवर्ड', 'New password')} required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" />
        <PasswordInput name="confirmPassword" label={t('नया पासवर्ड दोबारा', 'Confirm new password')} required value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} autoComplete="new-password" />
        <Button type="submit" size="lg" className="w-full" loading={busy}>{t('पासवर्ड सेव करें', 'Save password')}</Button>
      </form>
    </Shell>
  );
}

export function VerifyEmailPage() {
  const { t } = useLang();
  const { token } = useParams();
  const [state, setState] = useState({ loading: true });
  const { refresh } = useAuth();
  useEffect(() => {
    api.get(`/auth/verify-email/${token}`).then(({ data }) => { setState({ ok: data.message }); refresh(); }).catch((e) => setState({ err: errMsg(e) }));
  }, [token]); // eslint-disable-line
  return (
    <Shell title={t('ईमेल सत्यापन', 'Email verification')}>
      {state.loading ? <Spinner /> : state.ok ? <p className="rounded-md bg-emerald-50 p-4 text-emerald-900">{state.ok}</p> : <p className="rounded-md bg-red-50 p-4 text-red-800">{state.err}</p>}
      <Link to="/" className="mt-6 inline-block font-semibold text-brand">{t('होम पेज', 'Home page')}</Link>
    </Shell>
  );
}
