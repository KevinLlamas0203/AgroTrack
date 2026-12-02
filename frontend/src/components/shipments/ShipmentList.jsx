import { useMemo, useState } from 'react';
import { Search, ChevronDown, Thermometer, Droplets } from 'lucide-react';
import { isOnline, routeProgress, STATUS, timeAgo } from '../../services/telemetry';
import StatusBadge from '../common/StatusBadge';
import { Skeleton } from '../common/Feedback';

const FILTERS = [['TODOS', 'Todos'], ...Object.entries(STATUS).map(([k, v]) => [k, v.label])];

export default function ShipmentList({ shipments, loading, selectedId, onSelect }) {
  const [q, setQ] = useState('');
  const [f, setF] = useState('TODOS');
  const [open, setOpen] = useState(false);
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return shipments
      .filter((s) => f === 'TODOS' || s.status === f)
      .filter((s) => !t || [s.shipment_id, s.producto, s.origen, s.destino, s.device_id].some((v) => String(v || '').toLowerCase().includes(t)));
  }, [q, f, shipments]);
  const selected = shipments.find((s) => s.shipment_id === selectedId);

  return (
    <aside className="glass overflow-hidden">
      <button className="flex w-full items-center justify-between px-4 py-4 text-left lg:pointer-events-none" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>
          <span className="block text-sm font-bold text-white">Envíos <span className="ml-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-slate-300">{shipments.length}</span></span>
          <span className="block text-xs text-slate-400 lg:hidden">{selected ? `Seleccionado: ${selected.shipment_id}` : 'Toca para elegir un envío'}</span>
        </span>
        <ChevronDown className={`h-5 w-5 text-slate-400 transition lg:hidden ${open ? 'rotate-180' : ''}`} />
      </button>
      <div className={`${open ? 'block' : 'hidden'} border-t border-white/[0.06] lg:block`}>
        <div className="space-y-3 p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar envío, producto, ciudad…"
              className="w-full rounded-xl border border-white/10 bg-ink-950/60 py-2.5 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-emerald-400/60 focus:ring-4 focus:ring-emerald-400/10" />
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {FILTERS.map(([k, label]) => (
              <button key={k} onClick={() => setF(k)} className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${f === k ? 'bg-emerald-400 text-ink-950' : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'}`}>{label}</button>
            ))}
          </div>
        </div>
        <ul className="max-h-[62vh] space-y-1.5 overflow-y-auto px-3 pb-3">
          {loading && [0, 1, 2, 3].map((i) => <li key={i}><Skeleton className="h-24 w-full" /></li>)}
          {!loading && !filtered.length && <li className="p-4 text-center text-sm text-slate-500">Sin resultados</li>}
          {!loading && filtered.map((s) => {
            const active = s.shipment_id === selectedId;
            const online = isOnline(s.latest);
            const prog = routeProgress(s, s.latest);
            const color = STATUS[s.status]?.color || '#94a3b8';
            return (
              <li key={`${s.shipment_id}#${s.device_id}`}>
                <button onClick={() => { onSelect(s.shipment_id); setOpen(false); }}
                  className={`relative w-full overflow-hidden rounded-xl border p-3 text-left transition ${active ? 'border-emerald-400/40 bg-emerald-400/[0.07]' : 'border-white/[0.05] bg-white/[0.02] hover:border-white/15 hover:bg-white/[0.05]'}`}>
                  {active && <span className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-emerald-400 to-cyan-400" />}
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-bold text-white">{s.shipment_id}</span>
                    <StatusBadge status={s.status} />
                  </div>
                  <p className="mt-0.5 truncate text-xs font-medium text-slate-300">{s.producto || s.tipo_transporte || 'Producto sin especificar'}</p>
                  <p className="truncate text-[11px] text-slate-500">{s.origen} → {s.destino}</p>
                  {prog && (
                    <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/5">
                      <div className="h-full rounded-full" style={{ width: `${typeof prog === 'number' ? prog : prog.pct}%`, background: `linear-gradient(90deg, ${color}, #22d3ee)` }} />
                    </div>
                  )}
                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-1.5 text-slate-500">
                      <span className={`h-1.5 w-1.5 rounded-full ${online ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' : 'bg-slate-600'}`} />
                      {timeAgo(s.latest?.timestamp)}
                    </span>
                    {s.latest && (
                      <span className="flex items-center gap-2 font-semibold">
                        <span className="flex items-center gap-0.5 text-rose-300"><Thermometer className="h-3 w-3" />{s.latest.temperature_c}°</span>
                        <span className="flex items-center gap-0.5 text-cyan-300"><Droplets className="h-3 w-3" />{s.latest.humidity_pct}%</span>
                      </span>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
}
