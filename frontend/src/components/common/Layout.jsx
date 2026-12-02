import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { LayoutDashboard, Map as MapIcon, PackagePlus, Menu, X, Cloud, Radio } from 'lucide-react';
import logo from '../../assets/logo.svg';

const links = [
  { to: '/', label: 'Panel general', icon: LayoutDashboard, end: true },
  { to: '/envios', label: 'Envíos y rastreo', icon: MapIcon },
  { to: '/envios/nuevo', label: 'Registrar envío', icon: PackagePlus, end: true },
];

function isActive(pathname, l) {
  if (l.to === '/envios') return pathname.startsWith('/envios') && pathname !== '/envios/nuevo';
  return l.end ? pathname === l.to : pathname.startsWith(l.to);
}

function Brand() {
  return (
    <NavLink to="/" className="flex items-center gap-3">
      <img src={logo} alt="" className="h-9 w-9 drop-shadow-[0_0_12px_rgba(52,211,153,0.45)]" />
      <div className="leading-tight">
        <p className="text-lg font-extrabold tracking-tight text-white">Agro<span className="text-gradient">Track</span></p>
        <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-slate-500">Cold chain IoT</p>
      </div>
    </NavLink>
  );
}

function Nav({ onNavigate }) {
  const { pathname } = useLocation();
  return (
    <nav className="space-y-1">
      {links.map((l) => {
        const active = isActive(pathname, l);
        const Icon = l.icon;
        return (
          <NavLink key={l.to} to={l.to} onClick={onNavigate}
            className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
              active ? 'bg-gradient-to-r from-emerald-500/20 to-cyan-500/5 text-white ring-1 ring-inset ring-emerald-400/25' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}>
            <Icon className={`h-[18px] w-[18px] ${active ? 'text-emerald-300' : 'text-slate-500 group-hover:text-slate-300'}`} />
            {l.label}
          </NavLink>
        );
      })}
    </nav>
  );
}

function ApiStatus() {
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-gradient-to-br from-emerald-500/10 via-transparent to-cyan-500/10 p-4">
      <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
        <span className="relative flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" /></span>
        API en línea
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400"><Cloud className="h-3.5 w-3.5" /> API Gateway · Lambda · DynamoDB</p>
      <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400"><Radio className="h-3.5 w-3.5" /> Telemetría ESP32 · us-east-2</p>
    </div>
  );
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <div className="min-h-screen lg:pl-72">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 flex-col justify-between border-r border-white/[0.06] bg-ink-950/80 px-5 py-6 backdrop-blur-xl lg:flex">
        <div className="space-y-8"><Brand /><Nav /></div>
        <ApiStatus />
      </aside>

      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-white/[0.06] bg-ink-950/80 px-4 backdrop-blur-xl lg:hidden">
        <Brand />
        <button className="rounded-lg p-2 text-slate-300 hover:bg-white/5" onClick={() => setOpen(true)} aria-label="Abrir menú"><Menu className="h-6 w-6" /></button>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 bg-ink-950/70 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)}>
          <div className="flex h-full w-72 flex-col justify-between border-r border-white/10 bg-ink-900 px-5 py-6" onClick={(e) => e.stopPropagation()}>
            <div className="space-y-8">
              <div className="flex items-center justify-between"><Brand /><button onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5" aria-label="Cerrar menú"><X className="h-5 w-5" /></button></div>
              <Nav onNavigate={() => setOpen(false)} />
            </div>
            <ApiStatus />
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <Outlet />
      </main>
    </div>
  );
}
