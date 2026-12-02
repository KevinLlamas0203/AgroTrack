import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { STATUS } from '../../services/telemetry';

export default function StatusDonut({ shipments }) {
  const data = Object.entries(STATUS).map(([k, v]) => ({ key: k, name: v.label, color: v.color, value: shipments.filter((s) => s.status === k).length }));
  const total = shipments.length;
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row lg:flex-col xl:flex-row">
      <div className="relative h-44 w-44 shrink-0">
        <ResponsiveContainer>
          <PieChart>
            <Pie data={data.filter((d) => d.value)} dataKey="value" innerRadius={56} outerRadius={80} paddingAngle={3} stroke="none" isAnimationActive={false}>
              {data.filter((d) => d.value).map((d) => <Cell key={d.key} fill={d.color} />)}
            </Pie>
            <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, color: '#e2e8f0' }} itemStyle={{ color: '#e2e8f0' }} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-extrabold text-white">{total}</span>
          <span className="text-[11px] uppercase tracking-wider text-slate-500">envíos</span>
        </div>
      </div>
      <ul className="w-full space-y-2">
        {data.map((d) => (
          <li key={d.key} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 text-slate-300"><span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />{d.name}</span>
            <span className="font-bold text-white">{d.value}<span className="ml-1 text-xs font-medium text-slate-500">{total ? Math.round((d.value / total) * 100) : 0}%</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}
