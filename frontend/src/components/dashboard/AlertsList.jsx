import { Link } from 'react-router-dom';
import { Thermometer, Droplets, ShieldCheck, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { timeAgo } from '../../services/telemetry';
import { EmptyState, Skeleton } from '../common/Feedback';

export default function AlertsList({ alerts, loading }) {
  if (loading) return <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}</div>;
  if (!alerts.length)
    return <EmptyState title="Sin incidencias abiertas" icon={ShieldCheck}><p>Ninguna lectura fuera de los rangos de tolerancia en las últimas 24 h.</p></EmptyState>;
  return (
    <ul className="space-y-2">
      {alerts.map((a, i) => {
        const temp = a.type === 'temp';
        const Icon = temp ? Thermometer : Droplets;
        const Dir = a.level === 'alta' ? ArrowUpRight : ArrowDownRight;
        const diff = Math.abs(a.value - a.limit).toFixed(1);
        return (
          <li key={`${a.shipment_id}-${a.timestamp}-${a.type}-${i}`}>
            <Link to={`/envios/${encodeURIComponent(a.shipment_id)}`} className="group flex items-center gap-4 rounded-xl border border-white/[0.05] bg-white/[0.02] p-3 transition hover:border-white/15 hover:bg-white/[0.05]">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${temp ? 'bg-rose-500/15 text-rose-300' : 'bg-cyan-500/15 text-cyan-300'}`}><Icon className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">
                  {temp ? 'Temperatura' : 'Humedad'} {a.level} · <span className={temp ? 'text-rose-300' : 'text-cyan-300'}>{a.value}{a.unit === '%' ? '%' : ' °C'}</span>
                </p>
                <p className="truncate text-xs text-slate-400">{a.shipment_id} · {a.device_id} · límite {a.limit}{a.unit === '%' ? '%' : ' °C'}</p>
              </div>
              <div className="hidden text-right sm:block">
                <p className={`flex items-center justify-end gap-0.5 text-xs font-bold ${temp ? 'text-rose-300' : 'text-cyan-300'}`}><Dir className="h-3.5 w-3.5" />{diff}{a.unit === '%' ? ' pts' : ' °C'}</p>
                <p className="text-[11px] text-slate-500">{timeAgo(a.timestamp)}</p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
