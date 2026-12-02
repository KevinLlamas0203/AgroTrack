import { STATUS } from '../../services/telemetry';

export default function StatusBadge({ status, size = 'sm' }) {
  const s = STATUS[status] || { label: status || '—', cls: 'bg-white/5 text-slate-300 ring-white/10', dot: 'bg-slate-400' };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full font-semibold ring-1 ring-inset ${s.cls} ${size === 'lg' ? 'px-3 py-1 text-xs' : 'px-2 py-0.5 text-[11px]'}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot} ${status === 'EN_TRANSITO' ? 'animate-pulse' : ''}`} />
      {s.label}
    </span>
  );
}
