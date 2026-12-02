import { Area, AreaChart, CartesianGrid, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Thermometer, Droplets, Activity } from 'lucide-react';
import { EmptyState } from '../common/Feedback';

const tick = (ts) => new Date(ts).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
const label = (ts) => new Date(ts).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });

function ChartTooltip({ active, payload, label: l, unit, color }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-white/10 bg-ink-900/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      <p className="text-slate-400">{label(l)}</p>
      <p className="text-base font-bold" style={{ color }}>{payload[0].value} {unit}</p>
    </div>
  );
}

function Chart({ data, dataKey, color, unit, min, max, title, icon: Icon }) {
  const values = data.map((d) => d[dataKey]).filter(Number.isFinite);
  const last = values.at(-1);
  const avg = values.reduce((a, b) => a + b, 0) / (values.length || 1);
  const out = typeof min === 'number' && (last < min || last > max);
  const lo = Math.min(...values, min ?? Infinity);
  const hi = Math.max(...values, max ?? -Infinity);
  const pad = Math.max(1, (hi - lo) * 0.15);
  const id = `grad-${dataKey}`;
  return (
    <div className="rounded-2xl border border-white/[0.06] bg-ink-950/40 p-4">
      <div className="mb-3 flex items-start justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: `${color}22`, color }}><Icon className="h-4 w-4" /></span>
          <div>
            <p className="text-sm font-semibold text-white">{title}</p>
            <p className="text-[11px] text-slate-500">Promedio {avg.toFixed(1)} {unit}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-2xl font-extrabold" style={{ color: out ? '#fb7185' : color }}>{last?.toFixed(1)}<span className="ml-0.5 text-sm text-slate-400">{unit}</span></p>
          <p className={`text-[11px] font-semibold ${out ? 'text-rose-400' : 'text-emerald-400'}`}>{typeof min === 'number' ? (out ? 'Fuera de rango' : 'Dentro de rango') : 'Sin rango'}</p>
        </div>
      </div>
      <div className="h-52 w-full">
        <ResponsiveContainer>
          <AreaChart data={data} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.45} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(148,163,184,.08)" vertical={false} />
            {typeof min === 'number' && <ReferenceArea y1={min} y2={max} fill="#34d399" fillOpacity={0.05} />}
            <XAxis dataKey="timestamp" tickFormatter={tick} minTickGap={40} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
            <YAxis domain={[Math.floor(lo - pad), Math.ceil(hi + pad)]} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} width={48} />
            <Tooltip content={<ChartTooltip unit={unit} color={color} />} cursor={{ stroke: 'rgba(255,255,255,.15)' }} />
            {typeof min === 'number' && <ReferenceLine y={min} stroke="#fbbf24" strokeDasharray="4 4" strokeOpacity={0.7} />}
            {typeof max === 'number' && <ReferenceLine y={max} stroke="#fb7185" strokeDasharray="4 4" strokeOpacity={0.8} />}
            <Area type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2.5} fill={`url(#${id})`} dot={false} activeDot={{ r: 4, strokeWidth: 0 }} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default function TelemetryCharts({ history, shipment }) {
  if (!history.length) return <EmptyState title="Sin historial de mediciones" icon={Activity}><p>Las gráficas aparecerán cuando el ESP32 envíe lecturas.</p></EmptyState>;
  const data = history.map((r) => ({ timestamp: r.timestamp, temperature_c: Number(r.temperature_c), humidity_pct: Number(r.humidity_pct) }));
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Chart data={data} dataKey="temperature_c" color="#fb7185" unit="°C" title="Temperatura" icon={Thermometer} min={shipment?.temp_min} max={shipment?.temp_max} />
      <Chart data={data} dataKey="humidity_pct" color="#22d3ee" unit="%" title="Humedad relativa" icon={Droplets} min={shipment?.hum_min} max={shipment?.hum_max} />
    </div>
  );
}
