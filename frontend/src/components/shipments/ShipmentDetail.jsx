import { useMemo, useState } from 'react';
import { Pencil, Cpu, Thermometer, Droplets, Gauge, Clock, MapPin, Flag, AlertTriangle, Truck, Activity, RefreshCw } from 'lucide-react';
import useShipment, { POLL_MS } from '../../hooks/useShipment';
import { fmtDate, readingIssues, routeProgress, STATUS, timeAgo, validGps } from '../../services/telemetry';
import VehicleMap from '../map/VehicleMap';
import TelemetryCharts from '../map/TelemetryCharts';
import StatusBadge from '../common/StatusBadge';
import EditShipmentModal from './EditShipmentModal';
import { Card, ErrorState, Skeleton } from '../common/Feedback';

function Stat({ icon: Icon, label, value, sub, color = 'text-white', accent = 'bg-white/5 text-slate-300' }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-ink-950/40 p-3">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${accent}`}><Icon className="h-5 w-5" /></span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</p>
        <p className={`truncate text-lg font-extrabold ${color}`}>{value}</p>
        {sub && <p className="truncate text-[11px] text-slate-500">{sub}</p>}
      </div>
    </div>
  );
}

export default function ShipmentDetail({ id, onUpdated }) {
  const { shipment, setShipment, latest, history, loading, error, reload, lastSync } = useShipment(id);
  const [editing, setEditing] = useState(false);
  const route = useMemo(() => history.filter(validGps).map((r) => [Number(r.latitude), Number(r.longitude)]), [history]);
  const issues = readingIssues(shipment, latest);
  const prog = routeProgress(shipment, latest);
  const pct = typeof prog === 'number' ? prog : prog?.pct;
  const maxSpeed = useMemo(() => Math.max(0, ...history.map((r) => Number(r.speed_kmh) || 0)), [history]);

  if (loading) return <div className="space-y-4"><Skeleton className="h-48 w-full" /><Skeleton className="h-[460px] w-full" /><Skeleton className="h-64 w-full" /></div>;
  if (error && !shipment) return <ErrorState message={error} onRetry={reload} />;
  if (!shipment) return null;

  const tempOut = issues.some((i) => i.type === 'temp');
  const humOut = issues.some((i) => i.type === 'hum');
  const color = STATUS[shipment.status]?.color || '#34d399';

  return (
    <div className="space-y-5">
      {error && <ErrorState message={error} onRetry={reload} />}

      <section className="glass relative overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full blur-3xl" style={{ background: `${color}30` }} />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">{shipment.shipment_id}</h1>
              <StatusBadge status={shipment.status} size="lg" />
            </div>
            <p className="mt-1 text-sm font-medium text-slate-300">{shipment.producto || shipment.tipo_transporte}{shipment.placa && <span className="text-slate-500"> · Placa {shipment.placa}</span>}</p>
          </div>
          <button onClick={() => setEditing(true)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2.5 text-sm font-bold text-ink-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110">
            <Pencil className="h-4 w-4" /> Modificar envío
          </button>
        </div>

        <div className="relative mt-5 rounded-xl border border-white/[0.06] bg-ink-950/40 p-4">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2"><MapPin className="h-4 w-4 shrink-0 text-sky-400" /><span className="truncate font-semibold text-white">{shipment.origen}</span></span>
            <Truck className="h-4 w-4 shrink-0 text-slate-500" />
            <span className="flex min-w-0 items-center gap-2"><span className="truncate text-right font-semibold text-white">{shipment.destino}</span><Flag className="h-4 w-4 shrink-0 text-violet-400" /></span>
          </div>
          {typeof pct === 'number' && (
            <>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/5">
                <div className="h-full rounded-full bg-gradient-to-r from-sky-400 via-emerald-400 to-violet-400 transition-all duration-700" style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-1.5 flex justify-between text-[11px] text-slate-400">
                <span>{pct}% del recorrido</span>
                {prog?.leftKm != null && <span>{prog.leftKm} km restantes de {prog.totalKm} km</span>}
              </div>
            </>
          )}
        </div>

        <div className="relative mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
          <Stat icon={Thermometer} label="Temperatura" value={latest ? `${latest.temperature_c} °C` : '—'} sub={`Rango ${shipment.temp_min ?? '?'} – ${shipment.temp_max ?? '?'} °C`} color={tempOut ? 'text-rose-400' : 'text-white'} accent="bg-rose-500/15 text-rose-300" />
          <Stat icon={Droplets} label="Humedad" value={latest ? `${latest.humidity_pct} %` : '—'} sub={`Rango ${shipment.hum_min ?? '?'} – ${shipment.hum_max ?? '?'} %`} color={humOut ? 'text-rose-400' : 'text-white'} accent="bg-cyan-500/15 text-cyan-300" />
          <Stat icon={Gauge} label="Velocidad" value={latest ? `${Math.round(Number(latest.speed_kmh) || 0)} km/h` : '—'} sub={`Máx. registrada ${Math.round(maxSpeed)} km/h`} accent="bg-violet-500/15 text-violet-300" />
          <Stat icon={Cpu} label="Dispositivo" value={shipment.device_id} sub={latest ? `Lectura ${timeAgo(latest.timestamp)}` : 'Sin lecturas'} accent="bg-emerald-500/15 text-emerald-300" />
        </div>

        {issues.length > 0 && (
          <div className="relative mt-4 flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span><b className="text-rose-100">Última lectura fuera de rango:</b> {issues.map((i) => `${i.type === 'temp' ? 'temperatura' : 'humedad'} ${i.level} (${i.value} ${i.unit})`).join(', ')}</span>
          </div>
        )}
        {shipment.observaciones && <p className="relative mt-4 rounded-xl bg-white/[0.03] p-3 text-sm text-slate-300"><b className="text-slate-100">Observaciones:</b> {shipment.observaciones}</p>}
        <p className="relative mt-3 flex items-center gap-1.5 text-[11px] text-slate-500"><Clock className="h-3.5 w-3.5" /> Registrado {fmtDate(shipment.registro_creado_en)}{shipment.actualizado_en && ` · actualizado ${fmtDate(shipment.actualizado_en)}`}</p>
      </section>

      <Card title="Rastreo geográfico" subtitle={`${route.length} puntos GPS en el recorrido`} icon={MapPin} bodyClass="p-3 sm:p-4"
        actions={<span className="flex items-center gap-1.5 rounded-full bg-white/5 px-2.5 py-1 text-[11px] text-slate-400"><RefreshCw className="h-3 w-3" /> cada {POLL_MS / 1000}s{lastSync ? ` · ${lastSync.toLocaleTimeString('es-MX')}` : ''}</span>}>
        <VehicleMap latestTelemetry={latest} historicalCoordinates={route} shipment={shipment} />
      </Card>

      <Card title="Métricas en tiempo real" subtitle={`${history.length} lecturas del sensor`} icon={Activity}>
        <TelemetryCharts history={history} shipment={shipment} />
      </Card>

      <EditShipmentModal open={editing} shipment={shipment} onClose={() => setEditing(false)} onSaved={(u) => { setShipment(u); onUpdated?.(u); }} />
    </div>
  );
}
