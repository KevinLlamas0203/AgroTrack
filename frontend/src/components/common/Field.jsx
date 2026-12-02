export default function Field({ label, error, hint, children, required }) {
  return (
    <label className="block text-sm">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">{label}{required && <span className="text-emerald-400"> *</span>}</span>
      {children}
      {error ? <span className="mt-1.5 block text-xs font-medium text-rose-400">{error}</span> : hint && <span className="mt-1.5 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export const inputCls = (err) =>
  `w-full rounded-xl border bg-ink-950/60 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none transition focus:ring-4 ${
    err ? 'border-rose-500/60 focus:ring-rose-500/15' : 'border-white/10 hover:border-white/20 focus:border-emerald-400/70 focus:ring-emerald-400/15'
  }`;
