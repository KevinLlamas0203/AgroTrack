import { Skeleton } from '../common/Feedback';

const tones = {
  emerald: { grad: 'from-emerald-400 to-teal-500', glow: 'bg-emerald-500/25', text: 'text-emerald-300' },
  sky: { grad: 'from-sky-400 to-indigo-500', glow: 'bg-sky-500/25', text: 'text-sky-300' },
  rose: { grad: 'from-rose-400 to-orange-500', glow: 'bg-rose-500/25', text: 'text-rose-300' },
  violet: { grad: 'from-violet-400 to-fuchsia-500', glow: 'bg-violet-500/25', text: 'text-violet-300' },
};

export default function KpiCard({ label, value, suffix, hint, icon: Icon, tone = 'emerald', loading, progress }) {
  const t = tones[tone];
  return (
    <div className="glass group relative overflow-hidden p-5 transition hover:-translate-y-0.5 hover:border-white/15">
      <div className={`pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full blur-3xl ${t.glow} opacity-70 transition group-hover:opacity-100`} />
      <div className="relative flex items-start justify-between">
        <p className="text-sm font-medium text-slate-400">{label}</p>
        <span className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${t.grad} text-ink-950 shadow-lg`}><Icon className="h-5 w-5" strokeWidth={2.4} /></span>
      </div>
      {loading ? <Skeleton className="mt-3 h-9 w-24" /> : (
        <p className="relative mt-2 text-4xl font-extrabold tracking-tight text-white">{value}<span className="ml-1 text-lg font-bold text-slate-400">{suffix}</span></p>
      )}
      {typeof progress === 'number' && (
        <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-white/5">
          <div className={`h-full rounded-full bg-gradient-to-r ${t.grad} transition-all duration-700`} style={{ width: `${progress}%` }} />
        </div>
      )}
      {hint && <p className={`relative mt-2 text-xs ${t.text}`}>{hint}</p>}
    </div>
  );
}
