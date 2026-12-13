import { useEffect, useId, useRef, useState, createContext, useContext, useCallback } from 'react';
import { Loader2, X, ChevronLeft, ChevronRight, ImagePlus, Trash2, Inbox } from 'lucide-react';
import { toast } from 'sonner';
import { mediaUrl, uploadImage, errMsg } from '../../lib/api';

const cx = (...c) => c.filter(Boolean).join(' ');
export { cx };

// ------------------------------------------------------------------ Button
const VARIANTS = {
  primary: 'bg-brand text-white hover:bg-brand-700 disabled:bg-brand/50',
  dark: 'bg-ink text-white hover:bg-ink-2 disabled:bg-ink/50',
  gold: 'bg-marigold text-ink hover:bg-amber disabled:opacity-60',
  outline: 'border border-line bg-white text-ink hover:border-ink/40 hover:bg-mist disabled:opacity-60',
  ghost: 'text-ink hover:bg-mist disabled:opacity-60',
  danger: 'bg-white border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-60',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60',
};
const SIZES = { sm: 'h-8 px-3 text-sm', md: 'h-10 px-4 text-[0.95rem]', lg: 'h-12 px-6 text-base' };

export function Button({ variant = 'primary', size = 'md', loading, className, children, icon: Icon, ...rest }) {
  return (
    <button
      type="button"
      className={cx('inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-colors disabled:cursor-not-allowed whitespace-nowrap', VARIANTS[variant], SIZES[size], className)}
      disabled={loading || rest.disabled}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : Icon ? <Icon className="size-4" /> : null}
      {children}
    </button>
  );
}

// ------------------------------------------------------------------ Form fields
export function Field({ label, hint, error, required, children, className }) {
  return (
    <div className={className}>
      {label && <span className="label">{label}{required && <span className="text-brand"> *</span>}</span>}
      {children}
      {error ? <p className="mt-1 text-sm text-red-700">{error}</p> : hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function Input({ label, hint, error, required, className, ...rest }) {
  const id = useId();
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="label">{label}{required && <span className="text-brand"> *</span>}</label>}
      <input id={id} className="input" required={required} {...rest} />
      {error ? <p className="mt-1 text-sm text-red-700">{error}</p> : hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function Textarea({ label, hint, required, className, rows = 4, ...rest }) {
  const id = useId();
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="label">{label}{required && <span className="text-brand"> *</span>}</label>}
      <textarea id={id} rows={rows} className="input" required={required} {...rest} />
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function Select({ label, hint, required, className, children, ...rest }) {
  const id = useId();
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="label">{label}{required && <span className="text-brand"> *</span>}</label>}
      <select id={id} className="input" required={required} {...rest}>{children}</select>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function Toggle({ checked, onChange, label, hint, disabled }) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx('relative mt-0.5 inline-flex h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50', checked ? 'bg-emerald-600' : 'bg-zinc-300')}
      >
        <span className={cx('absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-5' : 'translate-x-0.5')} />
      </button>
      {(label || hint) && (
        <label htmlFor={id} className="cursor-pointer">
          <span className="block text-[0.95rem] font-semibold leading-tight">{label}</span>
          {hint && <span className="block text-xs text-muted">{hint}</span>}
        </label>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Feedback
export function Spinner({ className, label = 'Loading' }) {
  return <div role="status" className={cx('flex items-center justify-center py-10 text-muted', className)}><Loader2 className="size-6 animate-spin" /><span className="sr-only">{label}</span></div>;
}

export function Empty({ title = 'Nothing here yet', children, icon: Icon = Inbox, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-line px-6 py-12 text-center">
      <Icon className="mb-3 size-8 text-zinc-400" />
      <p className="font-semibold">{title}</p>
      {children && <p className="mt-1 max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      {error.message || String(error)}
      {onRetry && <button type="button" onClick={onRetry} className="ml-3 font-semibold underline">Try again</button>}
    </div>
  );
}

const TONES = {
  zinc: 'bg-zinc-100 text-zinc-700', amber: 'bg-amber-100 text-amber-800', orange: 'bg-orange-100 text-orange-800', green: 'bg-emerald-100 text-emerald-800',
  red: 'bg-red-100 text-red-800', blue: 'bg-sky-100 text-sky-800', brand: 'bg-brand text-white', gold: 'bg-marigold text-ink',
};
export function Badge({ tone = 'zinc', children, className }) {
  return <span className={cx('inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold whitespace-nowrap', TONES[tone], className)}>{children}</span>;
}
export function StatusBadge({ map, value }) {
  const s = map[value] || { label: value, tone: 'zinc' };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

// ------------------------------------------------------------------ Modal
export function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  const ref = useRef(null);
  // onClose is usually a new arrow function on every render. Keep it in a ref so the effect below runs only when the
  // modal opens: otherwise each keystroke re-ran it and pulled focus out of the field being typed in.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && closeRef.current?.();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Focus the first form field once on open; fall back to the first action button (never the header close button)
    const t = setTimeout(() => {
      const root = ref.current;
      if (!root || root.contains(document.activeElement)) return;
      (root.querySelector('[data-modal-body] :is(input,textarea,select):not([disabled]):not([type="hidden"])')
        || root.querySelector('[data-modal-body] button:not([disabled]), [data-modal-footer] button:not([disabled])'))?.focus();
    }, 30);
    return () => { clearTimeout(t); document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open]);
  if (!open) return null;
  const w = { sm: 'max-w-md', md: 'max-w-2xl', lg: 'max-w-4xl', xl: 'max-w-6xl' }[size];
  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-black/55 p-3 sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className={cx('my-auto w-full rounded-lg bg-white shadow-2xl', w)}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="font-display text-xl font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-mist" aria-label="Close"><X className="size-5" /></button>
        </div>
        <div data-modal-body className="px-5 py-4">{children}</div>
        {footer && <div data-modal-footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Confirm dialog (no native confirm())
const ConfirmCtx = createContext(null);
export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);
  const confirm = useCallback((opts) => new Promise((resolve) => setState({ ...opts, resolve })), []);
  const close = (v) => { state?.resolve(v); setState(null); };
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      <Modal open={Boolean(state)} onClose={() => close(false)} title={state?.title || 'Are you sure?'} size="sm"
        footer={<><Button variant="outline" onClick={() => close(false)}>Cancel</Button><Button variant={state?.danger ? 'primary' : 'dark'} onClick={() => close(true)}>{state?.confirmText || 'Confirm'}</Button></>}>
        <p className="text-[0.97rem] text-ink-2">{state?.message}</p>
      </Modal>
    </ConfirmCtx.Provider>
  );
}
export const useConfirm = () => useContext(ConfirmCtx);

// ------------------------------------------------------------------ Pagination
export function Pagination({ page, pages, onPage }) {
  if (!pages || pages <= 1) return null;
  const nums = [];
  for (let i = Math.max(1, page - 2); i <= Math.min(pages, page + 2); i++) nums.push(i);
  return (
    <nav className="mt-6 flex items-center justify-center gap-1" aria-label="Pagination">
      <button type="button" className="rounded p-2 hover:bg-mist disabled:opacity-40" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft className="size-5" /></button>
      {nums[0] > 1 && <span className="px-2 text-muted">…</span>}
      {nums.map((n) => (
        <button key={n} type="button" onClick={() => onPage(n)} aria-current={n === page ? 'page' : undefined}
          className={cx('min-w-9 rounded px-2 py-1.5 text-sm font-semibold', n === page ? 'bg-brand text-white' : 'hover:bg-mist')}>{n}</button>
      ))}
      {nums.at(-1) < pages && <span className="px-2 text-muted">…</span>}
      <button type="button" className="rounded p-2 hover:bg-mist disabled:opacity-40" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight className="size-5" /></button>
    </nav>
  );
}

// ------------------------------------------------------------------ Image upload
export function ImageUpload({ value, onChange, label, hint, kind, width, aspect = 'aspect-video', className }) {
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  const pick = async (file) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) return toast.error('Image must be smaller than 8 MB');
    setBusy(true);
    try {
      onChange(await uploadImage(file, { kind, width }));
    } catch (e) {
      toast.error(errMsg(e, 'Upload failed'));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  return (
    <div className={className}>
      {label && <span className="label">{label}</span>}
      <div className={cx('relative overflow-hidden rounded-md border-2 border-dashed border-line bg-mist', aspect)}>
        {value ? (
          <img src={mediaUrl(value)} alt="" className="size-full object-cover" />
        ) : (
          <button type="button" onClick={() => input.current?.click()} className="flex size-full flex-col items-center justify-center gap-1 text-muted hover:text-ink">
            <ImagePlus className="size-7" /><span className="text-sm font-semibold">Upload image</span>
          </button>
        )}
        {busy && <div className="absolute inset-0 flex items-center justify-center bg-white/70"><Loader2 className="size-6 animate-spin" /></div>}
      </div>
      {value && (
        <div className="mt-2 flex gap-2">
          <Button size="sm" variant="outline" onClick={() => input.current?.click()}>Replace</Button>
          <Button size="sm" variant="danger" icon={Trash2} onClick={() => onChange('')}>Remove</Button>
        </div>
      )}
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="no-scrollbar -mx-1 mb-5 flex gap-1 overflow-x-auto border-b border-line px-1" role="tablist">
      {tabs.map((t) => (
        <button key={t.value} type="button" role="tab" aria-selected={value === t.value} onClick={() => onChange(t.value)}
          className={cx('-mb-px whitespace-nowrap border-b-[3px] px-3 py-2 text-[0.95rem] font-semibold', value === t.value ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-ink')}>
          {t.label}{t.count !== undefined && <span className="ml-1.5 rounded bg-mist px-1.5 text-xs text-ink-2">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Avatar({ src, name, size = 'size-9', className, fallbackClass = 'bg-ink text-white' }) {
  return src ? (
    <img src={mediaUrl(src)} alt="" className={cx(size, 'shrink-0 rounded-full object-cover', className)} />
  ) : (
    <span className={cx(size, 'inline-flex shrink-0 items-center justify-center rounded-full font-display font-semibold', fallbackClass, className)}>{(name || '?').trim().charAt(0).toUpperCase()}</span>
  );
}
