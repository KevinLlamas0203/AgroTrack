import { AlertTriangle, RefreshCw } from 'lucide-react';

export function Skeleton({ className = '' }) {
  return <div className={`skeleton ${className}`} />;
}

export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <svg className={`animate-spin text-current ${className}`} viewBox="0 0 24 24" fill="none" aria-label="Cargando">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
      <path d="M22 12a10 10 0 0 1-10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
        <div><p className="font-semibold text-rose-100">No se pudo cargar la información</p><p className="text-rose-200/80">{message}</p></div>
      </div>
      {onRetry && (
        <button onClick={onRetry} className="inline-flex items-center gap-2 rounded-lg bg-rose-500 px-3 py-1.5 font-semibold text-white hover:bg-rose-400">
          <RefreshCw className="h-4 w-4" /> Reintentar
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, icon: Icon, children }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-8 text-center text-sm text-slate-400">
      {Icon && <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/5 text-slate-300"><Icon className="h-5 w-5" /></span>}
      <p className="font-semibold text-slate-200">{title}</p>
      {children}
    </div>
  );
}

export function Card({ title, subtitle, icon: Icon, actions, children, className = '', bodyClass = 'p-5' }) {
  return (
    <section className={`glass ${className}`}>
      {(title || actions) && (
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
          <div className="flex items-center gap-3">
            {Icon && <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-emerald-300"><Icon className="h-4 w-4" /></span>}
            <div>
              <h2 className="text-sm font-semibold text-white">{title}</h2>
              {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
            </div>
          </div>
          {actions}
        </div>
      )}
      <div className={bodyClass}>{children}</div>
    </section>
  );
}
