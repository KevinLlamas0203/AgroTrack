import { useEffect, useMemo, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, CircleMarker, LayersControl, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { fmtDate } from '../../services/telemetry';

const truckIcon = L.divIcon({
  className: 'truck-marker',
  iconSize: [46, 46],
  iconAnchor: [23, 23],
  popupAnchor: [0, -22],
  html: `<div style="position:relative;width:46px;height:46px">
    <span style="position:absolute;inset:0;border-radius:9999px;background:rgba(52,211,153,.35);animation:ping 1.8s cubic-bezier(0,0,.2,1) infinite"></span>
    <span style="position:absolute;inset:7px;border-radius:9999px;background:linear-gradient(135deg,#34d399,#06b6d4);box-shadow:0 0 18px rgba(52,211,153,.8);display:flex;align-items:center;justify-content:center;border:2px solid #052e2b">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#052e2b" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>
    </span></div>`,
});

const flagIcon = L.divIcon({
  className: 'truck-marker',
  iconSize: [30, 30],
  iconAnchor: [15, 28],
  html: `<div style="width:30px;height:30px;display:flex;align-items:center;justify-content:center;border-radius:9999px 9999px 9999px 0;transform:rotate(-45deg);background:linear-gradient(135deg,#a78bfa,#f472b6);box-shadow:0 0 14px rgba(167,139,250,.7)">
    <svg style="transform:rotate(45deg)" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1e1b4b" stroke-width="2.6" stroke-linecap="round"><path d="M4 22V4"/><path d="M4 4h13l-2 4 2 4H4"/></svg></div>`,
});

function FitRoute({ points }) {
  const map = useMap();
  const done = useRef(false);
  useEffect(() => {
    if (done.current || !points.length) return;
    done.current = true;
    if (points.length === 1) map.setView(points[0], 13);
    else map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 14 });
  }, [map, points]);
  return null;
}

export default function VehicleMap({ latestTelemetry, historicalCoordinates = [], shipment, height = 'h-[340px] sm:h-[460px]' }) {
  const hasGps = latestTelemetry && latestTelemetry.latitude != null && latestTelemetry.longitude != null;
  const currentPosition = hasGps ? [Number(latestTelemetry.latitude), Number(latestTelemetry.longitude)] : null;
  const origin = typeof shipment?.origen_lat === 'number' ? [shipment.origen_lat, shipment.origen_lng] : null;
  const dest = typeof shipment?.destino_lat === 'number' ? [shipment.destino_lat, shipment.destino_lng] : null;
  const fitPoints = useMemo(() => [...historicalCoordinates, ...(currentPosition ? [currentPosition] : []), ...(dest ? [dest] : [])],
    [historicalCoordinates, currentPosition?.[0], currentPosition?.[1], dest?.[0]]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!hasGps) {
    return (
      <div className={`flex ${height} flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-white/10 bg-ink-950/60 p-4 text-center text-sm text-slate-400`}>
        <span className="relative flex h-3 w-3"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-400" /></span>
        Esperando señal GPS del vehículo...
      </div>
    );
  }

  return (
    <MapContainer center={currentPosition} zoom={13} scrollWheelZoom={false} className={`${height} w-full overflow-hidden rounded-xl`}>
      <LayersControl position="topright">
        <LayersControl.BaseLayer checked name="Oscuro">
          <TileLayer className="dark-tiles" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        </LayersControl.BaseLayer>
        <LayersControl.BaseLayer name="Claro (OpenStreetMap)">
          <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        </LayersControl.BaseLayer>
      </LayersControl>
      <FitRoute points={fitPoints} />

      {dest && <Polyline positions={[currentPosition, dest]} pathOptions={{ color: '#a78bfa', weight: 2, opacity: 0.7, dashArray: '6 8' }} />}
      {historicalCoordinates.length > 1 && (
        <>
          <Polyline positions={historicalCoordinates} pathOptions={{ color: '#34d399', weight: 10, opacity: 0.18 }} />
          <Polyline positions={historicalCoordinates} pathOptions={{ color: '#34d399', weight: 3.5, opacity: 0.95 }} />
        </>
      )}
      {origin && <CircleMarker center={origin} radius={6} pathOptions={{ color: '#0b1220', weight: 2, fillColor: '#38bdf8', fillOpacity: 1 }} />}
      {dest && <Marker position={dest} icon={flagIcon}><Popup><b>Destino:</b> {shipment.destino}</Popup></Marker>}

      <Marker position={currentPosition} icon={truckIcon}>
        <Popup>
          <div className="min-w-[190px] font-sans">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">Última posición</p>
            <h4 className="mb-2 text-base font-bold text-white">Envío: {latestTelemetry.shipment_id}</h4>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
              <span className="text-slate-400">Temp</span><span className="text-right font-semibold text-rose-300">{latestTelemetry.temperature_c} °C</span>
              <span className="text-slate-400">Humedad</span><span className="text-right font-semibold text-cyan-300">{latestTelemetry.humidity_pct} %</span>
              <span className="text-slate-400">Velocidad</span><span className="text-right font-semibold text-white">{latestTelemetry.speed_kmh ?? '—'} km/h</span>
            </div>
            <p className="mt-2 border-t border-white/10 pt-2 text-[11px] text-slate-400">Última lectura: {fmtDate(latestTelemetry.timestamp)}</p>
          </div>
        </Popup>
      </Marker>
    </MapContainer>
  );
}
