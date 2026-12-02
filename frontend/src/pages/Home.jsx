import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Truck, Radio, AlertTriangle, Wifi, RefreshCw, Map as MapIcon, PackagePlus, ArrowRight, Thermometer, Droplets, BellRing, PieChart as PieIcon, Activity } from 'lucide-react';
import useShipments from '../hooks/useShipments';
import usePolling from '../hooks/usePolling';
import { ShipmentsAPI } from '../services/api';
import { hasRanges, isOnline, ONLINE_WINDOW_MIN, readingIssues, routeProgress, timeAgo } from '../services/telemetry';
import KpiCard from '../components/dashboard/KpiCard';
import AlertsList from '../components/dashboard/AlertsList';
import StatusDonut from '../components/dashboard/StatusDonut';
import StatusBadge from '../components/common/StatusBadge';
import { Card, ErrorState, Skeleton, EmptyState } from '../components/common/Feedback';

const DAY = 24 * 3600 * 1000;
const ACTIVE = ['EN_TRANSITO', 'EN_REVISION'];

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
}

function LiveCard({ s }) {
  const prog = routeProgress(s, s.latest);
  const issues = readingIssues(s, s.latest);
  const online = isOnline(s.latest);
  return (
    <Link to={`/envios/${encodeURIComponent(s.shipment_id)}`} className="group glass block p-4 transition hover:-translate-y-0.5 hover:border-emerald-400/30">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-bold text-white">{s.producto || s.shipment_id}</p>
          <p className="truncate text-[11px] text-slate-500">{s.shipment_id} · {s.origen?.split(',')[0]} → {s.destino?.split(',')[0]}</p>
        </div>
        <StatusBadge status={s.status} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className={`rounded-lg p-2 ${issues.some((i) => i.type === 'temp') ? 'bg-rose-500/15' : 'bg-white/[0.04]'}`}>
          <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-slate-500"><Thermometer className="h-3 w-3" /> Temp</p>
          <p className="text-lg font-extrabold text-rose-300">{s.latest?.temperature_c ?? '—'}<span className="text-xs text-slate-500"> °C</span></p>
        </div>
        <div className={`rounded-lg p-2 ${issues.some((i) => i.type === 'hum') ? 'bg-rose-500/15' : 'bg-white/[0.04]'}`}>
          <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-slate-500"><Droplets className="h-3 w-3" /> Humedad</p>
          <p className="text-lg font-extrabold text-cyan-300">{s.latest?.humidity_pct ?? '—'}<span className="text-xs text-slate-500"> %</span></p>
        </div>
      </div>
      {prog && typeof prog === 'object' && (
        <div className="mt-3">
          <div className="h-1.5 overflow-hidden rounded-full bg-white/5"><div className="h-full rounded-full bg-gradient-to-r from-sky-400 via-emerald-400 to-violet-400" style={{ width: `${prog.pct}%` }} /></div>
          <p className="mt-1 text-[11px] text-slate-500">{prog.pct}% · faltan {prog.leftKm} km</p>
        </div>
      )}
      <p className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
        <span className="flex items-center gap-1.5"><span className={`h-1.5 w-1.5 rounded-full ${online ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' : 'bg-slate-600'}`} />{timeAgo(s.latest?.timestamp)}</span>
        <ArrowRight className="h-3.5 w-3.5 text-slate-600 transition group-hover:translate-x-0.5 group-hover:text-emerald-300" />
      </p>
    </Link>
  );
}

export default function Home() {
  const { shipments, loading, error, reload } = useShipments();
  const [alerts, setAlerts] = useState([]);
  const [alertsLoading, setAlertsLoading] = useState(true);
  const [now, setNow] = useState(new Date());

  usePolling(() => reload({ silent: true }), 60_000);
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(t); }, []);

  useEffect(() => {
    if (loading) return;
    let cancel = false;
    (async () => {
      setAlertsLoading(true);
      const watched = shipments.filter((s) => ACTIVE.includes(s.status) && hasRanges(s));
      const since = Date.now() - DAY;
      const results = await Promise.allSettled(watched.map((s) => ShipmentsAPI.telemetry(s.shipment_id, 300)));
      const all = results.flatMap((r, i) => (r.status === 'fulfilled'
        ? r.value.filter((x) => new Date(x.timestamp).getTime() >= since).flatMap((x) => readingIssues(watched[i], x))
        : []));
      all.sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));
      if (!cancel) { setAlerts(all); setAlertsLoading(false); }
    })();
    return () => { cancel = true; };
  }, [shipments, loading]);

  const kpi = useMemo(() => {
    const devices = new Map();
    shipments.filter((s) => ACTIVE.includes(s.status)).forEach((s) => devices.set(s.device_id, devices.get(s.device_id) || isOnline(s.latest)));
    const online = [...devices.values()].filter(Boolean).length;
    return {
      active: shipments.filter((s) => s.status === 'EN_TRANSITO').length,
      online, totalDevices: devices.size,
      pct: devices.size ? Math.round((online / devices.size) * 100) : 0,
    };
  }, [shipments]);

  const live = shipments.filter((s) => ACTIVE.includes(s.status));
  const affected = new Set(alerts.map((a) => a.shipment_id)).size;

  return (
    <div className="space-y-6">
      <section className="glass relative overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -left-20 -top-24 h-72 w-72 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-0 h-72 w-72 rounded-full bg-cyan-500/20 blur-3xl" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">{now.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })} · {now.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">{greeting()}, <span className="text-gradient">cadena de frío bajo control</span></h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">Monitoreo en tiempo real de temperatura, humedad y ubicación de tus envíos agrícolas con sensores ESP32.</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => reload()} className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/10"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Actualizar</button>
            <Link to="/envios/nuevo" className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2.5 text-sm font-bold text-ink-950 shadow-lg shadow-emerald-500/25 hover:brightness-110"><PackagePlus className="h-4 w-4" /> Nuevo envío</Link>
          </div>
        </div>
      </section>

      {error && <ErrorState message={error} onRetry={reload} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard loading={loading} tone="emerald" icon={Truck} label="Envíos activos" value={kpi.active} hint={`${shipments.length} envíos registrados en total`} />
        <KpiCard loading={loading} tone="sky" icon={Radio} label="Dispositivos IoT conectados" value={kpi.online} suffix={`/ ${kpi.totalDevices}`} hint={`Con lectura en los últimos ${ONLINE_WINDOW_MIN} min`} />
        <KpiCard loading={loading || alertsLoading} tone="rose" icon={AlertTriangle} label="Alertas térmicas / humedad" value={alerts.length} hint={affected ? `${affected} envío(s) afectado(s) · últimas 24 h` : 'Últimas 24 h · sin incidencias'} />
        <KpiCard loading={loading} tone="violet" icon={Wifi} label="Conectividad" value={kpi.pct} suffix="%" progress={kpi.pct} hint="Dispositivos de envíos activos en línea" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Alertas recientes" subtitle="Lecturas fuera de tolerancia · 24 h" icon={BellRing} className="lg:col-span-2"
          actions={alerts.length > 0 && <span className="rounded-full bg-rose-500/15 px-2.5 py-1 text-xs font-bold text-rose-300">{alerts.length}</span>}>
          <div className="max-h-[420px] overflow-y-auto pr-1"><AlertsList alerts={alerts.slice(0, 12)} loading={loading || alertsLoading} /></div>
        </Card>
        <div className="space-y-6">
          <Card title="Estado de la flota" subtitle="Distribución de envíos" icon={PieIcon}>
            {loading ? <Skeleton className="h-44 w-full" /> : <StatusDonut shipments={shipments} />}
          </Card>
          <Card title="Accesos rápidos" icon={ArrowRight} bodyClass="p-3">
            <div className="grid gap-2">
              {[
                { to: '/envios', icon: MapIcon, t: 'Gestión y rastreo de envíos', d: 'Mapa en vivo, gráficas y estado', c: 'from-sky-400 to-indigo-500' },
                { to: '/envios/nuevo', icon: PackagePlus, t: 'Registrar nuevo envío', d: 'Producto, ruta, ESP32 y rangos', c: 'from-emerald-400 to-teal-500' },
              ].map((q) => (
                <Link key={q.to} to={q.to} className="group flex items-center gap-3 rounded-xl p-3 transition hover:bg-white/5">
                  <span className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${q.c} text-ink-950`}><q.icon className="h-5 w-5" /></span>
                  <span className="flex-1"><span className="block text-sm font-semibold text-white">{q.t}</span><span className="block text-xs text-slate-500">{q.d}</span></span>
                  <ArrowRight className="h-4 w-4 text-slate-600 transition group-hover:translate-x-0.5 group-hover:text-emerald-300" />
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <Card title="Envíos en ruta" subtitle="Última lectura de cada sensor" icon={Activity}
        actions={<Link to="/envios" className="text-xs font-semibold text-emerald-300 hover:text-emerald-200">Ver todos →</Link>}>
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-44" />)}</div>
        ) : live.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{live.map((s) => <LiveCard key={`${s.shipment_id}#${s.device_id}`} s={s} />)}</div>
        ) : <EmptyState title="Sin envíos activos" icon={Truck} />}
      </Card>
    </div>
  );
}
